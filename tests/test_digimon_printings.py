import json
import unittest
import sys
from pathlib import Path
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT / 'scripts'))
from build_digimon_printings import candidate, official


class TestDigimon(unittest.TestCase):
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
