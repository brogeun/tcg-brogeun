"""Roll verified TCGCSV price snapshots into lazy, per-product history buckets."""
from __future__ import annotations

import argparse
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import re
import subprocess

try:
    from .collect_us_market import PRINTINGS, ROOT, atomic_json, positive
except ImportError:
    from collect_us_market import PRINTINGS, ROOT, atomic_json, positive

BUCKETS = 32
DAYS = 60
KIND = "ungraded_market_estimate_history"


def product_bucket(pid):
    return int(pid[-8:]) % BUCKETS


def dates_and_quotes(shard):
    if shard.get("source") != "TCGCSV" or shard.get("currency") != "USD" or shard.get("language") != "en":
        raise ValueError("Unexpected market snapshot provenance")
    if not shard["cards"]:
        return
    stamp = datetime.fromisoformat(shard["sourceAsOf"].replace("Z", "+00:00"))
    if stamp.tzinfo is None:
        raise ValueError("US observation date has no timezone")
    day = stamp.astimezone(timezone.utc).date().isoformat()
    for card in shard["cards"].values():
        pid = card["productId"]
        if not isinstance(pid, str) or not re.fullmatch(r"[1-9][0-9]{0,11}", pid):
            raise ValueError("Invalid market product ID")
        for printing, quote in card["printings"].items():
            value = quote.get("marketPrice")
            if (printing not in PRINTINGS or quote.get("currency") != "USD"
                    or quote.get("priceKind") != "market_estimate"
                    or quote.get("isLastCompletedSale") is not False or not positive(value)):
                continue
            cents = int((Decimal(str(value)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
            if cents > 0:
                yield pid, printing, day, cents


def source_shards(read):
    manifest = json.loads(read("data/us-market.json"))
    if manifest.get("source") != "TCGCSV" or manifest.get("currency") != "USD":
        raise ValueError("Unexpected US price manifest")
    for entry in manifest["sets"]:
        code = entry["code"]
        if not re.fullmatch(r"(?:EN-[A-Z0-9-]+|RB-EN-[A-Z0-9]+)", code):
            raise ValueError("Unexpected US set code")
        if entry.get("pricedCount", 0) > 0:
            shard = json.loads(read(f"data/us-market/{code}.json"))
            if shard.get("setCode") != code:
                raise ValueError("US price shard identity mismatch")
            yield shard


def unpack(bucket, payload):
    if (payload.get("bucket") != bucket or payload.get("schemaVersion") != 1
            or payload.get("source") != "TCGCSV" or payload.get("upstreamMarket") != "TCGplayer"
            or payload.get("currency") != "USD" or payload.get("priceKind") != KIND):
        raise ValueError("Unexpected US market history bucket")
    days = payload["days"]
    if days != sorted(set(days)) or any(date.fromisoformat(day).isoformat() != day for day in days):
        raise ValueError("Invalid US history dates")
    for pid, printings in payload["products"].items():
        if not re.fullmatch(r"[1-9][0-9]{0,11}", pid) or product_bucket(pid) != bucket:
            raise ValueError("Wrong US history product bucket")
        for printing, points in printings.items():
            if printing not in PRINTINGS:
                raise ValueError("Unknown US history printing")
            previous = -1
            for point in points:
                start, cents, *end = point
                last = end[0] if end else start
                if (len(end) > 1 or any(type(n) is not int for n in (start, cents, last))
                        or not previous < start <= last < len(days) or cents <= 0):
                    raise ValueError("Invalid US history point")
                for i in range(start, last + 1):
                    yield pid, printing, days[i], cents
                previous = last


def compact_points(points, indexes):
    packed = []
    for day, cents in sorted(points.items()):
        if day not in indexes:
            continue
        current = indexes[day]
        previous = packed[-1] if packed else None
        if previous and previous[1] == cents and (previous[2] if len(previous) == 3 else previous[0]) + 1 == current:
            previous[2:] = [current]
        else:
            packed.append([current, cents])
    return packed


def pack(bucket, products, keep_since):
    days = sorted({day for printings in products.values() for points in printings.values()
                   for day in points if day >= keep_since})
    indexes = {day: i for i, day in enumerate(days)}
    packed = {}
    for pid, printings in sorted(products.items()):
        for printing, points in sorted(printings.items()):
            recent = compact_points(points, indexes)
            if recent:
                packed.setdefault(pid, {})[printing] = recent
    return {"schemaVersion": 1, "source": "TCGCSV", "upstreamMarket": "TCGplayer",
            "currency": "USD", "timezone": "UTC", "priceKind": KIND, "bucket": bucket,
            "days": days, "products": packed}


def collect(root, commits=()):
    output = root / "data/us-market/history"
    buckets = [{} for _ in range(BUCKETS)]
    latest = ""

    def add(rows, replace):
        nonlocal latest
        for pid, printing, day, cents in rows:
            latest = max(latest, day)
            points = buckets[product_bucket(pid)].setdefault(pid, {}).setdefault(printing, {})
            if replace:
                points[day] = cents
            else:
                points.setdefault(day, cents)

    for bucket in range(BUCKETS):
        path = output / f"{bucket:02}.json"
        if path.exists():
            add(unpack(bucket, json.loads(path.read_bytes())), replace=False)

    for commit in commits:
        if not re.fullmatch(r"[0-9a-f]{7,40}", commit):
            raise ValueError("Expected a Git commit SHA")
        def archived(path):
            return subprocess.check_output(["git", "-C", str(root), "show", f"{commit}:{path}"])
        for shard in source_shards(archived):
            add(dates_and_quotes(shard), replace=False)
    for shard in source_shards(lambda path: (root / path).read_bytes()):
        add(dates_and_quotes(shard), replace=True)
    if not latest:
        return

    keep_since = (date.fromisoformat(latest) - timedelta(days=DAYS - 1)).isoformat()
    for bucket, products in enumerate(buckets):
        path = output / f"{bucket:02}.json"
        payload = pack(bucket, products, keep_since)
        if payload["products"] or path.exists():
            encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
            if not path.exists() or path.read_text(encoding="utf-8") != encoded:
                atomic_json(path, payload)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--commits", nargs="*", default=[])
    args = parser.parse_args()
    collect(args.root, args.commits)
