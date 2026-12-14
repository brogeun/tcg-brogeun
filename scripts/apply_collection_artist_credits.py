"""Apply reviewed credits to the deploy copy of the immutable cp1 card registry."""
import collections
import hashlib
import json
import re
from types import SimpleNamespace
from pathlib import Path

from build_collection_catalog import dump, finish_allowlists, key, load, packed, unpack

EVIDENCE = 'artist-credits-20261213.json'


def add_once(items, value):
    if value not in items:
        items.append(value)


def quote_links(cards, reviewed, official, products):
    # Only one artist printing may claim a product, including across provider aliases.
    occupied = {str(c['marketId']) for c in cards.values() if c.get('marketId')}
    available = {str(p['id']): p for p in products if p.get('kind') == 'card'}
    links = {}
    eligible = [card for card in cards.values() if card['language'] == 'ja' and card['artistIds']
                and not any(card.get(f) for f in ('marketId', 'marketVerified', 'retired', 'canonicalId'))]
    pokemon = {c['id'] for c in eligible if c['game'] == 'pokemon'}
    for identity, entry in reviewed.items():
        pid = entry['productId']
        product = available.get(pid, {})
        if (identity not in pokemon or not re.fullmatch(r'[1-9][0-9]*', pid) or pid in occupied
                or entry['language'] != 'ja' or product.get('brand') != 'pokemon'
                or product.get('productNumber') != entry['code']
                or entry['sourceUrl'] != 'https://snkrdunk.com/apparels/' + pid):
            raise ValueError('Recheck Japanese Pokémon product: ' + identity)
        links[identity] = pid
        occupied.add(pid)

    # Do not strip variant suffixes or redirect English printings with the same printed number.
    matched = [o for o in official if o.get('matchStatus') == 'matched' and o.get('language') == 'ja'
               and o.get('brand') == 'onepiece' and o.get('kind') == 'card']
    official_counts = collections.Counter(o['officialId'] for o in matched)
    product_counts = collections.Counter(str(o['marketProductId']) for o in matched)
    by_id = {o['officialId']: o for o in matched}
    pending = collections.defaultdict(list)
    for card in eligible:
        if card['game'] != 'onepiece':
            continue
        source = card['sourceKey'].removeprefix('limitless:ja:')
        row = by_id.get(source)
        if (not row or official_counts[source] != 1 or row['setCode'] != card['setCode']
                or row['id'] != 'JP:ONEPIECE:' + source or row['fullId'] != source):
            continue
        pid = str(row['marketProductId'])
        if (pid not in occupied and re.fullmatch(r'[1-9][0-9]*', pid) and product_counts[pid] == 1
                and str(row['productId']) == pid and available.get(pid, {}).get('brand') == 'onepiece'):
            pending[pid].append(card['id'])
    links.update({ids[0]: pid for pid, ids in pending.items() if len(ids) == 1})
    return links


