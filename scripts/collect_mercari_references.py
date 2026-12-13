#!/usr/bin/env python3
"""Refresh a bounded watchlist of public Mercari listing references.

Original public HTML supplies listing prices. Approved listings can also use their rendered product details. Its displayed price is a listing reference,
never an exact-card valuation or proof of a completed transaction. Missing status,
language, edition and grade stay unknown. No login, Joocasa, browser emulation,
paid service, or automatic search-discovery API is used.
"""
from __future__ import annotations

import argparse
import hashlib
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re
import sys
from typing import Any, Callable
import unicodedata
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

REPO_ROOT = Path(__file__).resolve().parents[1]
MAX_RESPONSE_BYTES = 1_500_000
USER_AGENT = "Mozilla/5.0 (compatible; TCGHUBReferenceCollector/1.0; +https://tcghub.kr)"
GAME_KEYS = {"pokemon", "onepiece", "weiss_schwarz", "union_arena", "dragon_ball_fusion_world", "yugioh", "digimon"}
SOURCE_SEARCH_URL = "https://jp.mercari.com/search?keyword={query}"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def normalize(value: str) -> str:
    return unicodedata.normalize("NFKC", value).replace("−", "-").replace("‐", "-")


def valid_item_url(url: str) -> bool:
    parsed = urlparse(url)
    return (parsed.scheme == "https" and parsed.netloc == "jp.mercari.com"
            and re.fullmatch(r"/item/m\d{11}", parsed.path) is not None
            and not parsed.query and not parsed.fragment)


