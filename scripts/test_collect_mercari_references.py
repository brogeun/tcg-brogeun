import json
from pathlib import Path
import tempfile
import unittest
from urllib.error import URLError

from collect_mercari_references import approved_reviews, infer_identity, load_watchlist, parse_listing, refresh, valid_item_url

URL = "https://jp.mercari.com/item/m47783276036"
ITEM = {"itemId": "m47783276036", "sourceUrl": URL, "game": "onepiece"}
NOW = "2026-10-29T12:00:00Z"


def page(title="ワンピース OP05-119 SEC", price="500", currency="JPY", extra=""):
    return ('<title>' + title + ' - メルカリ</title>'
            '<meta property="og:title" content="' + title + ' by メルカリ">'
            '<meta name="product:price:amount" content="' + price + '">'
            '<meta name="product:price:currency" content="' + currency + '">'
            '<meta property="og:locale" content="ja_JP">' + extra)


class OriginalListingParsingTests(unittest.TestCase):
    def test_script_translations_do_not_imply_sold_or_active(self):
        row = parse_listing(page(extra='<script>{"sold":"売り切れました","buy":"購入手続きへ"}</script>'), ITEM, NOW)
        self.assertEqual(row["saleStatus"], "unknown")
        self.assertEqual(row["price"], {"amount": 500, "currency": "JPY"})
        self.assertIsNone(row["soldAt"])
        self.assertFalse(row["valuationEligible"])
        self.assertEqual(row["verification"], "unverified")

    def test_site_locale_and_sec_do_not_establish_language_variant_or_grade(self):
        row = parse_listing(page(), ITEM, NOW)
        for field in ("language", "variant", "grade", "setCode", "quantity"):
            self.assertIsNone(row["identity"][field])

    def test_purchase_and_sold_labels_require_real_buttons(self):
        for text, expected in (("購入手続きへ", "active"), ("売り切れました", "sold")):
            row = parse_listing(page(extra='<button><span>' + text + '</span></button>'), ITEM, NOW)
            self.assertEqual(row["saleStatus"], expected)
            self.assertFalse(row["valuationEligible"])
            self.assertIsNone(row["soldAt"])
        self.assertEqual(parse_listing(page(extra='<p>売り切れました</p>'), ITEM, NOW)["saleStatus"], "unknown")

    def test_conflicting_buttons_fail_closed(self):
        row = parse_listing(page(extra='<button>売り切れました</button><button>購入手続きへ</button>'), ITEM, NOW)
        self.assertEqual(row["saleStatus"], "unknown")

    def test_english_psa_and_four_card_lot_are_separate_claims(self):
        row = parse_listing(page("ONE PIECE ENGLISH 2ND ANNIVERSARY OP05-119 PSA10 4枚セット", "19000"), ITEM, NOW)
        self.assertEqual(row["identity"]["language"], "en")
        self.assertEqual(row["identity"]["grade"], "PSA10")
        self.assertEqual(row["identity"]["quantity"], 4)
        self.assertTrue(row["identity"]["bundle"])
        self.assertEqual(row["price"]["amount"], 19000)  # Never a synthetic unit price.
        self.assertFalse(row["valuationEligible"])

    def test_wrong_number_is_not_replaced_by_watchlist_hint(self):
        row = parse_listing(page("ワンピース PSA10 ウタ SEC SP OP02-120"), dict(ITEM, cardNumber="OP05-119"), NOW)
        self.assertEqual(row["identity"]["cardNumber"], "OP02-120")
        self.assertEqual(row["matchHints"]["cardNumbers"], ["OP02-120"])
        self.assertFalse(row["valuationEligible"])

    def test_recommendation_numbers_do_not_contaminate_identity(self):
        row = parse_listing(page(extra='<div>この商品を見ている人におすすめ</div><div>OP02-120</div>'), ITEM, NOW)
        self.assertEqual(row["identity"]["cardNumber"], "OP05-119")

    def test_recommendation_purchase_buttons_do_not_define_main_item_status(self):
        row = parse_listing(page(extra='<div>この商品を見ている人におすすめ</div><button>購入手続きへ</button>'), ITEM, NOW)
        self.assertEqual(row["saleStatus"], "unknown")

    def test_missing_zero_negative_or_wrong_currency_price_is_rejected(self):
        for price, currency in (("", "JPY"), ("0", "JPY"), ("-20", "JPY"), ("500", "USD")):
            with self.subTest(price=price, currency=currency), self.assertRaises(ValueError):
                parse_listing(page(price=price, currency=currency), ITEM, NOW)

    def test_manga_parallel_and_multiple_numbers_remain_distinct(self):
        self.assertEqual(infer_identity("OP05-119 コミパラ")["variant"], "manga")
        self.assertEqual(infer_identity("OP05-119 パラレル")["variant"], "parallel")
        self.assertIsNone(infer_identity("OP05-119 OP02-120 2枚セット")["cardNumber"])

    def test_game_hint_does_not_promote_unobserved_identity(self):
        row = parse_listing(page("PSA10 ENGLISH 2ND ANNIVERSARY ルフィ"), ITEM, NOW)
        self.assertIsNone(row["identity"]["game"])
        self.assertEqual(row["matchHints"]["game"], "onepiece")
        self.assertEqual(row["matchHints"]["cardNumbers"], [])