def apply(data, verify_only=False, *, market_root=None):
    out = Path(data)
    market = Path(market_root) if market_root else out.parent
    source = out / 'sources' / EVIDENCE
    review = load(source)
    if review['schemaVersion'] != 1:
        raise ValueError('Unknown illustrator supplement')
    catalog = load(out / 'catalog.json')
    coverage = catalog['coverage']
    fingerprint = hashlib.sha256(source.read_bytes()).hexdigest()
    done = coverage.get('artistReviewSha256') == fingerprint
    if verify_only and not done:
        raise ValueError('Artist review did not reach the catalogue')
    shards, cards, lookup = {}, {}, {}
    for label in catalog['shards']:
        payload = load(out / 'cards' / (label + '.json'))
        if payload['version'] != catalog['version']:
            raise ValueError('Mixed collection versions: ' + label)
        rows = shards[label] = unpack(payload)
        for card in rows:
            cards[card['id']] = card
            lookup[card['game'], card['sourceKey']] = card
    artists = {a['id']: a for a in catalog['artists']}
    characters = {c['id']: c for c in catalog['characters']}
    if len(cards) != coverage['registryCards']:
        raise ValueError('Collection registry size changed')
    curated = list(review['profiles'])

    def pricing():
        links = quote_links(cards, load(out / 'sources/collection-quote-links.json'),
                            load(market / 'onepiece-official-search.json')['cards'],
                            load(market / 'cards-meta.json')['cards'])
        # Price changes and refresh timestamps must not invalidate private write revisions.
        digest = hashlib.sha256(json.dumps([links, curated, 'single-printing-cover-v1'], sort_keys=True).encode()).hexdigest()
        return links, digest

    links, digest = pricing() if done else (None, None)
    if done and coverage.get('quoteLinksSha256') == digest:
        actual = {i: c['quoteProductId'] for i, c in cards.items() if 'quoteProductId' in c}
        if links != actual or catalog.get('curatedArtists') != curated:
            raise ValueError('Stale collection price links')
        for entry in review['cards']:
            aid = entry['artistId']
            c = cards[key(artists[aid]['game'], entry.get('language', 'ja'), entry['sourceKey'])]
            if (aid not in c['artistIds'] or c['id'] not in artists[aid]['cardIds']
                    or c['image'] != entry['image'] or c['name'] != entry['name']
                    or (entry.get('characterId') and c['id'] not in characters[entry['characterId']]['cardIds'])):
                raise ValueError('Missing reviewed printing: ' + entry['sourceKey'])
        for aid, profile in review['profiles'].items():
            a = artists[aid]
            if not a['ko'] or not a['coverImage'] or cards[a['coverCardId']]['sourceKey'] != profile['coverKey']:
                raise ValueError('Missing artist translation or artwork: ' + aid)
        return {'version': catalog['version'], 'reviewed': len(review['cards']), 'profiles': len(review['profiles'])}

    if verify_only:
        raise ValueError('Price links did not reach the catalogue')

    # Retain all card IDs, including the English Exeggutor's previous printed byline.
    for old, dest in review['redirects'].items():
        if old not in artists and catalog.get('artistRedirects', {}).get(old) == dest:
            continue
        for identity in artists.pop(old)['cardIds']:
            card = cards[identity]
            card.setdefault('sourceArtistIds', list(card['artistIds']))
            card['artistIds'] = list(dict.fromkeys(dest if v == old else v for v in card['artistIds']))
            add_once(artists[dest]['cardIds'], identity)
        catalog.setdefault('artistRedirects', {})[old] = dest
    catalog['artists'] = list(artists.values())
    # Keep private snapshots readable without attributing an unconfirmed Japanese printing.
    for entry in review.get('withdrawn', []):
        aid = entry['artistId']
        cid = key(artists[aid]['game'], entry['language'], entry['sourceKey'])
        card = cards[cid]
        if not card.get('sourceOnly') or card.get('marketVerified') or card.get('characterDiscoveryVerified'):
            raise ValueError('Withdrawal would affect a verified card')
        if not card.get('retired'):
            if card['artistIds'] != [aid]:
                raise ValueError('Recheck changed provider attribution')
            artists[aid]['cardIds'].remove(cid)
            card.update(retired=True, sourceArtistIds=card['artistIds'], artistIds=[],
                        image=None, imageStatus='source-detail-required', artistCreditStatus='pending-evidence',
                        name='트라팔가 로 (일본판 미확인)')
    seen = set()
    for entry in review['cards']:
        aid = entry['artistId']
        game, source_key = artists[aid]['game'], entry['sourceKey']
        language = entry.get('language', 'ja')
        label = game + '-' + language
        identity = key(game, language, source_key)
        if identity in seen:
            raise ValueError('Duplicate artist printing: ' + source_key)
        seen.add(identity)
        if identity not in cards:
            previous = lookup.get((game, 'limitless:' + language + ':' + source_key))
            if not entry.get('create') or (previous and not previous.get('retired')):
                raise ValueError('Missing or ambiguous printing: ' + source_key)
            card = {'game': game, 'language': language, 'id': identity, 'sourceKey': source_key,
                    'marketVerified': False, 'sourceOnly': True, 'form': 'base', 'artistIds': [],
                    'characterIds': [], 'rarity': '', 'artistCreditStatus': 'source-confirmed'}
            if label not in shards:
                shards[label] = []
                catalog['shards'][label] = '/data/collections/cards/' + label + '.json'
                coverage['baselineByShard'][label] = 0
            shards[label].append(card)
            lookup[game, source_key] = cards[identity] = card
        card = cards[identity]
        if card.get('retired') or (card['artistIds'] and aid not in card['artistIds'] and not entry.get('jointCredit')):
            raise ValueError('Conflicting artist or retired card: ' + source_key)
        if entry.get('create') and not card.get('sourceOnly'):
            raise ValueError('Reconcile new baseline printing first: ' + source_key)
        if not card['artistIds']:
            card['artistCreditStatus'] = 'source-confirmed'
        # Missing fields in the packed codec share one default list per shard.
        card['artistIds'] = list(card['artistIds'])
        card['characterIds'] = list(card['characterIds'])
        add_once(card['artistIds'], aid)
        add_once(artists[aid]['cardIds'], identity)
        for field in ('name', 'nameOriginal', 'setCode', 'number', 'image', 'imageSourceUrl',
                      'cardType', 'rarity', 'sourceUrl'):
            if field in entry:
                card[field] = entry[field]
        card['detailSourceUrl'] = entry.get('detailSourceUrl', entry['sourceUrl'])
        card['imageStatus'] = 'available'
        if entry.get('characterId'):
            cid = entry['characterId']
            if (characters[cid]['game'] != game or (card['characterIds'] and cid not in card['characterIds'])
                    or (game == 'onepiece' and card['cardType'] != 'Character')):
                raise ValueError('Conflicting character: ' + source_key)
            if card.get('sourceOnly'):
                card['characterDiscoveryVerified'] = True
            add_once(card['characterIds'], cid)
            add_once(characters[cid]['cardIds'], identity)
            if game == 'onepiece':
                characters[cid]['ko'] = characters[cid]['ko'] or card['name']
                add_once(characters[cid]['aliases'], card['name'])
    for aid, profile in review['profiles'].items():
        artist = artists[aid]
        cover = lookup[artist['game'], profile['coverKey']]
        if aid not in cover['artistIds'] or not cover['image']:
            raise ValueError('Uncredited artist cover: ' + aid)
        artist['coverCardId'] = artist['representative'] = cover['id']
        artist['ko'] = artist['ko'] or profile['ko']
        for label in [profile['ko'], *profile['aliases']]:
            if label and label != artist['ko']:
                add_once(artist['aliases'], label)
    candidates = collections.Counter(c for t in cards.values() if t.get('sourceOnly')
                                      and not t.get('characterDiscoveryVerified') for c in t['characterIds'])
    for a in [*artists.values(), *characters.values()]:
        rows = [cards[i] for i in a['cardIds']]
        a['cardCount'] = len(rows)
        a['sourceOnlyCardCount'] = sum(bool(c.get('sourceOnly')) for c in rows)
        a['metadataVerifiedCardCount'] = sum(c['artistCreditStatus'] == 'metadata-verified-printing' for c in rows)
        a['pendingImageCount'] = sum(not c.get('image') for c in rows)
        a['shardKeys'] = sorted({c['game'] + '-' + c['language'] for c in rows})
        if a['id'] in characters:
            a['sourceCandidateCount'] = candidates[a['id']]
        elif rows:
            a['verification'] = 'source-confirmed'
        # A credited artist with just one illustrated printing has an unambiguous
        # cover. Keep existing curated covers and all saved printing IDs intact.
        single = (a['id'] in artists and not a.get('coverCardId') and len(rows) == 1
                  and bool(rows[0].get('image')) and a['id'] in rows[0]['artistIds'])
        if single:
            a['coverCardId'] = a['representative'] = rows[0]['id']
        if single or a.get('coverCardId') in seen or a['id'] in review['profiles']:
            cover = cards[a['coverCardId']]
            a.update(coverImage=cover['image'], coverName=cover['name'], coverLanguage=cover['language'],
                     coverCard={f: cover[f] for f in ('id', 'name', 'image', 'language', 'game')})
            if cover.get('sprite'):
                a['coverCard']['sprite'] = cover['sprite']
                a['coverSprite'] = cover['sprite']
            else:
                a.pop('coverSprite', None)

    if links is None:
        links, digest = pricing()
    for identity, card in cards.items():
        card.pop('quoteProductId', None)
        if identity in links:
            card['quoteProductId'] = links[identity]
    catalog['curatedArtists'] = curated
    coverage.update(quoteLinksSha256=digest, quoteProductLinks=len(links),
                    retiredCardsRetained=sum(bool(c.get('retired')) for c in cards.values()),
                    artistReviewSha256=fingerprint, registryCards=len(cards), artistLabels=len(artists),
                    artistsWithSourceCards=sum(bool(a['cardIds']) for a in artists.values()),
                    sourceEvidenceCards=sum(bool(c.get('sourceOnly')) for c in cards.values()),
                    sourceImagesPending=sum(bool(c.get('sourceOnly')) and not c.get('image') for c in cards.values()),
                    officialCharacterSupplements=sum(bool(c.get('characterDiscoveryVerified')) for c in cards.values()),
                    pokemonCardsCharacterMatched=sum(bool(c['characterIds']) for c in cards.values() if c['game']=='pokemon'),
                    localArtistCreditsPendingByShard={k: sum(not c.get('sourceOnly') and not c['artistIds'] for c in rows)
                                                      for k, rows in shards.items()})
    coverage['limitations'] = [s.replace('three official exact printings', 'reviewed exact printings')
                               for s in coverage['limitations']]
    current = catalog['version']
    stamp = hashlib.sha256((current + ':' + fingerprint + ':' + digest).encode()).hexdigest()[:16]
    version = catalog['version'] = 'cp1-art-' + stamp
    for label, rows in shards.items():
        target = out / 'cards' / (label + '.json')
        game, language = label.split('-', 1)
        payload = packed(rows, game, language, version)
        if unpack(payload) != rows:
            raise ValueError('Lossy collection shard: ' + label)
        dump(target, payload)
    for name in ['identity-joins.json', 'onepiece-printing-metadata.json', 'official-shinji-audit.json']:
        path = out / 'sources' / name
        doc = load(path)
        doc['version'] = version
        dump(path, doc)
    dump(out / 'catalog.json', catalog)
    finish_allowlists(SimpleNamespace(output=out), resumed=False)
    return {'version': version, 'reviewed': len(seen), 'registryCards': len(cards)}
