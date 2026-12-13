"""Read source-provided checkout and single-card labels from an already reviewed public listing."""
from __future__ import annotations

import json
import re
import shutil
import unicodedata


def normalize(value):
    return " ".join(unicodedata.normalize("NFKC", value or "").split())


def apply_rendered(row, observation):
    """The browser and HTTP observation must describe the same item, photo and JPY price."""
    if row.get("fetchStatus") != "ok" or row.get("verification") != "verified_exact" or row.get("stale"):
        return "not_reviewed"
    item_urls = {row["sourceUrl"], row["sourceUrl"].replace("/item/", "/en/item/")}
    if (observation["url"] not in item_urls or observation["canonical"] != row["sourceUrl"]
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
    if statuses in ({("購入手続きへ", False)}, {("Buy now", False)}):
        state = "active"
    elif statuses in ({("売り切れました", True)}, {("Sold", True)}):
        state = "sold"
    else:
        return "sale_status_unconfirmed"
    identity = row["identity"]
    if observation.get("nativeOfferState") not in (None, state):
        return "conflicting_observations"
    if (row.get("saleStatus") not in ("unknown", state) or identity.get("quantity") not in (None, 1)
            or identity.get("bundle") is True):
        return "conflicting_observations"
    identity.update(quantity=1, bundle=False)
    row.update(saleStatus=state, statusEvidence="visible_product_button", soldAt=None, valuationEligible=False,
               sourceCaptureKind="public_html_and_rendered_item", renderedAt=observation["observedAt"])
    row["issues"] = [issue for issue in row.get("issues", []) if issue not in ("quantity_unknown", "sale_status_unknown")]
    return "confirmed"


def native_offers(documents, row):
    """Public Product JSON-LD gives the original offer currency even on converted storefronts."""
    urls = {row["sourceUrl"], row["sourceUrl"].replace("/item/", "/en/item/")}
    found = set()
    for text in documents:
        try:
            doc = json.loads(text)
        except (ValueError, RecursionError):
            continue
        nodes = doc if isinstance(doc, list) else [doc]
        for node in nodes:
            if not isinstance(node, dict):
                continue
            graph = node.get("@graph")
            for product in [node] + (graph if isinstance(graph, list) else []):
                if (not isinstance(product, dict) or product.get("@type") != "Product"
                        or product.get("productID") != row["itemId"] or normalize(product.get("name")) != normalize(row["title"])):
                    continue
                pictures = product.get("image")
                if row["imageUrl"] not in (pictures if isinstance(pictures, list) else [pictures]):
                    continue
                offers = product.get("offers")
                for offer in (offers if isinstance(offers, list) else [offers]):
                    if (not isinstance(offer, dict) or offer.get("@type") != "Offer" or offer.get("url") not in urls
                            or offer.get("priceCurrency") != "JPY" or not re.fullmatch(r"[1-9][0-9]*", str(offer.get("price")))):
                        continue
                    availability = re.fullmatch(r"https?://schema\.org/(InStock|SoldOut)", str(offer.get("availability")))
                    if availability:
                        found.add((int(offer["price"]), "active" if availability[1] == "InStock" else "sold"))
    return found


def read_item(page, row, timeout_ms, timestamp):
    response = page.goto(row["sourceUrl"], wait_until="domcontentloaded", timeout=timeout_ms)
    if not response or response.status != 200:
        return "http_" + str(response.status if response else "no_response")
    if page.url not in {row["sourceUrl"], row["sourceUrl"].replace("/item/", "/en/item/")}:
        return "redirected"
    if re.search(r"just a moment|captcha|アクセスが制限", page.title(), re.I):
        return "source_denied"
    details = page.locator("main [data-testid=item-detail-container]")
    features = details.locator("[data-testid=item-feature-section] a:is([href^='/search?'],[href^='/en/search?']):visible")
    checkout = details.locator("[data-testid=checkout-button-container] button[data-testid=checkout-button]:visible, "
                               "[data-testid=region-redirect-checkout-button] button:visible")
    features.first.wait_for(state="visible", timeout=timeout_ms)
    checkout.first.wait_for(state="visible", timeout=timeout_ms)
    native = details.locator("[data-testid=price]:visible")
    offers = native_offers(page.locator('script[type="application/ld+json"]').all_text_contents(), row)
    if len(offers) > 1:
        return "native_offer_conflict"
    offer = next(iter(offers), None)
    if offer and offer[0] != row["price"]["amount"]:
        return "price_changed"
    primary_yen = set()
    for text in native.all_inner_texts():
        normalized = normalize(text)
        if "¥" not in normalized:
            continue
        amount = re.fullmatch(r"¥\s*([0-9]+(?:,[0-9]{3})*)", normalized)
        if not amount or int(amount[1].replace(",", "")) != row["price"]["amount"]:
            return "price_changed"
        primary_yen.add(int(amount[1].replace(",", "")))
    if primary_yen:
        price = f"¥{row['price']['amount']}"
    elif offer:
        price = f"¥{offer[0]}"
    else:
        # The international page displays USD plus a separate native JPY amount and an FX timestamp.
        parts = details.locator("[data-testid=converted-currency-section]:visible > span").all_inner_texts()
        prices = [normalize(parts[i]) + normalize(parts[i + 1]) for i in range(len(parts) - 1)
                  if normalize(parts[i]) == "¥" and re.fullmatch(r"[0-9]+(?:,[0-9]{3})*", normalize(parts[i + 1]))]
        price = prices[0] if len(prices) == 1 else ""
    # Search filters in the item's feature section and its own checkout control are source labels.
    observation = {
        "url": page.url, "canonical": page.locator("meta[property='og:url']").get_attribute("content"),
        "image": page.locator("meta[property='og:image']").get_attribute("content"),
        "title": details.locator("h1[data-testid=name]:visible").inner_text(),
        "price": price, "nativeOfferState": offer[1] if offer else None,
        "features": features.all_inner_texts(),
        "checkout": checkout.evaluate_all("(buttons) => buttons.map(b => ({text: b.innerText, disabled: b.disabled}))"),
        "observedAt": timestamp(),
    }
    return apply_rendered(row, observation)


def layout_diagnostic(page, row):
    # Only public layout facts, bounded labels and structured availability; no descriptions or seller data.
    return page.evaluate("""(itemId) => {
      const scope = document.querySelector('main [data-testid=item-detail-container]');
      const counted = ['item-detail-container','name','price','converted-currency-section','item-feature-section',
                       'checkout-button-container','checkout-button','region-redirect-checkout-button'];
      const counts = Object.fromEntries(counted.map(k => [k,document.querySelectorAll('[data-testid="'+k+'"]').length]));
      const labels = scope ? [...scope.querySelectorAll('[data-testid=checkout-button], [data-testid=region-redirect-checkout-button] button, [data-testid=item-feature-section] a')]
        .map(x=>x.innerText.trim()).filter(x=>/^(?:種別|購入手続きへ|売り切れました|buy now|sold$|sell|購入|売り切れ|シングルカード|add to cart)/i.test(x))
        .map(x=>x.slice(0,60)).slice(0,6) : [];
      const offers = [];
      for(const script of document.querySelectorAll('script[type="application/ld+json"]')){
        try{
          const blob=JSON.parse(script.textContent);
          for(const p of (Array.isArray(blob)?blob:[blob,...(Array.isArray(blob?.['@graph'])?blob['@graph']:[])])){
            if(p?.['@type']!=='Product'||p.productID!==itemId)continue;
            for(const o of Array.isArray(p.offers)?p.offers:[p.offers]){
              if(!o||o['@type']!=='Offer')continue;
              offers.push({state:String(o.availability||'').split('/').pop().slice(0,24),
                           currency:String(o.priceCurrency||'').slice(0,4), price:Number(o.price)||null});
            }
          }
        }catch{}
      }
      const keys = scope ? [...new Set([...scope.querySelectorAll('[data-testid]')].map(e=>e.dataset.testid)
        .filter(k=>/checkout|sold|buy|quantity|sale|price|feature|item-status/i.test(k)))].slice(0,18) : [];
      return {itemId,title:document.title.slice(0,96),path:location.pathname.slice(0,64),lang:document.documentElement.lang,
              tags:keys,counts,labels,offers:offers.slice(0,3)};
    }""", row["itemId"])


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
                        if not network:
                            summary = str(error).splitlines()[0]
                            outcome = "selector_timeout" if "Timeout" in summary else "render_error"
                    finally:
                        if check_all:
                            try:
                                print(json.dumps({"mercariLayout": layout_diagnostic(page, row)}, ensure_ascii=False), flush=True)
                            except Error:
                                print(json.dumps({"mercariLayout": {"itemId": row["itemId"], "document": "unavailable"}}), flush=True)
                        page.close()
                    results[row["itemId"]] = outcome
                    denied = outcome in {"http_401", "http_403", "http_429", "source_denied"}
            finally:
                browser.close()
    except Error:
        for row in selected:
            results.setdefault(row["itemId"], "browser_unavailable")
    return results
