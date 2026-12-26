import json
import unittest
import sys
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT / 'scripts'))
from build_digimon_printings import candidate, official, join_printings, identity, read


class TestDigimon(unittest.TestCase):
    def test_unlabelled_promos_are_not_interchangeable(self):
        row = ['503901', 'P-035', 'レッド・メモリーブースト！！', 'SR', '', 'スタートデッキ']
        shop = dict(sourceSetCode='promo-100', setCode='PROMO-100', rarity='SR', name='レッド・メモリーブースト!!',
                    sourceProductId='10043', cardNumber='P-035')
        self.assertEqual(len(join_printings([row.copy()], [shop], [])[0]), 7)
        special = dict(shop, name=shop['name']+'｜SPECIAL')
        self.assertEqual(len(join_printings([row.copy()], [special], [])[0]), 6)
        self.assertEqual(len(join_printings([[*row[:5], 'セット【PB-24】']], [shop], [])[0]), 6)
        self.assertEqual(len(join_printings([row.copy()], [dict(shop, setCode='PROMO-200')], [])[0]), 6)
        for other in [dict(shop, sourceProductId='10044'), dict(shop, sourceProductId='10045', name=shop['name']+'(キャンペーン)')]:
            self.assertEqual(len(join_printings([row.copy()], [shop, other], [])[0]), 6)
        rows = [row.copy(), ['503008', *row[1:]]]
        self.assertEqual([len(r) for r in join_printings(rows,[shop],[])], [6,6])

    def test_event_edition_is_specific_to_number_and_prize(self):
        row = ['503905','BT10-008_P2','シャウトモン','U','','テイマーバトルパック19優勝']
        shop = dict(sourceSetCode='promo-bt10', setCode='PROMO-BT10', rarity='U', cardNumber='BT10-008')
        def matches(title):
            return candidate(row,dict(shop,name=f'シャウトモン(パラレル/テイマーバトルパック{title})'))
        self.assertTrue(matches('19 優勝カード'))
        self.assertTrue(matches('19 WINNER'))
        for title in ('19', '19参加賞', '190優勝', '18優勝'):
            self.assertFalse(matches(title))

    def test_reviewed_art_fails_closed_for_changed_or_missing_products(self):
        row = ['503041','EX13-014_P1','ジエスモン','UR','EX13','CHIVALROUS XIII']
        shop = dict(sourceSetCode='ex13',setCode='EX13',rarity='P-UR',cardNumber='EX13-014',
                    sourceProductId='10028',name='ジエスモン(パラレル)')
        other = dict(shop,sourceProductId='10029',name='ジエスモン(パラレル/特別仕様)')
        proof = [*row[:2], 'ex13', '10028', identity(row,shop), 'a'*64, 'b'*64]
        for prices in ([other], [dict(shop,name=other['name'])], [dict(shop,cardNumber='EX13-015')]):
            self.assertEqual(len(join_printings([row.copy()], prices, [proof])[0]),6)
        self.assertEqual(join_printings([row.copy()],[other,dict(shop,price=555)],[proof])[0][6][1], '10028')
        self.assertEqual(len(join_printings([row.copy()],[shop,other],[])[0]),6)
        with self.assertRaises(ValueError):
            join_printings([row.copy()], [shop], [proof,proof])

    def test_legacy_tamer_prize_cannot_be_swapped_with_participation(self):
        rows = [['503905',f'BT2-038_P{i}','ライズグレイモン','R','','テイマーバトルパック3'+suffix]
                for i, suffix in [(1,''),(2,'優勝')]]
        def listing(product, label):
            return dict(sourceSetCode='promo-bt10', setCode='PROMO-BT10', rarity='R', cardNumber='BT2-038',
                        sourceProductId=product, name='ライズグレイモン('+label+')')
        base = listing('1','ホロなし/パラレル/テイマーバトルパック3')
        prize = listing('2','ホロ/パラレル/2020年12月開催テイマーバトル優勝記念カード')
        other = listing('3','ホロ/パラレル/2020年10月開催テイマーバトル優勝記念カード')
        self.assertEqual([r[6][1] for r in join_printings(rows, [prize,other,base], [])], ['1','2'])

    def test_release_alias_requires_the_complete_inventory(self):
        row = ['503902','P-123_P2','ウッコモン','P','','プレミアムバインダーセット']
        shop = dict(sourceSetCode='promo-200', setCode='PROMO-200', rarity='P', sourceProductId='1',
                    cardNumber='P-123', name='ウッコモン(パラレル/プレミアムバインダーセット2023)')
        self.assertEqual(len(join_printings([row.copy()], [shop], [])[0]),7)
        extra = dict(shop, cardNumber='P-124', sourceProductId='2')
        self.assertEqual(len(join_printings([row.copy()], [shop,extra], [])[0]),6)

    def test_actual_links_are_unique_and_reprints_keep_their_source(self):
        market = read(ROOT/'data/yuyutei-market/digimon.json')
        shops = [dict(zip(market['columns'], s)) for s in market['rows']]
        proofs = read(ROOT/'scripts/digimon_reviewed_links.json')
        rows = join_printings(list(official(ROOT/'data')), shops, proofs)
        links = {tuple(r[:2]): r[6][:2] for r in rows if len(r)==7}
        self.assertEqual(len(links), len(set(links.values())))
        self.assertEqual(links['503125','LM-027_P5'], ('st25','10017'))
        self.assertEqual(links['503901','P-035'], ('promo-100','10043'))
        self.assertEqual(links['503041','EX13-014_P1'], ('ex13','10028'))
        self.assertEqual(links['503041','EX13-014_P2'], ('ex13','10029'))
        self.assertNotIn(('503905','TOKEN'),links)
        self.assertNotIn(('503901','P-049'),links)
        self.assertNotIn(('503008','P-049'),links)

    def test_all_artwork_and_distributions(self):
        rows=list(official(ROOT / 'data'))
        self.assertGreaterEqual(len(rows),7773)
        self.assertGreaterEqual(len({r[1] for r in rows}),7765)
        self.assertGreaterEqual(len({r[0] for r in rows}),82)
        self.assertTrue(all(n==1 for n in Counter(tuple(r[:2]) for r in rows).values()))
        self.assertEqual({r[0] for r in rows if r[1].startswith('BT13-057')},{'503018','503902'})
        self.assertEqual(sum('PB-23' in r[5] and r[1]=='BT13-057_P1' for r in rows),1)
        for code in ['ST25','ST26']:
            self.assertGreaterEqual(sum(r[4]==code for r in rows),18)

    def test_lm09_and_event_printings(self):
        rows = list(official(ROOT / 'data'))
        index = {(r[0], r[1]): r for r in rows}
        lm = [r for r in rows if r[0] == '503209']
        self.assertGreaterEqual(len(lm), 33)
        self.assertTrue(all(r[4] == 'LM09' for r in lm))
        self.assertIn(('503209', 'ST22-13_P1'), index)
        self.assertIn('DC-1', index['503902', 'ST14-01_P1'][5])
        self.assertEqual(index['503904', 'BT21-078_P1'][2], 'ワーガルルモン')
        releases = Counter(r[5] for r in rows if r[0] == '503905')
        self.assertGreaterEqual(releases['Welcome Tamers Pack vol. 3'], 30)
        self.assertGreaterEqual(releases['テイマーバトルパック34優勝'], 6)

    def test_printed_number_and_rarity_are_insufficient(self):
        row=['503902','BT13-057_P1','ロゼモン','R','','PREMIUM HEROINES SET ver.2【PB-23】']
        shop=dict(sourceSetCode='promo-bt20',setCode='PROMO-BT20',rarity='P-R',name='ロゼモン(パラレル/PB-23)')
        self.assertTrue(candidate(row,shop))
        for bad in ['ロゼモン','ロゼモン(パラレル)','ロゼモン(パラレル/PB-230)','アグモン(パラレル/PB-23)']:
            self.assertFalse(candidate(row,dict(shop,name=bad)))
        self.assertFalse(candidate(row,dict(shop,rarity='P-C')))
        self.assertFalse(candidate(row,dict(shop,sourceSetCode='bt13')))


if __name__=='__main__':
    unittest.main()
