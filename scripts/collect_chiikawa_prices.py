"""Build the Japanese Blau price snapshot. Run from the project root with beautifulsoup4."""
import datetime as dt
import json
import re
import time
import unicodedata
from pathlib import Path
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup

SHOPS = {
    'sq': ('www.square-bushiroad.com', [1117, 1116, 602, 601, 568]),
    'cl': ('www.c-labo-online.jp', [2429]),
    'tc': ('www.torecatchi-blau.com', [36, 101]),
    'nc': ('www.northerncross-cs.com', [1772]),
}
# Reviewed against front slab photos. Never infer a grade or printing from a name.
YAHOO = {
    'z613332870': ('CIKW/01S-008SP', 'psa10'),
    'z613334462': ('CIKW/01B-021SSP', 'psa10'),
    'z653018756': ('CIKW/01B-041SSP', 'psa10'),
    'z620068082': ('CIKW/01S-015SP', 'psa10'),
    'z524062484': ('CIKW/01B-030B', 'psa10'),
    'z476779746': ('CIKW/01B-022SP', 'psa9'),
    'z744133454': ('CIKW/01B-001SSP', 'psa10'),
}
RANK = {'stock': 0, 'cart': 1, 'soldOut': 2}


def normalize(text):
    return re.sub(r'[^ぁ-んァ-ヶ一-鿿a-z0-9]', '', unicodedata.normalize('NFKC', text).lower())


def single(item, shop, cards, links):
    url = item['href']
    product = re.fullmatch(r'https://' + re.escape(SHOPS[shop][0]) + r'/product/(\d+)', url)
    if not product:
        return
    name = unicodedata.normalize('NFKC', item.select_one('.item_name').get_text(' ', strip=True))
    token = re.search(r'CIKW/[0-9A-Z]+-\d+[A-Z]*', name.upper().replace('CIKW_', 'CIKW/'))
    code = token[0] if token else ''
    number = links.get(url) if shop != 'nc' else code
    if number not in cards:
        return
    card = cards[number]
    rarity = card['rarity']
    valid = {number, number + rarity}
    if rarity == 'BR':
        valid.add(number.removesuffix('B') + 'BR')
    bonus = number == 'CIKW/C-001' and '箔押し' in name and shop == 'sq'
    if (code not in valid and not bonus) or normalize(card['nameJa']) not in normalize(name):
        return
    if shop == 'nc':
        if rarity and number + ' ' + rarity not in name:
            return
        if '≪BR≫' in name and rarity != 'BR':
            return
    price = item.select_one('.selling_price .figure')
    if not price:
        return
    raw = price.get_text(strip=True).replace(',', '')
    match = re.fullmatch(r'[¥￥]?([1-9]\d{0,6})円?', raw)
    if not match:
        return
    stock = item.select_one('.stock')
    text = stock.get_text(strip=True) if stock else ''
    if shop == 'tc':
        if item.find_parent(class_='list_item_soldout'):
            state = 'soldOut'
        elif item.parent.select_one('.cartinput:not([disabled])'):
            state = 'cart'
        else:
            return
    elif '在庫なし' in text or (stock and 'soldout' in stock.get('class', [])):
        state = 'soldOut'
    elif re.search(r'在庫数\s*[1-9]', text):
        state = 'stock'
    else:
        return
    return number, dict(yen=int(match[1]), shop=shop, id=product[1], state=state)


def graded(page, product, grade, day):
    data = [json.loads(x.get_text()) for x in page.select('script[type="application/ld+json"]')]
    row, = [x for x in data if isinstance(x, dict) and x.get('@type') == 'Product']
    offer = row['offers']
    if not re.search(grade + r'(?!\d)', row['name'], re.I) or offer['priceCurrency'] != 'JPY':
        raise ValueError(product)
    amount = int(offer['price'])
    purchase = re.search(r'購入日時[：:]\s*(\d{4})年(\d+)月(\d+)日', page.get_text(' ', strip=True))
    if purchase and offer['availability'].endswith('/OutOfStock'):
        date = dt.date(*map(int, purchase.groups())).isoformat()
        state = 'sale'
    elif not purchase and offer['availability'].endswith('/InStock'):
        date, state = day, 'ask'
    else:
        raise ValueError('Unverified listing status ' + product)
    if not 0 < amount < 10_000_000 or date > day:
        raise ValueError(product)
    return dict(yen=amount, shop='yahoo', id=product, state=state, date=date)


def build(catalogue, fetch, day):
    cards = {c['number']: c for s in catalogue['sets'] for c in s['cards']}
    links = {u: c['number'] for c in cards.values() for u in c['sourceUrls']}
    rows = {}
    for shop, (host, categories) in SHOPS.items():
        seen = set()
        for category in categories:
            for page in range(1, 9):
                url = f'https://{host}/product-list/{category}'
                if page > 1:
                    url += f'?page={page}'
                html = fetch(url)
                items = html.select('a.item_data_link')
                if not items:
                    raise ValueError('Missing products ' + url)
                for item in items:
                    result = single(item, shop, cards, links)
                    if result is None:
                        continue
                    number, q = result
                    if number in seen:
                        raise ValueError('Ambiguous product ' + shop + number)
                    seen.add(number)
                    row = rows.setdefault(number, {})
                    old = row.get('single')
                    if not old or (RANK[q['state']], q['yen']) < (RANK[old['state']], old['yen']):
                        row['single'] = q
                if not any(a.get_text(strip=True).startswith('次') and '?page=' in a['href']
                           for a in html.select('a[href]')):
                    break
            else:
                raise ValueError('Unexpected pagination')
        if len(seen) < {'sq': 250, 'cl': 120, 'nc': 75, 'tc': 135}[shop]:
            raise ValueError('Review coverage ' + shop)
    for product, (number, grade) in YAHOO.items():
        if number not in cards:
            raise ValueError(number)
        page = fetch('https://paypayfleamarket.yahoo.co.jp/item/' + product)
        rows.setdefault(number, {})[grade] = graded(page, product, grade, day)
    return dict(schemaVersion=1, currency='JPY', observed=day, cards=rows)


def download(url):
    time.sleep(2)
    with urlopen(Request(url, headers={'User-Agent': 'TCGHUB-Verification/1.0'}), timeout=25) as r:
        if r.geturl() != url or r.headers.get_content_type() != 'text/html':
            raise ValueError(url)
        return BeautifulSoup(r.read(), 'html.parser')


if __name__ == '__main__':
    day = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date().isoformat()
    snapshot = build(json.loads(Path('data/chiikawa-catalog.json').read_bytes()), download, day)
    out = Path('data/chiikawa-prices.json')
    tmp = out.with_suffix('.tmp')
    tmp.write_text(json.dumps(snapshot, separators=(',', ':'), sort_keys=True) + '\n', encoding='utf8')
    tmp.replace(out)

