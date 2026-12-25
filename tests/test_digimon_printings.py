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
        self.assertGreaterEqual(len(rows),7703)
        self.assertGreaterEqual(len({r[1] for r in rows}),7695)
        self.assertGreaterEqual(len({r[0] for r in rows}),81)
        self.assertTrue(all(n==1 for n in Counter(tuple(r[:2]) for r in rows).values()))
        self.assertEqual({r[0] for r in rows if r[1].startswith('BT13-057')},{'503018','503902'})
        self.assertEqual(sum('PB-23' in r[5] and r[1]=='BT13-057_P1' for r in rows),1)
        for code in ['ST25','ST26']:
            self.assertGreaterEqual(sum(r[4]==code for r in rows),18)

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