class ReviewedOriginalOfferTests(unittest.TestCase):
    review = {
        "itemId": ITEM["itemId"], "sourceUrl": URL, "cardNumber": "P-071", "officialId": "P-071",
        "marketName": "ワンピースカードゲーム マルコ P-071 プロモ",
        "marketImage": f"https://static.mercdn.net/item/detail/orig/photos/{ITEM['itemId']}_1.jpg?123",
        "language": "ja", "verification": "visual-original-image-review",
        "reviewStatus": "verified-same-japanese-artwork-and-printed-number",
        "marketSHA256": "a" * 64, "sourceSHA256": "b" * 64, "reviewedAt": "2026-10-01",
        "target": {"setCode": "P", "grade": "raw"},
    }

    def html(self, status="", quantity="1", offer=None):
        title = self.review["marketName"]
        structured = '<script type="application/ld+json">' + json.dumps(offer) + '</script>' if offer else ""
        return page(title, "399", extra=f'<meta property="og:image" content="{self.review["marketImage"]}">'
                    f'<h1>{title}</h1><div>{status}</div><h2>商品の説明</h2>'
                    f'<div>種別: シングルカード {quantity}枚</div>{structured}')

    def collect(self, html, digest="a"*64):
        return refresh([ITEM], {}, NOW, lambda url, timeout: html,
                       reviews={ITEM["itemId"]: self.review}, digest=lambda *args: digest)

    def test_stored_review_targets_match_approved_photo_and_card_identity(self):
        reviews = approved_reviews(Path(__file__).resolve().parents[1])
        self.assertTrue({"m20495784630", "m37239831523", "m46468144944", "m16953308455"} <= set(reviews))
        for row in reviews.values():
            self.assertEqual(row["target"]["printedNumber"], row["cardNumber"])
            self.assertEqual(row["target"]["officialId"], row["officialId"])
            self.assertEqual(row["target"]["grade"], "raw")

    def test_exact_product_offer_and_source_quantity_work_on_international_page(self):
        title = self.review["marketName"]
        form = ('<section data-testid="item-feature-section"><a href="/en/search?attribute=1" '
                'data-location="item_details:item_info:metadata_link"><span>種別: シングルカード 1枚</span></a></section>')
        offer = {"@type": "Product", "productID": ITEM["itemId"], "name": title, "image": [self.review["marketImage"]],
                 "offers": {"@type": "Offer", "priceCurrency": "JPY", "price": 399,
                            "availability": "https://schema.org/SoldOut", "url": URL.replace("/item/", "/en/item/")}}
        extra = f'<meta property="og:url" content="{URL}"><meta property="og:image" content="{self.review["marketImage"]}">'
        def original(fields, html):
            return page(title, "399", extra=extra + html + '<script type="application/ld+json">'
                        + json.dumps(dict(offer, **fields)) + '</script>').replace("by メルカリ", "by Mercari")
        row = self.collect(original({}, form))["verifiedQuotes"][0]
        self.assertEqual(row["saleStatus"], "sold")
        self.assertEqual(row["statusEvidence"], "item_scoped_public_offer")
        for changes in ({"productID": "m00000000000"}, {"image": ["other"]}, {"name": "wrong"}, {"offers": {}}):
            self.assertFalse(self.collect(original(changes, form))["verifiedQuotes"])
        self.assertFalse(self.collect(original({}, form.replace('item-feature-section', 'recommendations')))["verifiedQuotes"])

    def test_reviewed_current_single_and_source_header_produce_displayed_ask_only(self):
        for label, status in (("購入手続きへ", "active"), ("売り切れました", "sold")):
            record = self.collect(self.html(label))
            row, = record["verifiedQuotes"]
            self.assertEqual(row, record["references"][0])
            self.assertEqual(record["coverage"]["verifiedQuoteCount"], 1)
            self.assertEqual(row["identity"]["officialId"], "P-071")
            self.assertEqual(row["price"], {"amount": 399, "currency": "JPY"})
            self.assertEqual(row["statusEvidence"], "visible_product_header")
            self.assertEqual(row["saleStatus"], status)
            self.assertFalse(row["valuationEligible"])
            self.assertIsNone(row["soldAt"])

    def test_ambiguous_or_changed_photo_title_quantity_or_state_never_verifies_price(self):
        for html, digest in ((self.html(), "a"*64), (self.html("購入手続きへ", "2"), "a"*64),
                             (self.html("購入手続きへ").replace("マルコ", "マルコ コピー"), "a"*64),
                             (self.html("購入手続きへ"), "c"*64),
                             (self.html().replace("商品の説明</h2>", "商品の説明</h2><p>売り切れました</p>"), "a"*64)):
            self.assertEqual(self.collect(html, digest)["verifiedQuotes"], [])

    def test_structured_offer_must_be_same_item_amount_currency_and_conclusive_state(self):
        offer = {"@type": "Offer", "url": URL, "price": 399, "priceCurrency": "JPY",
                 "availability": "https://schema.org/InStock"}
        def capture(fields, label=""):
            return self.collect(self.html(label, offer={"@type": "Product", "offers": dict(offer, **fields)}))
        self.assertEqual(capture({})["verifiedQuotes"][0]["saleStatus"], "active")
        self.assertEqual(capture({"availability": "https://schema.org/SoldOut"})["verifiedQuotes"][0]["saleStatus"], "sold")
        for conflict in ({"url": "https://jp.mercari.com/item/m12345678901"}, {"price": 1},
                         {"priceCurrency": "USD"}, {"availability": "https://schema.org/OutOfStock"}):
            self.assertEqual(capture(conflict)["verifiedQuotes"], [])
        self.assertEqual(capture({}, "売り切れました")["references"][0]["saleStatus"], "unknown")


class RenderedListingEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.row = {"itemId": ITEM["itemId"], "fetchStatus": "ok", "verification": "verified_exact",
                    "artworkReview": {"officialId": "P-071"}, "title": "マルコ P-071",
                    "sourceUrl": URL, "imageUrl": "approved-item-image", "price": {"amount": 399, "currency": "JPY"},
                    "identity": {"quantity": None, "bundle": None}, "saleStatus": "unknown",
                    "issues": ["quantity_unknown", "sale_status_unknown"]}
        self.observation = {"url": URL, "canonical": URL, "image": self.row["imageUrl"], "title": self.row["title"],
                            "price": "￥ 399", "features": ["種別: シングルカード 1枚", "言語: 日本語版"],
                            "checkout": [{"text": "購入手続きへ", "disabled": False}], "observedAt": NOW}

    def test_confirmed_scoped_fields_preserve_price_and_never_infer_settlement(self):
        from mercari_rendered import apply_rendered
        for label, disabled, status in (("購入手続きへ", False, "active"), ("売り切れました", True, "sold")):
            row = {**self.row, "identity": dict(self.row["identity"])}
            observation = {**self.observation, "checkout": [{"text": label, "disabled": disabled}]}
            self.assertEqual(apply_rendered(row, observation), "confirmed")
            self.assertEqual((row["saleStatus"], row["identity"]["quantity"], row["price"]["amount"]), (status, 1, 399))
            self.assertFalse(row["valuationEligible"])
            self.assertIsNone(row["soldAt"])

    def test_mercari_international_checkout_labels_keep_the_jpy_price(self):
        from mercari_rendered import apply_rendered
        for text, disabled, status in (("Buy now", False, "active"), ("Sold", True, "sold")):
            row = {**self.row, "identity": dict(self.row["identity"])}
            observation = {**self.observation, "url": URL.replace("/item/", "/en/item/"),
                           "checkout": [{"text": text, "disabled": disabled}]}
            self.assertEqual(apply_rendered(row, observation), "confirmed")
            self.assertEqual(row["saleStatus"], status)
            self.assertEqual(row["price"], {"amount": 399, "currency": "JPY"})

    def test_rendered_native_offer_requires_the_exact_photo_item_and_jpy_offer(self):
        from mercari_rendered import native_offers, apply_rendered
        offer = {"@type": "Offer", "url": URL.replace("/item/", "/en/item/"), "price": 399, "priceCurrency": "JPY",
                 "availability": "https://schema.org/InStock"}
        product = {"@type": "Product", "productID": ITEM["itemId"], "image": [self.row["imageUrl"]],
                   "name": self.row["title"], "offers": offer}
        self.assertEqual(native_offers([json.dumps(product)], self.row), {(399, "active")})
        for changes in ({"productID": "other"}, {"name": "other"}, {"image": ["other"]},
                        {"offers": {**offer, "priceCurrency": "USD"}}, {"offers": {**offer, "url": URL+"/other"}}):
            self.assertFalse(native_offers([json.dumps({**product, **changes})], self.row))
        self.assertEqual(apply_rendered(self.row, {**self.observation, "nativeOfferState": "sold"}), "conflicting_observations")

    def test_changed_foreign_or_ambiguous_details_cannot_confirm_offer(self):
        from mercari_rendered import apply_rendered
        for delta in ({"price": "¥400"}, {"price": "$399"}, {"image": "different-photo"}, {"url": URL + "/other"},
                      {"canonical": URL + "/other"}, {"title": "another printing"}, {"features": []},
                      {"features": ["種別: シングルカード 1枚", "種別: 複数カード 2枚"]},
                      {"checkout": [{"text": "購入手続きへ", "disabled": True}]}):
            self.assertNotEqual(apply_rendered(self.row, {**self.observation, **delta}), "confirmed")
            self.assertEqual(self.row["saleStatus"], "unknown")

    def test_http_denial_prevents_browser_even_for_other_known_products(self):
        from mercari_rendered import observe_reviewed
        rows = [self.row, {"fetchStatus": "error", "httpStatus": 429}]
        self.assertEqual(observe_reviewed(rows, 1, lambda: NOW), {ITEM["itemId"]: "deferred_after_source_denial"})
        self.assertEqual(observe_reviewed([{**self.row, "verification": "unverified"}], 1, lambda: NOW), {})


