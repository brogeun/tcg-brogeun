import importlib.util
import json
import pathlib
import unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('collection_builder', ROOT / 'scripts/build_collection_catalog.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
def read(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8-sig'))
evidence = read('data/collections/sources/evidence.json')
taxonomy = read('data/collections/sources/taxonomy.json')
names = read('data/japanese-card-names-ko.json')
_, aliases, mega, forms, _ = builder.prepare_taxonomy(evidence, taxonomy, names)
classify = builder.pokemon_classifier(aliases, mega, forms, names['owners'])
class CharacterClassifierTests(unittest.TestCase):
    def test_real_vendor_annotations_do_not_drop_beedrill_or_scizor(self):
        cases = [
            ('Beedrill R[SV2a 015/165](Enhanced Expansion Pack "Pokemon Card 151")', 15, 'base'),
            ('Beedrill V RR[s10P 001/067](Expansion Pack "Space Juggler")', 15, 'base'),
            ('Beedrill V SR[s10P 068/067](Expansion Pack "Space Juggler")', 15, 'base'),
            ('Beedrill U :1ED [CP6 007/087](Concept Pack "Pokemon Card Game Expansion Pack 20th Anniversary")', 15, 'base'),
            ('M Beedrill EX [CP4 002/131](Premium Champion Pack "EX x M x BREAK")', 15, 'mega'),
            ("Janine's Beedrill :1ED [VS 061/141](Half Deck example)", 15, 'base'),
            ('Scizor EX SR[XY9 085/080](Expansion Pack example)', 212, 'base'),
            ('M Scizor EX RR :1ED[XY9 058/080](Expansion Pack example)', 212, 'mega'),
        ]
        for title, species, form in cases:
            with self.subTest(title=title):
                self.assertEqual(classify(title), (['pokemon:species:' + str(species)], form))
    def test_trainer_and_prose_titles_do_not_become_species(self):
        for title in ['Beedrill Spirit Link', 'Beedrill Spirit Link [CP4 113/131](Premium Champion Pack)', 'Pikachu Records', 'Scizor Spirit Link', 'Beedrill mystery product']:
            with self.subTest(title=title):
                self.assertEqual(classify(title)[0], [])
    def test_similar_names_and_tag_teams_remain_exact(self):
        self.assertEqual(classify('Mewtwo')[0], ['pokemon:species:150'])
        self.assertEqual(classify('Mewtwo & Mew-GX')[0], ['pokemon:species:150', 'pokemon:species:151'])
        self.assertEqual(classify('Mew')[0], ['pokemon:species:151'])
    def test_japanese_mega_name_uses_the_verified_taxonomy(self):
        self.assertEqual(classify('メガスピアーex'), (['pokemon:species:15'], 'mega'))
    def test_artist_review_and_saved_printing_keys(self):
        import hashlib
        import shutil
        import tempfile
        from apply_collection_artist_credits import apply
        source = ROOT / 'data/collections'
        with tempfile.TemporaryDirectory() as tmp:
            target = pathlib.Path(tmp) / 'collections'
            shutil.copytree(source, target)
            review = builder.load(target / 'sources/artist-credits-20261213.json')
            for entry in review['cards']:
                if 'sha256' in entry:
                    self.assertEqual(hashlib.sha256((ROOT / entry['image'][1:]).read_bytes()).hexdigest(), entry['sha256'])
            before = builder.load(target / 'catalog.json')
            applied = apply(target, market_root=ROOT / 'data')
            stats = apply(target, verify_only=True, market_root=ROOT / 'data')
            self.assertEqual(applied['version'], stats['version'])
            after = builder.load(target / 'catalog.json')
            artists = {a['id']: a for a in after['artists']}
            self.assertEqual(stats['profiles'], 60)
            self.assertEqual(after['featuredArtists'], before['featuredArtists'])
            self.assertEqual(after['artistRedirects']['pokemon:Dr.Ooyama'], 'pokemon:OOYAMA')
            self.assertNotIn('pokemon:Dr.Ooyama', artists)
            self.assertIn('오야마', artists['pokemon:OOYAMA']['aliases'])
            self.assertEqual(artists['pokemon:YU NAGABA']['cardCount'], 10)
            self.assertEqual(artists['pokemon:OOYAMA']['pendingImageCount'], 0)
            tabata = artists['onepiece:Yuki Tabata']
            self.assertEqual(tabata['cardIds'], [tabata['coverCardId']])
            self.assertEqual(tabata['coverImage'], '/images/onepiece-official/ST01-012_p7.webp')
            reviewed = builder.load(target / 'sources/collection-quote-links.json')
            linked = {c['id']: c['quoteProductId'] for file in (target / 'cards').glob('*.json')
                      for c in builder.unpack(builder.load(file)) if 'quoteProductId' in c}
            self.assertEqual(len(linked), len(set(linked.values())))
            self.assertEqual(len(linked), after['coverage']['quoteProductLinks'])
            self.assertEqual({linked[k] for k in artists['pokemon:YU NAGABA']['cardIds']},
                             {'106796'} | {str(n) for n in range(122054, 122063)})
            self.assertEqual(len(after['curatedArtists']), 60)
            self.assertEqual(len(set(after['curatedArtists'])), 60)
            ooyama = artists['pokemon:OOYAMA']
            self.assertEqual(ooyama['coverName'], '오오야마의 피카츄')
            self.assertEqual(ooyama['representative'], ooyama['coverCardId'])
            self.assertEqual(linked[ooyama['coverCardId']], '92150')
            self.assertEqual(ooyama['coverLanguage'], 'ja')
            for cid, entry in reviewed.items():
                self.assertEqual(linked[cid], entry['productId'])
            for nibble in '0123456789abcdef':
                path = 'keys/' + nibble + '.json'
                registry = builder.load(target / path)
                self.assertEqual(registry['version'], after['version'])
                for cid, new in registry['cards'].items():
                    self.assertEqual(linked.get(cid), new.get('quoteProductId'))
                    if cid in linked:
                        self.assertEqual(new['language'], 'ja')
                        self.assertFalse(new.get('marketId') or new.get('marketVerified'))
                for cid, old in builder.load(source / path)['cards'].items():
                    new = registry['cards'][cid]
                    for field in ('game', 'language', 'sourceKey', 'marketVerified', 'marketId', 'canonicalId'):
                        self.assertEqual(old.get(field), new.get(field))
            for lang, aid, printing in [('ja', 'Bashikou', 'ST10-010_p2'),
                                        ('en', 'Peach Momoko', 'onepiece-official:en:ST10-010_p2')]:
                cid = builder.key('onepiece', lang, printing)
                self.assertIn(cid, artists['onepiece:' + aid]['cardIds'])
            self.assertNotIn(builder.key('onepiece', 'ja', 'limitless:ja:ST10-010_p2'),
                             artists['onepiece:Peach Momoko']['cardIds'])

    def test_market_links_preserve_exact_japanese_variants_and_exclude_duplicate_claims(self):
        from apply_collection_artist_credits import quote_links
        card = dict(id='x', sourceKey='limitless:ja:OP17-001_p2', game='onepiece', language='ja',
                    artistIds=['artist'], setCode='OP17', sourceOnly=True)
        row = dict(id='JP:ONEPIECE:OP17-001_p2', officialId='OP17-001_p2', fullId='OP17-001_p2',
                   setCode='OP17', brand='onepiece', language='ja', kind='card', matchStatus='matched',
                   productId='321', marketProductId='321')
        products = [dict(id='321', kind='card', brand='onepiece')]

        def match(cards, rows):
            return quote_links({c['id']: c for c in cards}, {}, rows, products)

        self.assertEqual(match([card], [row]), {'x': '321'})
        for change in [dict(matchStatus='ambiguous'), dict(language='en'), dict(fullId='OP17-001'),
                       dict(marketProductId='322'), dict(setCode='OP18'), dict(officialId='OP17-001')]:
            self.assertEqual(match([card], [{**row, **change}]), {})
        self.assertEqual(match([card], [row, row]), {})
        for change in [dict(sourceKey='OP17-001'), dict(language='en'), dict(canonicalId='y'), dict(retired=True)]:
            self.assertEqual(match([{**card, **change}], [row]), {})
        self.assertEqual(match([card, dict(card, id='y', sourceKey='OP17-001_p2')], [row]), {})
        self.assertEqual(match([card, dict(card, id='y', marketId='321', marketVerified=True)], [row]), {})

if __name__ == '__main__':
    unittest.main()
