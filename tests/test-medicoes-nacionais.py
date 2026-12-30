import importlib.util
import unittest
from pathlib import Path
spec = importlib.util.spec_from_file_location('medicoes', Path(__file__).resolve().parents[1] / 'scripts/coletar-medicoes-nacionais.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

def cadastro(n,p): return {'NR_CONVENIO':n, 'ID_PROPOSTA':p}
def med(p, total='100,00', done='25,00', percent='25', **kw):
    return {'ID_PROPOSTA':p, **dict(zip(m.FIELDS, (total,done,percent))), **kw}

class TestMedicoes(unittest.TestCase):
    def test_exact_unique_join(self):
        rows = [cadastro('100001','1'), cadastro('100002','2'), cadastro('100003','2'), cadastro('100004','3'), cadastro('100004','3'), cadastro('100005','')]
        self.assertEqual(m.match_proposals(rows, {'100001','100002','100004','100005'}), {'1':'100001'})
    def test_only_valid_measurements(self):
        result,bad=m.match_measurements([med('1'),med('2',done='110'),med('99')], {'1':'100001','2':'100002'})
        self.assertEqual(result,{'100001':{'total':10000,'realizado':2500,'percentual':25.0}})
        self.assertEqual(bad,{'100002'})
    def test_ambiguous_and_crossed_references(self):
        result,bad=m.match_measurements([med('1'),med('1'),med('2',NR_CONVENIO='100003'),med('3'),med('99',NR_CONVENIO='100004'),med('4')], {'1':'100001','2':'100002','3':'100003','4':'100004'})
        self.assertEqual(result,{})
        self.assertEqual(bad,{'100001','100002','100003','100004'})
    def test_inconsistent_precision_and_missing(self):
        for r in [med('1',total='0'),med('1',percent='99'),med('1',done='NaN'),med('1',done='25.001'),med('1',done='-1'),med('1',total='Infinity')]:
            self.assertIsNone(m.normalized(r))
        self.assertEqual(m.match_measurements([], {'1':'100001'}), ({},set()))
    def test_zero_declared_not_missing(self):
        self.assertEqual(m.normalized(med('1',done='0',percent='0')),{'total':10000,'realizado':0,'percentual':0.0})

if __name__ == '__main__': unittest.main()
