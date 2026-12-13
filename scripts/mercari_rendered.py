"""Read source-provided checkout and single-card labels from an already reviewed public listing."""
from __future__ import annotations

import re
import shutil
import unicodedata


def normalize(value):
    return " ".join(unicodedata.normalize("NFKC", value or "").split())


def apply_rendered(row, observation):
    """The browser and HTTP observation must describe the same item, photo and JPY price."""
    if row.get("fetchStatus") != "ok" or row.get("verification") != "verified_exact" or row.get("stale"):
        return "not_reviewed"
    if (observation["url"] != row["sourceUrl"] or observation["canonical"] != row["sourceUrl"]
            or observation["image"] != row["imageUrl"] or normalize(observation["title"]) != normalize(row["title"])):
        return "item_changed"
    price = re.fullmatch(r"¥\s*([0-9]+(?:,[0-9]{3})*)", normalize(observation["price"]))
    if (not price or row["price"].get("currency") != "JPY"
            or int(price[1].replace(",", "")) != row["price"]["amount"]):
        return "price_changed"
    kinds = {normalize(text) for text in observation["features"] if normalize(text).startswith("種別")}
    if len(kinds) != 1 or not re.fullmatch(r"種別\s*:\s*シングルカード\s*1\s*枚", kinds.pop()):
        return "single_quantity_unconfirmed"
    statuses = {(normalize(button["text"]), button["disabled"]) for button in observation["checkout"]}
    if statuses == {("購入手続きへ", False)}:
        state = "active"
    elif statuses == {("売り切れました", True)}:
        state = "sold"
    else:
        return "sale_status_unconfirmed"
    identity = row["identity"]
    if (row.get("saleStatus") not in ("unknown", state) or identity.get("quantity") not in (None, 1)
            or identity.get("bundle") is True):
        return "conflicting_observations"
    identity.update(quantity=1, bundle=False)
    row.update(saleStatus=state, statusEvidence="visible_product_button", soldAt=None, valuationEligible=False,
               sourceCaptureKind="public_html_and_rendered_item", renderedAt=observation["observedAt"])
    row["issues"] = [issue for issue in row.get("issues", []) if issue not in ("quantity_unknown", "sale_status_unknown")]
    return "confirmed"


def read_item(page, row, timeout_ms, timestamp):
    response = page.goto(row["sourceUrl"], wait_until="domcontentloaded", timeout=timeout_ms)
    if not response or response.status != 200:
        return "http_" + str(response.status if response else "no_response")
    if page.url != row["sourceUrl"]:
        return "redirected"
    if re.search(r"just a moment|captcha|アクセスが制限", page.title(), re.I):
        return "source_denied"
    details = page.locator("main [data-testid=item-detail-container]")
    features = details.locator("[data-testid=item-feature-section] a[href^='/search?']:visible")
    checkout = details.locator("[data-testid=checkout-button-container] button[data-testid=checkout-button]:visible")
    features.first.wait_for(state="visible", timeout=timeout_ms)
    checkout.first.wait_for(state="visible", timeout=timeout_ms)
    # Search filters in the item's feature section and its own checkout control are source labels.
    observation = {
        "url": page.url, "canonical": page.locator("meta[property='og:url']").get_attribute("content"),
        "image": page.locator("meta[property='og:image']").get_attribute("content"),
        "title": details.locator("h1[data-testid=name]:visible").inner_text(),
        "price": details.locator("[data-testid=price]:visible").inner_text(),
        "features": features.all_inner_texts(),
        "checkout": checkout.evaluate_all("(buttons) => buttons.map(b => ({text: b.innerText, disabled: b.disabled}))"),
        "observedAt": timestamp(),
    }
    return apply_rendered(row, observation)


def observe_reviewed(rows, timeout, timestamp, *, check_all=False):
    selected = [row for row in rows if row.get("fetchStatus") == "ok" and not row.get("stale")
                and row.get("verification") == "verified_exact" and row.get("artworkReview")
                and (check_all or row["saleStatus"] == "unknown" or row["identity"].get("quantity") is None)]
    if not selected:
        return {}
    if any(row.get("fetchStatus") == "error" and row.get("httpStatus") in (401, 403, 429) for row in rows):
        return {row["itemId"]: "deferred_after_source_denial" for row in selected}
    results = {}
    try:
        from playwright.sync_api import Error, sync_playwright
    except ImportError:
        return {row["itemId"]: "browser_unavailable" for row in selected}
    try:
        with sync_playwright() as playwright:
            executable = shutil.which("google-chrome") or shutil.which("chromium")
            browser = playwright.chromium.launch(executable_path=executable)
            context = browser.new_context(locale="ja-JP")
            try:
                denied = False
                for row in selected:
                    if denied:
                        results[row["itemId"]] = "deferred_after_source_denial"
                        continue
                    page = context.new_page()
                    page.set_default_timeout(timeout * 1000)
                    try:
                        outcome = read_item(page, row, timeout * 1000, timestamp)
                    except Error as error:
                        network = re.search(r"net::(ERR_[A-Z0-9_]+)", str(error))
                        outcome = network[1].lower() if network else "render_unavailable"
                    finally:
                        page.close()
                    results[row["itemId"]] = outcome
                    denied = outcome in {"http_401", "http_403", "http_429", "source_denied"}
            finally:
                browser.close()
    except Error:
        for row in selected:
            results.setdefault(row["itemId"], "browser_unavailable")
    return results
