"""Public, price-free index of Bandai JP artwork and distribution identities."""
from collections import Counter, defaultdict
import gzip
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(p):
    return json.loads(p.read_text(encoding="utf-8"))


def normal(s):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', s or '')).upper()


def code(s):
    return re.sub(r'^([A-Z]+)0+(\d+)$', r'\1\2', normal(s).replace('-', ''))


def official(data):
    src = data / "official-card-contents"
    with gzip.open(src / "digimon.json.gz", "rt", encoding="utf-8") as f:
        products = json.load(f)["products"]
    products += read(src / "product-updates/digimon.json")
    by_id = {str(p["id"]): p for p in products}
    if len(products) != len(by_id):
        raise ValueError("duplicate Bandai category")
    # Supplemental rows are transcribed from the linked Japanese cardlists.
    # A future manufacturer snapshot takes precedence over identical art.
    for pid, additions in read(Path(__file__).with_name("digimon_additions.json")).items():
        if pid not in by_id:
            # An LM release can contain reprints with BT, EX, ST or promo numbers.
            release = additions[0][4]
            group = re.search(r'【(ST|LM)-(\d+)】', release)
            if not group:
                raise ValueError(('Missing supplemental release code', pid, release))
            by_id[pid] = dict(id=pid, name=release, code=''.join(group.groups()), cards=[])
        p = by_id[pid]
        seen = {c['id'] for c in p['cards']}
        for number, name, rarity, parallel, release, art in additions:
            if art not in seen:
                p['cards'].append(dict(id=art, name=name, number=number, rarity=rarity, acquisition=release))
                seen.add(art)
    seen = set()
    for pid, p in by_id.items():
        for c in p['cards']:
            art, number = c['id'], c['number']
            if (pid,art) in seen or not re.fullmatch(r'(?:[A-Z0-9]+-[0-9A-Z]+|TOKEN)(?:_P\d+)?',art) or art.split('_')[0]!=number:
                raise ValueError((pid,art,number))
            seen.add((pid,art))
            name = c['name']
            # Bandai corrected the event printing after the archived snapshot.
            if (pid, art, name) == ('503904', 'BT21-078_P1', 'ワーガガルルモン'):
                name = 'ワーガルルモン'
            yield [pid, art, name, c.get('rarity') or '', p.get('code') or '',
                   c.get('acquisition') or p['name']]


def candidate(row, shop, unique_reprint=False):
    pid, art, name, rarity, group, release = row
    title = normal(shop['name'])
    if not rarity or rarity == '-' or not title.startswith(normal(name)):
        return False
    suffix = title[len(normal(name)):]
    if suffix.startswith('|'):
        suffix = suffix[suffix.find('('):] if '(' in suffix else ''
    if suffix and not suffix.startswith('('):
        return False
    alternate = '_P' in art
    if shop['rarity'].removeprefix('P-') != rarity:
        return False
    if alternate != (shop['rarity'].startswith('P-') or 'パラレル' in suffix) and not unique_reprint:
        return False
    if group:
        return code(group)==code(shop['sourceSetCode']) and code(group)==code(shop['setCode'])
    if not shop['sourceSetCode'].startswith('promo-'):
        return False
    # Events, Premium Bandai and other promo releases share the printed number.
    # Require the release identifier on BOTH sides, or an exact event caption.
    a = re.findall(r'(?<![A-Z0-9])PB-?([0-9]+)(?![0-9])',normal(release))
    b = re.findall(r'(?<![A-Z0-9])PB-?([0-9]+)(?![0-9])',suffix)
    if a or b:
        return len(a)==1 and a==b
    event=suffix.removeprefix('(').removesuffix(')').removeprefix('ホロ/').removeprefix('パラレル/')
    return len(event)>=5 and normal(release).replace('VER.', 'VER')==event.replace('VER.', 'VER')


def build(data):
    rows = list(official(data))
    market = read(data/'yuyutei-market/digimon.json')
    if (market['game'],market['sourceGame'],market['language'],market['currency'],market['priceKind']) != ('digimon','digi','ja','JPY','asking'):
        raise ValueError('wrong market')
    by_number = defaultdict(list)
    for values in market['rows']:
        s=dict(zip(market['columns'],values))
        by_number[s['cardNumber']].append(s)
    # A one-to-one join in both directions. Never break ties using price or order.
    per_product=Counter((r[0],r[1].split('_')[0]) for r in rows)

    def matches(row, shop):
        pid, art, _, _, group, _ = row
        number = art.split('_')[0]
        # Reprint-only sets often tag their sole artwork _P even if the shop
        # calls it regular. Both inventories must list only one such printing.
        unique = (group in {'AD01','RB01'} and '_P' in art
                  and code(number.split('-')[0])!=code(group)
                  and per_product[pid,number]==1
                  and sum(code(s['sourceSetCode'])==code(group) for s in by_number[number])==1)
        return candidate(row, shop, unique)

    choices = [[(s['sourceSetCode'],str(s['sourceProductId']),s['rarity'],s['name'],s['setCode'])
                for s in by_number[row[1].split('_')[0]] if matches(row,s)] for row in rows]
    counts=Counter(link[:2] for group in choices for link in group)
    for row,links in zip(rows,choices):
        if len(links)==1 and counts[links[0][:2]]==1:
            row.append(links[0])
    out={'schema':1,'game':'digimon','language':'ja','rows':rows}
    raw=json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n'
    path=data/'digimon-printings.json'
    if path.is_symlink():
        raise ValueError('unsafe output')
    path.write_text(raw,encoding='utf-8')
    print('Digimon JP',len(set(r[0] for r in rows)), 'categories,',len(rows),'rows,',
          len(set(r[1] for r in rows)),'artwork IDs,',sum(len(r)==7 for r in rows),'shop links')
    return out


if __name__=='__main__':
    build(ROOT/'data')
