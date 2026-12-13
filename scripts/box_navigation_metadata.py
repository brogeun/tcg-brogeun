"""Attach publisher product codes, edition references and local release status."""
from datetime import datetime
from zoneinfo import ZoneInfo

TOKYO = ZoneInfo("Asia/Tokyo")
PENDING = {"official-not-published", "release-pending"}
# These rereleases share a named main product. They have no confirmed edition roster.
REPRINT_PRODUCTS = {
    "BOX:963188": "ws-jp:357",  # Hololive Production
    "BOX:963187": "ws-jp:419",  # Hololive Production Vol.2
    "BOX:953850": "ws-jp:552",  # Touhou Project: Black and White Lotus Land
    "BOX:958686": "ws-jp:288",  # Sword Art Online 10th Anniversary (SAO/S71)
}


def release_day(box):
    if box.get("officialReleaseDate"):
        return box["officialReleaseDate"]
    stamp = box.get("releasedAt")
    if stamp and stamp[:4].isdigit() and stamp[:4] >= "1900":
        try:
            return datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone(TOKYO).date().isoformat()
        except ValueError:
            pass
    return ""


def annotate(manifest, today=None):
    today = today or datetime.now(TOKYO).date().isoformat()
    for game in manifest["games"]:
        sets = {s["id"]: s for s in game["sets"]}
        publisher_sets = {
            s["officialProductId"]: s for s in sets.values()
            if s.get("officialComplete") and s.get("inclusionScope") == "product"
            and s.get("coverage") == "official-product-list" and s.get("officialProductId")
        }
        for box in game["boxes"]:
            main_sets = [sets[s] for s in box["setIds"] if s in sets]
            codes = {s["code"] for s in main_sets if s.get("coverage") == "official-product-list"
                     and s.get("inclusionScope") == "product" and s.get("code")}
            source_code = box.get("code")
            box.pop("officialCode", None)
            if len(codes) == 1 and (game["id"] == "yugioh" or
                                    (game["id"], source_code) in {("union_arena", "UA5"), ("dragon_ball_fusion_world", "BP04")}):
                code = next(iter(codes))
                if source_code != code:
                    box["officialCode"] = code

            if box.get("coverage") in PENDING:
                date = release_day(box)
                if date and date <= today:
                    box["coverage"] = "released-list-pending"

            if box["id"] not in REPRINT_PRODUCTS or game["id"] != "weiss_schwarz":
                continue
            box.pop("referenceSetId", None)
            box.pop("referenceCardCount", None)
            if box.get("setIds") or box.get("officialMembershipComplete") or box.get("officialCatalogueComplete"):
                continue
            # Marketplace release dates for these four boxes belong to other editions.
            if not box.get("officialReleaseDate"):
                box.pop("releasedAt", None)
            source = publisher_sets.get(REPRINT_PRODUCTS[box["id"]])
            if source and source["sourceGame"] == box["sourceGame"]:
                box.update(referenceSetId=source["id"], referenceCardCount=source["cardCount"])


if __name__ == "__main__":
    import argparse
    from pathlib import Path
    from build_tcg_card_info import read_json, atomic_write

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    path = parser.parse_args().manifest
    data = read_json(path)
    annotate(data)
    atomic_write(path, data)