class RefreshAndWatchlistTests(unittest.TestCase):
    def test_exact_original_urls_only(self):
        self.assertTrue(valid_item_url(URL))
        for url in (URL.replace("https", "http"), URL.replace("jp.mercari.com", "evil.example"), URL + "?redirect=x", URL + "/other", "https://jp.mercari.com@evil.example/item/m47783276036"):
            self.assertFalse(valid_item_url(url))

    def test_duplicate_invalid_and_over_limit_watchlists_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "watchlist.json"
            for items, limit in (([ITEM, ITEM], 20), ([dict(ITEM, sourceUrl="https://evil.example/item/m47783276036")], 20), ([ITEM], 0)):
                path.write_text(json.dumps({"items": items}), encoding="utf-8")
                with self.assertRaises(ValueError):
                    load_watchlist(path, limit)

    def test_failed_refresh_preserves_last_good_price_and_observation_time(self):
        first = refresh([ITEM], {}, NOW, lambda url, timeout: page())
        def fail(url, timeout):
            raise URLError("source temporarily unavailable")
        second = refresh([ITEM], first, "2026-10-30T12:00:00Z", fail)
        row = second["references"][0]
        self.assertEqual(row["price"]["amount"], 500)
        self.assertEqual(row["observedAt"], NOW)
        self.assertEqual(row["lastAttemptAt"], "2026-10-30T12:00:00Z")
        self.assertEqual(row["fetchStatus"], "error")
        self.assertTrue(row["stale"])
        self.assertFalse(row["valuationEligible"])
        self.assertEqual(second["coverage"]["errorCount"], 1)

    def test_failed_first_fetch_never_fabricates_price_or_date(self):
        def fail(url, timeout):
            raise TimeoutError("timeout")
        row = refresh([ITEM], {}, NOW, fail)["references"][0]
        self.assertIsNone(row["price"])
        self.assertIsNone(row["observedAt"])
        self.assertIsNone(row["soldAt"])

    def test_refresh_failure_does_not_present_last_known_active_as_current(self):
        first = refresh([ITEM], {}, NOW, lambda url, timeout: page(extra='<button>購入手続きへ</button>'))
        def fail(url, timeout):
            raise TimeoutError("timeout")
        row = refresh([ITEM], first, "2026-10-30T12:00:00Z", fail)["references"][0]
        self.assertEqual(row["saleStatus"], "unknown")
        self.assertEqual(row["lastKnownSaleStatus"], "active")
        self.assertEqual(row["observedAt"], NOW)
        self.assertIsNone(row["statusEvidence"])

    def test_sold_and_active_candidates_are_not_averaged_or_made_verified(self):
        second = dict(ITEM, itemId="m10897947375", sourceUrl="https://jp.mercari.com/item/m10897947375")
        result = refresh([ITEM, second], {}, NOW, lambda url, timeout: page(extra='<button>' + ("売り切れました" if url == URL else "購入手続きへ") + '</button>'))
        self.assertEqual({row["saleStatus"] for row in result["references"]}, {"sold", "active"})
        self.assertEqual(result["verifiedQuotes"], [])
        self.assertEqual(result["coverage"]["verifiedQuoteCount"], 0)
        self.assertTrue(all(not row["valuationEligible"] for row in result["references"]))
        self.assertNotIn("averagePrice", result)


if __name__ == "__main__":
    unittest.main(verbosity=2)
