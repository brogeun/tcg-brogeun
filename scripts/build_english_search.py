"""Build a lazy-loaded search index without duplicating price histories or images."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def build(root=ROOT):
    def read(path):
        return json.loads((root / path).read_text('utf-8'))

    catalog = read('data/english-catalog.json')
    names = read('data/english-card-names-ko.json')['names']
    images, image_ids, sets = [], {}, []
    entries = list(catalog['sets'])
    # This TCGdex set is published separately from the regular TCG Collector feed.
    if not any(entry['code'] == 'EN-DLR' for entry in entries):
        entries.insert(0, {'code': 'EN-DLR'})

    for entry in entries:
        code = entry['code']
        shard = read(f'data/english-sets/{code}.json')
        rows = []
        for card in shard['cards']:
            source_id = str(card['sourceId'])
            row = [source_id, card['name'], names.get(card['name'], ''), card['number']]
            official = card.get('officialNumber')
            if code == 'EN-DLR' and official is not None:
                if not re.fullmatch(r'[0-9]{3}', official) or source_id != f'me06-{official}' or card['number'].split('/')[0] != official:
                    raise ValueError(f'Invalid Delta Reign printing: {source_id}')
                row.append(official)
            else:
                image = card['image']
                if image not in image_ids:
                    image_ids[image] = len(images)
                    images.append(image)
                sprite = card['sprite']
                row.extend([image_ids[image], sprite['col'], sprite['row']])
            rows.append(row)
        metadata = {key: entry.get(key, shard.get(key)) for key in ('code', 'name', 'displayCode', 'image')}
        if code == 'EN-DLR':
            metadata['aliases'] = ['델타 레인']
        sets.append({**metadata, 'cards': rows})

    payload = dict(schemaVersion=1, images=images, sets=sets)
    target = root/'data/english-search.json'
    target.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"English search: {len(sets)} sets / {sum(len(s['cards']) for s in sets)} cards / {target.stat().st_size} bytes")


if __name__ == '__main__':
    build()
