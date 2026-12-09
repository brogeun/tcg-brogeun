import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts import build_us_market_history as history


class USMarketHistoryTests(unittest.TestCase):
    def test_compacts_equal_prices_without_filling_missing_observations(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "data/us-market").mkdir(parents=True)
            manifest = {"source": "TCGCSV", "currency": "USD", "sets": [{"code": "EN-TEST", "pricedCount": 2}]}
            (root / "data/us-market.json").write_text(json.dumps(manifest))
            quote = {"currency": "USD", "priceKind": "market_estimate", "marketPrice": 41.23, "lowPrice": 1,
                     "isLastCompletedSale": False}
            source = {"source": "TCGCSV", "currency": "USD", "language": "en", "setCode": "EN-TEST",
                      "cards": {"001": {"productId": "101", "printings": {"Normal": quote, "Holofoil": {**quote, "marketPrice": None}}},
                                "002": {"productId": "133", "printings": {"Normal": {**quote, "marketPrice": 2}}}}}
            for date, available in [("2026-12-01", True), ("2026-12-02", True), ("2026-12-03", False), ("2026-12-04", True)]:
                source["sourceAsOf"] = date + "T20:00:00Z"
                payload = {**source, "cards": {**source["cards"]} if available else {"002": source["cards"]["002"]}}
                (root / "data/us-market/EN-TEST.json").write_text(json.dumps(payload))
                history.collect(root)
            bucket = history.product_bucket("101")
            path = root / f"data/us-market/history/{bucket:02}.json"
            result = json.loads(path.read_bytes())
            self.assertEqual(result["products"]["101"], {"Normal": [[0, 4123, 1], [3, 4123]]})
            self.assertEqual(result["products"]["133"], {"Normal": [[0, 200, 3]]})
            previous = path.read_bytes()
            history.collect(root)
            self.assertEqual(previous, path.read_bytes())

    def test_wrong_currency_or_reported_sale_is_never_a_market_price_point(self):
        quote = {"currency": "CAD", "priceKind": "market_estimate", "marketPrice": 91, "isLastCompletedSale": True}
        shard = {"source": "TCGCSV", "currency": "USD", "language": "en", "sourceAsOf": "2026-12-01T20:00:00Z",
                 "cards": {"001": {"productId": "1", "printings": {"Holofoil": quote}}}}
        self.assertEqual(list(history.dates_and_quotes(shard)), [])
