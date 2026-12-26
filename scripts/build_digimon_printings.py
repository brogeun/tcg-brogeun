"""Public, price-free index of Bandai JP artwork and distribution identities."""
from collections import Counter, defaultdict
import gzip
import hashlib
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


# These Japanese captions refer to the same release. Keep the mapping directional:
# check the complete set of printed numbers as well as both exact titles. Generic
# titles such as レジェンドパック alone are not enough to identify a printing.
RELEASES = {
    'エクストラブースターVERSUSMONSTERS【EX-09】BOX購入特典': 'EX09レジェンドパック',
    'エクストラブースターCHAINOFLIBERATION【EX-08】レジェンドパック': 'レジェンドパック',
    'エクストラブースターデジモンリベレイター【EX-07】レジェンドパック2024': 'レジェンドパック2024',
    'ブースターパックダブルダイヤモンド【BT-06】デジカ1周年パラレル投票パック': '【BT-06】ボックス購入特典パック',
    'スタートデッキ購入キャンペーンパック': 'スタートデッキ購入キャンペーン',
    'プロモーションパック2023VER.1': 'スペシャルプロモーションパック2023VER.1',
    "TAMER'SSELECTIONBOXエボリューションカップ2022(ラストティラノモン)": "TAMER'SSELECTIONBOXエボリューションカップ2022VER.02",
    'ロイヤルナイツバインダーセット【PB-13】': 'ロイヤルナイツバインダーセット',
    'プレミアムバインダーセット': 'プレミアムバインダーセット2023',
    'プレミアムヒロインズセット【PB-18】': 'プレミアムヒロインズセット',
    'オメガモンバインダーセット【PB-19】': 'オメガモンバインダーセット',
    'テイマーズグッズセットEX2【PB-14】': 'テイマーグッズセットEX2',
    'デジモンアドベンチャー02THEBEGINNINGセット【PB-17】': '02THEBEGINNINGセット',
    'デジモンストーリータイムストレンジャー限定版&超特装版同梱カード': '限定版&超特装版同梱',
    'デジモンサヴァイブ発売記念プロモーションパック': 'デジモンサヴァイブプロモーションパック',
    'DUALREVOLUTION【BT-25】発売記念大会参加賞': '発売記念大会参加賞',
    'DUALREVOLUTION【BT-25】発売記念大会優勝・ランダム賞': '発売記念大会優勝・ランダム賞',
    'テイマーバトルパック20優勝': '2024年1・2月優勝・ランダム賞',
    '魔弾杯参加賞': '魔弾杯参加記念品',
    '魔弾杯ONLINE参加賞': '魔弾杯ONLINE交流会参加賞',
    '魔弾杯優勝・ランダム賞': '魔弾杯優勝記念品・ランダム賞',
}
# Early winner cards are sold by tournament month. Require the same printed
# number in the entire prize pool and keep participation cards separate.
for pack, month in enumerate((
        '2020年8月・9月', '2020年10月', '2020年12月', '2021年3月', '2021年4月',
        '2021年6月', '2021年8月', '2021年10月', '2021年12月', '2022年2月',
        '2022年4月', '2022年6月', '2022年8月', '2022年10月', '2022年12月',
        '2023年2月', '2023年4月', '2023年6月'), 1):
    RELEASES[f'テイマーバトルパック{pack}優勝'] = month + '開催テイマーバトル優勝記念カード'


def caption(text):
    text = normal(text).replace('’', "'").replace('‘', "'")
    return re.sub(r'^(テイマーバトルパック\d+)(?:WINNER|優勝カード)$', r'\1優勝', text)


def shop_event(suffix):
    # One BT-06 product has an extra closing bracket after the pack title.
    suffix = suffix.replace('【BT-06】ボックス購入特典パック))', '【BT-06】ボックス購入特典パック)')
    event = suffix.removeprefix('(').removesuffix(')').removeprefix('ホロ/').removeprefix('パラレル/')
    if re.fullmatch(r'ホロなし/パラレル/テイマーバトルパック\d+', event):
        event = event.split('/')[-1]
    if event == 'ホロあり/パラレル/2021年6月開催テイマーバトル優勝記念カード':
        event = event.split('/')[-1]
    return caption(event)


def release_pairs(rows, shops):
    official_numbers, shop_numbers = defaultdict(Counter), defaultdict(Counter)
    for row in rows:
        official_numbers[caption(row[5])][row[1].split('_')[0]] += 1
    for s in shops:
        if s['sourceSetCode'].startswith('promo-'):
            event = shop_event(normal(s['name']).partition('(')[2])
            shop_numbers[event][s['cardNumber']] += 1
    return {a: b for a, b in RELEASES.items()
            if official_numbers[a] and official_numbers[a] == shop_numbers[b]}