class SameSourceRedirects(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        if not valid_item_url(newurl):
            raise HTTPError(request.full_url, code, "Unexpected source redirect", headers, fp)
        return super().redirect_request(request, fp, code, msg, headers, newurl)


class PublicListingHTML(HTMLParser):
    """Script/i18n dictionaries are not evidence of a listing's state."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta: dict[str, str] = {}
        self.skip = 0
        self.title_parts: list[str] = []
        self.in_title = False
        self.ld_buffer = None
        self.products = []
        self.in_heading = False
        self.heading_parts = []
        self.listing_header: list[str] = []
        self.in_listing_header = False
        self.visible_parts: list[str] = []
        self.current_button: list[str] | None = None
        self.buttons: list[str] = []
        self.in_recommendations = False
        self.feature_depth = 0
        self.feature_text = None
        self.features = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and not self.skip and attrs.get("type", "").lower() == "application/ld+json":
            self.ld_buffer = []
        if tag in {"script", "style", "template"}:
            self.skip += 1
        if tag == "meta":
            self.meta[attrs.get("name") or attrs.get("property") or ""] = attrs.get("content", "")
        if not self.skip and tag == "section":
            if self.feature_depth or attrs.get("data-testid") == "item-feature-section":
                self.feature_depth += 1
        if self.feature_depth and tag == "a" and attrs.get("data-location") == "item_details:item_info:metadata_link":
            if re.match(r"^/(?:en/)?search\?", attrs.get("href", "")):
                self.feature_text = []
        if tag == "title":
            self.in_title = True
        if tag == "h1" and not self.skip:
            self.in_heading = True
            self.heading_parts = []
        if tag in {"h2", "h3"} or self.in_recommendations:
            self.in_listing_header = False
        if tag == "button" and not self.skip and not self.in_recommendations:
            self.current_button = []

    def handle_endtag(self, tag):
        if tag == "a" and self.feature_text is not None:
            self.features.append("".join(self.feature_text).strip())
            self.feature_text = None
        if tag == "section" and self.feature_depth:
            self.feature_depth -= 1
        if tag == "script" and self.ld_buffer is not None:
            try:
                document = json.loads("".join(self.ld_buffer))
                nodes = document if isinstance(document, list) else [document]
                for node in nodes:
                    if isinstance(node, dict):
                        candidates = [node] + (node["@graph"] if isinstance(node.get("@graph"), list) else [])
                        self.products.extend(x for x in candidates if isinstance(x, dict) and x.get("@type") == "Product")
            except (ValueError, RecursionError):
                pass
            self.ld_buffer = None
        if tag in {"script", "style", "template"}:
            self.skip = max(0, self.skip - 1)
        if tag == "title":
            self.in_title = False
        if tag == "h1" and self.in_heading:
            self.in_heading = False
            source_title = self.meta.get("og:title") or "".join(self.title_parts)
            source_title = re.sub(r"\s*(?:(?:by|-) (?:メルカリ|Mercari))$", "", source_title).strip()
            self.in_listing_header = not self.in_recommendations and "".join(self.heading_parts).strip() == source_title
        if tag == "button" and self.current_button is not None:
            self.buttons.append("".join(self.current_button).strip())
            self.current_button = None

    def handle_data(self, data):
        if self.ld_buffer is not None:
            self.ld_buffer.append(data)
        if self.in_heading and not self.skip:
            self.heading_parts.append(data)
        if self.in_title:
            self.title_parts.append(data)
        if not self.skip and data.strip():
            if self.feature_text is not None:
                self.feature_text.append(data)
            self.visible_parts.append(data.strip())
            if data.strip() in {"商品の説明", "商品の情報", "コメント"}:
                self.in_listing_header = False
            if self.in_listing_header and not self.in_recommendations:
                self.listing_header.append(data.strip())
            if "この商品を見ている人におすすめ" in data:
                self.in_recommendations = True
            if self.current_button is not None:
                self.current_button.append(data)


def infer_identity(title: str, details: str = "") -> dict[str, Any]:
    """These are seller text claims, not authenticated card identities."""
    text = normalize(title + "\n" + details)
    game = None
    game_patterns = [
        ("union_arena", r"ユニオンアリーナ|UNION\s*ARENA"),
        ("weiss_schwarz", r"ヴァイスシュヴァルツ|WEISS\s*SCHWARZ"),
        ("dragon_ball_fusion_world", r"FUSION\s*WORLD|フュージョンワールド"),
        ("onepiece", r"ワンピース|ONE\s*PIECE"),
        ("pokemon", r"ポケモン|POK[EÉ]MON"),
        ("yugioh", r"遊戯王|YU[\s-]*GI[\s-]*OH"),
        ("digimon", r"デジモン|DIGIMON"),
    ]
    found_games = [key for key, pattern in game_patterns if re.search(pattern, text, re.I)]
    if len(found_games) == 1:
        game = found_games[0]
    numbers = sorted(set(n.upper() for n in re.findall(
        r"\b(?:(?:OP|ST|EB|PRB|FB|FS|BT|EX)\d{2}-\d{2,3}|P-\d{3}|[A-Z0-9]{2,6}/S?\d{2,4}-[A-Z]?\d{2,3}|[A-Z]{2,5}-\d-\d{3})\b", text, re.I)))
    languages = set()
    if re.search(r"英語版|ENGLISH(?:\s+(?:EDITION|VERSION|2ND))?|\bLANGUAGE\s*:\s*EN\b", text, re.I):
        languages.add("en")
    if re.search(r"日本語版|JAPANESE(?:\s+(?:EDITION|VERSION))?|\bLANGUAGE\s*:\s*JA\b", text, re.I):
        languages.add("ja")
    grade_claims = set((company.upper(), score) for company, score in re.findall(
        r"\b(PSA|BGS|CGC|ARS)\s*(10|[1-9](?:\.5)?)\b", text, re.I))
    grade = "".join(next(iter(grade_claims))) if len(grade_claims) == 1 else None
    if not grade_claims and re.search(r"未鑑定|未グレーディング|鑑定なし|\bRAW\b", text, re.I):
        grade = "raw"
    counts = {int(n) for n in re.findall(r"(\d+)\s*枚", normalize(title))}
    if not counts:
        counts = {int(n) for n in re.findall(r"(?:種別\s*[:：]?\s*シングルカード\s*|合計枚数/個数\s*[:：]?\s*)(\d+)\s*枚", normalize(details))}
    quantity = next(iter(counts)) if len(counts) == 1 else None
    bundle = True if re.search(r"まとめ売り|まとめ|引退品|\b(?:BUNDLE|LOT)\b", text, re.I) or (quantity and quantity > 1) else False if quantity == 1 else None
    variant = None
    if re.search(r"スーパーパラレル|コミパラ|\bMANGA\b", text, re.I):
        variant = "manga"
    elif re.search(r"パラレル|\bSEC-P\b", text, re.I):
        variant = "parallel"
    elif re.search(r"通常版|通常イラスト|通常SEC|\bSTANDARD(?:\s+ART)?\b", text, re.I):
        variant = "standard"
    set_code = None
    if re.search(r"ENGLISH\s+2ND\s+ANNIVERSARY|英語版\s*2周年", text, re.I):
        set_code = "EN-2ND-ANNIVERSARY"
    elif re.search(r"(?:セット|収録弾)\s*[:：]?\s*[【\[]?OP-?05|新時代の主役", text, re.I):
        set_code = "OP05"
    return {"game": game, "language": next(iter(languages)) if len(languages) == 1 else None,
            "setCode": set_code, "cardNumber": numbers[0] if len(numbers) == 1 else None,
            "cardNumbers": numbers, "variant": variant, "grade": grade,
            "quantity": quantity, "bundle": bundle}


def parse_listing(html: str, item: dict[str, Any], observed_at: str) -> dict[str, Any]:
    parser = PublicListingHTML()
    parser.feed(html)
    title = parser.meta.get("og:title") or "".join(parser.title_parts)
    title = re.sub(r"\s*(?:(?:by|-) (?:メルカリ|Mercari))$", "", title).strip()
    if not title:
        raise ValueError("Original HTML did not contain a listing title")
    visible = "\n".join(parser.visible_parts).split("この商品を見ている人におすすめ", 1)[0]
    details = visible.split("商品の説明", 1)[1].partition("\n出品者\n")[0] if "商品の説明" in visible else ""
    identity = infer_identity(title, details)
    kinds = {normalize(text).strip() for text in parser.features if normalize(text).strip().startswith("種別")}
    if len(kinds) == 1 and re.fullmatch(r"種別\s*:\s*シングルカード\s*1\s*枚", next(iter(kinds))):
        if identity["quantity"] in (None, 1) and identity["bundle"] is not True:
            identity.update(quantity=1, bundle=False)
    elif kinds and identity["quantity"] in (None, 1):
        # An ambiguous source filter cannot establish a single card; keep any known bundle evidence.
        identity["quantity"] = None
        if identity["bundle"] is False:
            identity["bundle"] = None
    buttons = {re.sub(r"\s+", "", normalize(button)) for button in parser.buttons}
    public_labels = set(parser.listing_header)
    labels = buttons | public_labels
    sold, active = "売り切れました" in labels, "購入手続きへ" in labels
    status = "sold" if sold and not active else "active" if active and not sold else "unknown"
    status_evidence = None
    if status != "unknown":
        label = "売り切れました" if sold else "購入手続きへ"
        status_evidence = "visible_product_button" if label in buttons else "visible_product_header"
    raw_price = parser.meta.get("product:price:amount", "")
    amount = int(raw_price) if re.fullmatch(r"\d+", raw_price) else None
    currency = parser.meta.get("product:price:currency") or None
    if amount is None or amount <= 0 or not math.isfinite(amount) or currency != "JPY":
        raise ValueError("Original HTML did not contain a positive JPY listing price")
    # Schema.org metadata must belong to this item and the same displayed JPY offer.
    offer_states = set()
    availability = {"InStock": "active", "SoldOut": "sold"}
    for product in parser.products:
        offers = product.get("offers")
        for offer in (offers if isinstance(offers, list) else [offers]):
            if not isinstance(offer, dict) or offer.get("@type") != "Offer":
                continue
            urls = [entry for entry in (product.get("url"), offer.get("url")) if entry]
            item_urls = {item["sourceUrl"]}
            pictures = product.get("image")
            pictures = pictures if isinstance(pictures, list) else [pictures]
            if (parser.meta.get("og:url") == item["sourceUrl"] and product.get("productID") == item["itemId"]
                    and title == product.get("name") and parser.meta.get("og:image") and parser.meta["og:image"] in pictures):
                item_urls.add(item["sourceUrl"].replace("/item/", "/en/item/"))
            if (not urls or any(url not in item_urls for url in urls)
                    or (product.get("sku") and product["sku"] != item["itemId"])
                    or offer.get("priceCurrency") != currency or str(offer.get("price")) != str(amount)):
                continue
            token = re.fullmatch(r"https?://schema\.org/(InStock|SoldOut|OutOfStock|Discontinued)", str(offer.get("availability")))
            if token:
                offer_states.add(availability.get(token[1], "unavailable"))
    if parser.meta.get("og:url") == item["sourceUrl"]:
        meta_state = parser.meta.get("product:availability", "").strip().lower().replace("_", " ")
        meta_states = {"in stock": "active", "sold out": "sold", "out of stock": "unavailable"}
        if meta_state in meta_states:
            offer_states.add(meta_states[meta_state])
    if offer_states:
        if sold or active:
            disagree = any((value == "active" and sold) or (value != "active" and active) for value in offer_states)
            if disagree:
                status, status_evidence = "unknown", None
        elif len(offer_states) == 1 and next(iter(offer_states)) in {"active", "sold"}:
            status = next(iter(offer_states))
            status_evidence = "item_scoped_public_offer"
    issues = [field + "_unknown" for field in ("game", "language", "setCode", "cardNumber", "variant", "grade", "quantity") if identity.get(field) is None]
    if status == "unknown":
        issues.append("sale_status_unknown")
    if identity["bundle"]:
        issues.append("bundle_not_single_card")
    # A seller claim is provisional until the independent artwork review has matched.
    issues.append("canonical_identity_not_verified")
    return {
        "id": "mercari:" + item["itemId"], "itemId": item["itemId"], "sourceUrl": item["sourceUrl"],
        "title": title, "imageUrl": parser.meta.get("og:image") or None,
        "price": {"amount": amount, "currency": currency}, "observedAt": observed_at,
        "lastSuccessfulAt": observed_at, "lastAttemptAt": observed_at,
        "saleStatus": status, "soldAt": None,
        "priceBasis": "displayed_listing_price", "sourceCaptureKind": "public_html_metadata",
        "statusEvidence": status_evidence,
        "verification": "unverified", "valuationEligible": False,
        "identity": identity,
        "matchHints": {"game": identity["game"] or item.get("game"), "cardNumbers": identity["cardNumbers"]},
        "issues": issues, "fetchStatus": "ok", "stale": False,
    }


def fetch_public_html(url: str, timeout: float) -> str:
    if not valid_item_url(url):
        raise ValueError("Only canonical public jp.mercari.com/item/m... URLs are supported")
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html"})
    with build_opener(SameSourceRedirects()).open(request, timeout=timeout) as response:
        if response.status != 200 or response.geturl() != url:
            raise ValueError("Unexpected source response")
        raw = response.read(MAX_RESPONSE_BYTES + 1)
        if len(raw) > MAX_RESPONSE_BYTES:
            raise ValueError("Source response exceeded bounded download limit")
        return raw.decode("utf-8")


def approved_reviews(root: Path) -> dict:
    approvals = json.loads((root / "config/onepiece-mercari-artwork-reviews-20261101.json").read_text(encoding="utf-8"))
    evidence = json.loads((root / "data/onepiece-mercari-artwork-evidence.json").read_text(encoding="utf-8"))
    by_item = {row["itemId"]: row for row in evidence["reviews"]}
    result = {}
    for review in approvals["reviews"]:
        original = by_item.get(review["itemId"], {})
        if any(not review.get(field) or original.get(field) != review[field] for field in (
                "officialId", "sourceUrl", "marketImage", "marketSHA256", "sourceSHA256", "reviewStatus")):
            continue
        target = original.get("target", {})
        if (target.get("officialId") == review["officialId"] and target.get("printedNumber") == review["cardNumber"]
                and target.get("language") == "ja" and target.get("grade") == "raw" and target.get("setCode")):
            result[review["itemId"]] = {**review, "target": target}
    return result


def reviewed_artwork(row: dict, review: dict) -> bool:
    """Bind this observation to its exact, independently reviewed, versioned listing photo."""
    identity = row["identity"]
    return (review.get("verification") == "visual-original-image-review"
            and review.get("reviewStatus") == "verified-same-japanese-artwork-and-printed-number"
            and review.get("language") == "ja"
            and review.get("officialId", "").split("_")[0] == review.get("cardNumber") == identity["cardNumber"]
            and review.get("itemId") == row["itemId"]
            and review.get("sourceUrl") == row["sourceUrl"]
            and review.get("marketName") == row["title"]
            and review.get("marketImage") == row["imageUrl"]
            and bool(re.fullmatch(r"[0-9a-f]{64}", review.get("marketSHA256", "")))
            and bool(re.fullmatch(r"[0-9a-f]{64}", review.get("sourceSHA256", "")))
            and identity["game"] in (None, "onepiece")
            and identity["language"] in (None, "ja")
            and identity["grade"] in (None, "raw")
            and (identity["setCode"] is None or identity["setCode"] == review["target"]["setCode"])
            and not identity["bundle"] and identity["quantity"] in (None, 1))


def photo_digest(url: str, item_id: str, timeout: float) -> str:
    parsed = urlparse(url)
    if (parsed.scheme != "https" or parsed.netloc != "static.mercdn.net" or
            parsed.path != f"/item/detail/orig/photos/{item_id}_1.jpg" or not parsed.query.isdigit()):
        raise ValueError("Unexpected reviewed photo URL")
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "image/*"})
    with build_opener(NoPhotoRedirects()).open(request, timeout=timeout) as response:
        body = response.read(4_000_001)
        if response.status != 200 or len(body) > 4_000_000:
            raise ValueError("Invalid reviewed photo response")
        return hashlib.sha256(body).hexdigest()


class NoPhotoRedirects(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


def bind_review(row: dict, review: dict, timeout: float, digest) -> None:
    if not reviewed_artwork(row, review):
        return
    try:
        if digest(row["imageUrl"], row["itemId"], timeout) != review["marketSHA256"]:
            return
    except (OSError, ValueError):
        return  # Keep the successfully observed price as a candidate.
    row["verification"] = "verified_exact"
    row["artworkReview"] = {"officialId": review["officialId"], "marketSHA256": review["marketSHA256"],
                            "reviewedAt": review["reviewedAt"]}
    row["identity"].update({"game": "onepiece", "language": "ja", "officialId": review["officialId"],
                            "artworkId": review["officialId"], "grade": review["target"]["grade"],
                            "setCode": review["target"]["setCode"]})
    row["issues"] = [issue for issue in row["issues"] if issue not in {
        "game_unknown", "language_unknown", "variant_unknown", "setCode_unknown", "grade_unknown",
        "canonical_identity_not_verified"}]


def verified_listing(row: dict) -> bool:
    return (row.get("verification") == "verified_exact" and row.get("saleStatus") in {"active", "sold"}
            and row.get("fetchStatus") == "ok" and not row.get("stale")
            and row.get("identity", {}).get("quantity") == 1 and not row["identity"].get("bundle")
            and bool(row.get("statusEvidence")) and bool(row.get("artworkReview")))


def load_watchlist(path: Path, max_items: int) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        raise ValueError("Watchlist requires an items array")
    selected = []
    ids = set()
    for raw in data["items"]:
        if not isinstance(raw, dict) or raw.get("enabled", True) is not True:
            continue
        item = dict(raw)
        item_id = item.get("itemId", "")
        url = item.get("sourceUrl", "")
        if not isinstance(item_id, str) or re.fullmatch(r"m\d{11}", item_id) is None or not isinstance(url, str) or not valid_item_url(url) or url.rsplit("/", 1)[-1] != item_id:
            raise ValueError("Watchlist contains an invalid canonical item URL or ID")
        if item_id in ids:
            raise ValueError("Watchlist contains duplicate item IDs")
        if item.get("game") is not None and item["game"] not in GAME_KEYS:
            raise ValueError("Watchlist contains an unsupported game hint")
        ids.add(item_id)
        selected.append(item)
    if not selected or len(selected) > max_items:
        raise ValueError("Enabled watchlist size must be between 1 and --max-items")
    return selected


def refresh(items: list[dict[str, Any]], previous: dict[str, Any], observed_at: str,
            fetcher: Callable[[str, float], str] = fetch_public_html, timeout: float = 20,
            *, reviews=None, digest=photo_digest, render=None) -> dict[str, Any]:
    old = {row.get("itemId"): row for row in previous.get("references", []) if isinstance(row, dict)}

    def collect(item):
        try:
            row = parse_listing(fetcher(item["sourceUrl"], timeout), item, observed_at)
            if reviews and item["itemId"] in reviews:
                bind_review(row, reviews[item["itemId"]], timeout, digest)
            return row
        except (HTTPError, URLError, TimeoutError, ValueError, UnicodeError, OSError) as error:
            prior = old.get(item["itemId"])
            row = dict(prior) if prior else {"id": "mercari:" + item["itemId"], "itemId": item["itemId"],
                "sourceUrl": item["sourceUrl"], "title": None, "imageUrl": None, "price": None,
                "observedAt": None, "lastSuccessfulAt": None, "saleStatus": "unknown", "soldAt": None,
                "identity": {}, "matchHints": {"game": item.get("game"), "cardNumbers": []},
                "priceBasis": "displayed_listing_price", "sourceCaptureKind": "public_html_metadata"}
            row.update({"lastAttemptAt": observed_at, "fetchStatus": "error", "stale": True,
                        "verification": "unverified", "valuationEligible": False,
                        "lastError": type(error).__name__ + ": " + str(error)[:180]})
            if isinstance(error, HTTPError):
                row["httpStatus"] = error.code
            row["lastKnownSaleStatus"] = row.get("saleStatus", "unknown")
            row["saleStatus"] = "unknown"
            row["statusEvidence"] = None
            row["soldAt"] = None
            row["issues"] = sorted(set(row.get("issues", []) + ["refresh_failed", "canonical_identity_not_verified"]))
            return row

    with ThreadPoolExecutor(max_workers=min(3, len(items))) as pool:
        rows = list(pool.map(collect, items))
    render_outcomes = render(rows, timeout) if render else {}
    succeeded = sum(row["fetchStatus"] == "ok" for row in rows)
    verified = [row for row in rows if verified_listing(row)]
    return {
        "schemaVersion": 1, "source": "mercari", "updatedAt": observed_at,
        "coverage": {"mode": "watchlist", "discovery": "manual_urls", "trackedCount": len(items),
                     "fetchedCount": succeeded, "errorCount": len(rows) - succeeded, "verifiedQuoteCount": len(verified),
                     "renderedReview": render_outcomes, "searchUrlTemplate": SOURCE_SEARCH_URL,
                     "notes": ["Known public listing URLs are refreshed; new listings are not automatically discovered.",
                               "Prices are listing references. Unknown sale status is preserved; sold dates are not inferred.",
                               "Reference candidates are excluded from portfolio valuations and market-price averages."]},
        "references": rows, "verifiedQuotes": verified,
    }


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--watchlist", type=Path, default=REPO_ROOT / "data/mercari-reference-watchlist.json")
    parser.add_argument("--output", type=Path, default=REPO_ROOT / "data/mercari-references.json")
    parser.add_argument("--max-items", type=int, default=20)
    parser.add_argument("--timeout", type=float, default=20)
    parser.add_argument("--check-reviewed-dom", action="store_true",
                        help="Read all selected reviewed item pages and fail unless each rendered listing was confirmed")
    args = parser.parse_args(argv)
    if not 1 <= args.max_items <= 100 or not 1 <= args.timeout <= 60:
        parser.error("max-items must be 1..100 and timeout 1..60 seconds")
    try:
        items = load_watchlist(args.watchlist, args.max_items)
        previous = json.loads(args.output.read_text(encoding="utf-8")) if args.output.exists() else {}
        if not isinstance(previous, dict):
            raise ValueError("Previous output must be a JSON object")
        if __package__:
            from .mercari_rendered import observe_reviewed
        else:
            from mercari_rendered import observe_reviewed
        result = refresh(items, previous, utc_now(), timeout=args.timeout, reviews=approved_reviews(REPO_ROOT),
                         render=lambda rows, timeout: observe_reviewed(rows, timeout, utc_now, check_all=args.check_reviewed_dom))
        args.output.parent.mkdir(parents=True, exist_ok=True)
        temporary = args.output.with_name(args.output.name + ".tmp")
        temporary.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        temporary.replace(args.output)
        print(json.dumps({"source": "mercari", **{key: result["coverage"][key] for key in
            ("trackedCount", "fetchedCount", "errorCount", "verifiedQuoteCount", "renderedReview")}}, ensure_ascii=False))
        if args.check_reviewed_dom:
            outcomes = result["coverage"]["renderedReview"]
            return 0 if len(outcomes) == len(items) and all(value == "confirmed" for value in outcomes.values()) else 1
        return 0 if result["coverage"]["fetchedCount"] else 1
    except (OSError, ValueError, TypeError) as error:
        print("Mercari reference refresh failed: " + str(error), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
