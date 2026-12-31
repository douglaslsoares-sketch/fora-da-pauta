import importlib.util,json,tempfile,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('promover',Path(__file__).resolve().parents[1]/'scripts/promover-candidato-radar.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Promocao(unittest.TestCase):
    def test_allowlist(self):
        self.assertTrue(m.permit('public/dados/politicos/rastreamento-nacional/PR.b64'))
        self.assertTrue(m.permit('data/eleicoes/gerado/medicoes-nacionais.json'))
        for p in ('scripts/test.py','../README.md','public/dados/politicos/rastreamento-nacional/XX.b64','data/eleicoes/gerado/emendas-londrina.json','data/eleicoes/gerado/fluxo-financeiro-convenios-londrina.json'):
            self.assertFalse(m.permit(p))
    def test_integridade_e_base_git(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);out=root/'out';base=root/'base';out.mkdir();base.mkdir()
            p='data/eleicoes/gerado/medicoes-nacionais.json';m.write(out/p,{'x':1})
            manifest={'baseGit':'abc','estado':'preparado_para_testes','manifesto':{p:m.sha(out/p)}}
            m.write(out/'promocao.json',manifest)
            with self.assertRaises(ValueError):m.aplicar(out,base,'def')
            m.write(out/p,{'x':2})
            with self.assertRaises(ValueError):m.aplicar(out,base,'abc')
            self.assertFalse((base/p).exists())
            m.write(out/p,{'x':1});m.aplicar(out,base,'abc');self.assertEqual(m.read(base/p),{'x':1})
    def test_recusa_arquivo_extra(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);out=root/'out';base=root/'base';out.mkdir();base.mkdir()
            m.write(out/'promocao.json',{'baseGit':'abc','estado':'preparado_para_testes','manifesto':{}})
            (out/'extra.py').touch()
            with self.assertRaises(ValueError):m.aplicar(out,base,'abc')
if __name__=='__main__':unittest.main()