def candidate(row, shop, unique_reprint=False, releases=None, base_promo=False):
    pid, art, name, rarity, group, release = row
    number = art.split('_')[0]
    title = normal(shop['name']).replace('べ', 'ベ')
    name = normal(name).replace('べ', 'ベ')
    if re.fullmatch(r'(BT|ST)\d+-TOKEN\d*', art):
        return (shop.get('cardNumber') == '-' and shop['rarity'] == '-' and not rarity
                and code(art.split('-')[0]) == code(group) == code(shop['sourceSetCode']) == code(shop['setCode'])
                and title.split('(')[0] == name and (title == name or title.startswith(name + '(トークン')))
    if shop.get('cardNumber', number) != number or not rarity or rarity == '-' or not title.startswith(name):
        return False
    suffix = title[len(name):]
    if suffix.startswith('|'):
        suffix = suffix[suffix.find('('):] if '(' in suffix else ''
    if suffix and not suffix.startswith('('):
        return False
    alternate = '_P' in art
    if shop['rarity'].removeprefix('P-') != rarity:
        return False
    if alternate != (shop['rarity'].startswith('P-') or 'パラレル' in suffix) and not unique_reprint:
        return False
    if pid == '503901' and art == 'P-065' and '【ST-11】' in release:
        group = 'ST11'
    if group and code(group) == code(shop['sourceSetCode']) == code(shop['setCode']):
        return True
    if not shop['sourceSetCode'].startswith('promo-') or shop['setCode'] != shop['sourceSetCode'].upper():
        return False
    event = shop_event(suffix)
    if releases and releases.get(caption(release)) == event:
        return True
    if group:
        return False
    # Events, Premium Bandai and other promo releases share the printed number.
    # Require the release identifier on BOTH sides, or an exact event caption.
    a = re.findall(r'(?<![A-Z0-9])PB-?([0-9]+)(?![0-9])',normal(release))
    b = re.findall(r'(?<![A-Z0-9])PB-?([0-9]+)(?![0-9])',suffix)
    if a or b:
        return len(a)==1 and a==b
    if base_promo and title == name and re.fullmatch(r'promo-\d+', shop['sourceSetCode']):
        return True
    return len(event)>=5 and caption(release).replace('VER.', 'VER')==event.replace('VER.', 'VER')


def shop_key(shop):
    return shop['sourceSetCode'], str(shop['sourceProductId'])


def identity(row, shop):
    # Prices, timestamps and stock can change without changing the artwork.
    fields = [*row[:6], *shop_key(shop), shop['cardNumber'], shop['name'], shop['rarity'], shop['setCode']]
    return hashlib.sha256(json.dumps(fields, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def join_printings(rows, shops, reviewed):
    """Attach at most one Yuyutei identity to each official release/artwork.

    Reviewed links keep the two IDs on each side, their joint metadata digest,
    and SHA-256 of the official card PNG and store front JPG used to tell apart
    parallel artwork. Neither the images nor the price are bundled here.
    """
    releases = release_pairs(rows, shops)
    proofs, reserved = {}, set()
    for pid, art, group, product, signature, official_hash, shop_hash in reviewed:
        if (pid, art) in proofs or (group, product) in reserved:
            raise ValueError('duplicate reviewed Digimon binding')
        if not all(re.fullmatch('[a-f0-9]{64}', h) for h in (signature, official_hash, shop_hash)):
            raise ValueError('missing Digimon identity or image evidence')
        proofs[pid, art] = (group, product), signature
        reserved.add((group, product))
    if len({shop_key(s) for s in shops}) != len(shops):
        raise ValueError('duplicate Digimon product')
    by_number = defaultdict(list)
    for s in shops:
        by_number[s['cardNumber']].append(s)
    # A one-to-one join in both directions. Never break ties using price or order.
    per_product=Counter((r[0],r[1].split('_')[0]) for r in rows)
    per_art = Counter(r[1] for r in rows)
    plain_promos = Counter(s['cardNumber'] for s in shops if s['sourceSetCode'].startswith('promo-')
                           and not s['rarity'].startswith('P-') and 'パラレル' not in s['name'])

    def matches(row, shop):
        pid, art, _, _, group, _ = row
        number = art.split('_')[0]
        # Reprint-only sets often tag their sole artwork _P even if the shop
        # calls it regular. Both inventories must list only one such printing.
        unique = (group in {'AD01','RB01','ST9','ST10','ST11','ST25','ST26'} and '_P' in art
                  and code(number.split('-')[0])!=code(group)
                  and per_product[pid,number]==1
                  and sum(code(s['sourceSetCode'])==code(group) for s in by_number[number])==1)
        base = (pid == '503901' and re.fullmatch(r'P-\d{3}', art)
                and per_art[art] == plain_promos[number] == 1)
        return candidate(row, shop, unique, releases, base)

    choices = []
    for row in rows:
        number = row[1].split('_')[0]
        pool = by_number['-' if 'TOKEN' in number else number]
        choices.append([s for s in pool if matches(row, s)])
    counts = Counter(shop_key(s) for options in choices for s in options)
    products = {shop_key(s): s for s in shops}
    for row, options in zip(rows, choices):
        proof = proofs.get(tuple(row[:2]))
        if proof:
            # A missing/renamed listing never authorizes another member of the pair.
            key, signature = proof
            s = products.get(key)
            if not s or s['cardNumber'] != row[1].split('_')[0] or identity(row, s) != signature:
                continue
        elif len(options) == 1 and counts[shop_key(options[0])] == 1 and shop_key(options[0]) not in reserved:
            s = options[0]
        else:
            continue
        row.append((*shop_key(s), s['rarity'], s['name'], s['setCode']))
    return rows


def build(data):
    market = read(data/'yuyutei-market/digimon.json')
    if (market['game'],market['sourceGame'],market['language'],market['currency'],market['priceKind']) != ('digimon','digi','ja','JPY','asking'):
        raise ValueError('wrong market')
    shops = [dict(zip(market['columns'], values)) for values in market['rows']]
    reviewed = read(Path(__file__).with_name('digimon_reviewed_links.json'))
    rows = join_printings(list(official(data)), shops, reviewed)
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
