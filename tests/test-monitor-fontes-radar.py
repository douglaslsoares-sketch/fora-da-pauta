import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
BASE=Path(__file__).resolve().parents[1]
def carregar(name):
    spec=importlib.util.spec_from_file_location(name,BASE/"scripts"/(name+".py"))
    lib=importlib.util.module_from_spec(spec);spec.loader.exec_module(lib);return lib
m=carregar("monitorar-fontes-radar")
p=carregar("preparar-candidato-radar")
class Monitor(unittest.TestCase):
    def test_comparacao(self):
        old={"lastModified":"Tue, 29 Dec 2026 11:13:50 GMT","bytes":1234}
        self.assertEqual(m.comparar_head(old,{"Last-Modified":old["lastModified"],"Content-Length":"1234"})["estado"],"sem_indicio_de_mudanca")
        self.assertEqual(m.comparar_head(old,{"Last-Modified":old["lastModified"],"Content-Length":"9999"})["estado"],"mudanca_indicada")
        self.assertEqual(m.comparar_head(old,{"Last-Modified":"Wed, 30 Dec 2026 11:13:50 GMT","Content-Length":"1234"})["estado"],"mudanca_indicada")
        self.assertEqual(m.comparar_head(old,{"Last-Modified":old["lastModified"]})["estado"],"inconclusivo")
        self.assertEqual(m.comparar_head(old,{"Last-Modified":"inválida","Content-Length":"0"})["estado"],"inconclusivo")
    def test_nove_fontes_e_prioridade(self):
        rows=m.fontes(BASE)
        self.assertEqual(len(rows),9)
        self.assertEqual(len({x[1] for x in rows}),9)
        r=m.sondar(BASE,lambda i:{"fonte":i[0],"estado":"mesmo_hash"})
        self.assertFalse(r["necessitaColeta"]);self.assertFalse(r["publicacao"])
        r=m.sondar(BASE,lambda i:{"fonte":i[0],"estado":"indisponivel" if i[1]==m.OBRAS else "sem_indicio_de_mudanca"})
        self.assertTrue(r["necessitaColeta"]);self.assertFalse(r["publicacao"])
    def test_falha_nao_expoe_resposta(self):
        with patch.object(m,"abrir",side_effect=RuntimeError("CPF 123...")):
            r=m.consultar(("x",m.CGU,"head",{}))
        self.assertEqual(r["estado"],"indisponivel")
        self.assertNotIn("CPF",json.dumps(r))
    def test_bloqueios_da_pasta_e_do_coletor(self):
        with self.assertRaises(ValueError):
            p.preparar(BASE/"candidato",BASE,{})
        with TemporaryDirectory() as d:
            root=Path(d)/"candidato";report={"etapas":[]}
            with patch.object(p.subprocess,"run",return_value=type("Falha",(),{"returncode":1})()):
                with self.assertRaisesRegex(ValueError,"Etapa bloqueada"):
                    p.preparar(root,BASE,report)
            self.assertEqual(report["etapas"],[{"etapa":"Índice CGU/IBGE","codigo":1}])
            self.assertNotIn("manifesto",report)
if __name__=="__main__":unittest.main()
