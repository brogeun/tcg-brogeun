"""Build the Japanese SV2a finish index without borrowing any product's quote."""
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TITLE = re.compile(r'\[SV2a (\d{3}/165)\]\(Enhanced Expansion Pack "Pokemon Card 151"\)$')
FINISHES = {"Monster Ball Mirror": "monster-ball", "Master Ball Mirror": "master-ball"}


def build(base_cards, products):
    bases = {card["number"]: str(card["id"]) for card in base_cards}
    groups = defaultdict(dict)
    ids = set()
    for product in products:
        name = product.get("name", "").strip()
        match = TITLE.search(name)
        if not match or product.get("brand") != "pokemon" or product.get("kind") != "card":
            continue
        number = match[1]
        if product.get("productNumber", "").upper() != "PKMN-TCG-SV2A-" + number[:3]:
            continue
        prefix = name[:match.start()].strip()
        finish = FINISHES.get(prefix.partition(": ")[2], "base")
        product_id = str(product["id"])
        if not product_id.isdigit() or product_id in ids or finish in groups[number]:
            raise ValueError("Ambiguous SV2a printing: " + number)
        image = product.get("thumbnailUrl") or ""
        if not image.startswith("https://cdn.snkrdunk.com/"):
            raise ValueError("Missing SV2a artwork: " + product_id)
        if finish == "base" and (product_id != bases.get(number) or ": " in prefix):
            raise ValueError("Unknown base or finish: " + number)
        ids.add(product_id)
        groups[number][finish] = {"id": product_id, "finish": finish, "name": name, "image": image}
    expected = {f"{n:03}/165" for n in range(1, 211)}
    if set(groups) != expected or set(bases) != expected:
        raise ValueError("Incomplete SV2a number coverage")
    mirrors = {}
    for number, prints in sorted(groups.items()):
        if len(prints) == 1 and "base" in prints:
            continue
        if set(prints) != {"base", *FINISHES.values()}:
            raise ValueError("Incomplete SV2a mirror pair: " + number)
        mirrors[number] = {"baseId": prints["base"]["id"], "printings": [prints[key] for key in FINISHES.values()]}
    if len(mirrors) != 153:
        raise ValueError("Expected 153 mirror pairs")
    return {"setCode": "SV2a", "language": "ja", "mirrors": mirrors}


if __name__ == "__main__":
    def read(name):
        return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))
    index = build(read("cards-by-set/SV2a.json")["cards"], read("cards-meta.json")["cards"])
    (ROOT / "data/pokemon-151-mirrors.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
