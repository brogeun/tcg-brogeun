import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
ROSTERS = (
    ('union_arena', '570159', 'BOX:943564', 178, 113),
    ('digimon', '503042', 'BOX:959822', 136, 105),
    ('dragon_ball_fusion_world', '584012', 'BOX:943715', 162, 123),
)


class DecemberBoxPrintings(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        manifest = json.loads((DATA / 'tcg-card-info.json').read_bytes())
        cls.games = {game['id']: game for game in manifest['games']}

    def test_published_box_rows_match_exact_manufacturer_artworks(self):
        for game, pid, box_id, printings, numbers in ROSTERS:
            with self.subTest(game=game):
                archive = DATA / 'official-card-contents/product-updates' / (game + '.json')
                native = next(p for p in json.loads(archive.read_bytes()) if p['id'] == pid)
                catalog = self.games[game]
                box = next(box for box in catalog['boxes'] if box['id'] == box_id)
                self.assertTrue(box['officialMembershipComplete'])
                self.assertEqual([pid], box['officialProductIds'])
                self.assertEqual(printings, box['officialCardCount'])
                entry = next(row for row in catalog['sets'] if row['id'] in box['setIds'])
                rows = json.loads((ROOT / entry['file'].lstrip('/')).read_bytes())['cards']
                official = {(c['id'], c['number'], c['image']) for c in native['cards']}
                self.assertEqual(official, {(r['officialCardId'], r['fullCardNumber'], r['image']) for r in rows})
                self.assertEqual(numbers, len({r['fullCardNumber'] for r in rows}))
                self.assertTrue(all(r['rarityStatus'] in ('verified', 'not_applicable') for r in rows))
                bound = [r['snkrdunkId'] for r in rows if r.get('marketBinding')]
                self.assertEqual(len(bound), len(set(bound)))
                self.assertFalse(set(bound) & set(box['marketCardIds']))

    def test_kaiba_uses_two_distinct_print_photos_for_non_japanese_cards(self):
        expected = {'YAS3-JP004': ('zh-Hant', '931729'), 'YAS3-JP005': ('en', '931730')}
        catalog = self.games['yugioh']
        box = next(item for item in catalog['boxes'] if item['id'] == 'BOX:912876')
        for sid in [*box['setIds'], *box['marketSetIds']]:
            e = next(e for e in catalog['sets'] if e['id'] == sid)
            cards = json.loads((ROOT / e['file'].lstrip('/')).read_bytes())['cards']
            found = {c['fullCardNumber']:c for c in cards if c['fullCardNumber'] in expected}
            self.assertEqual(set(expected), set(found))
            self.assertEqual(2, len({c['image'] for c in found.values()}))
            for number,(language,pid) in expected.items():
                card = found[number]
                self.assertEqual(language, card['printedLanguage'])
                self.assertEqual(pid, card['snkrdunkId'])
                self.assertEqual('https://snkrdunk.com/apparels/' + pid, card['printingPhotoSource'])
                self.assertTrue(card['image'].startswith('https://cdn.snkrdunk.com/'))
