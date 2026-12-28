import csv
import importlib.util
import io
import pathlib
import unittest

path = pathlib.Path(__file__).resolve().parents[1]/"scripts/auditar-resultados-tse-2026.py"
spec=importlib.util.spec_from_file_location("tse",path)
tse=importlib.util.module_from_spec(spec)
spec.loader.exec_module(tse)

def row(**kw):
    return {**{"ANO_ELEICAO":"2026", "NR_TURNO":"1", "SQ_CANDIDATO":"280002542548", "SG_UF":"BR",
               "DS_CARGO":"PRESIDENTE","NR_CANDIDATO":"13","NM_CANDIDATO":"NOME TESTE",
               "NM_URNA_CANDIDATO":"TESTE","NM_PARTIDO":"PARTIDO TESTE","SG_PARTIDO":"PT",
               "CD_SIT_TOT_TURNO":"5","DS_SIT_TOT_TURNO":"2º TURNO",
               "DT_GERACAO":"10/10/2026","HH_GERACAO":"05:30:51"}, **kw}

def parse(*rows):
    f=io.StringIO()
    w=csv.DictWriter(f,fieldnames=sorted(tse.CAMPOS),delimiter=";")
    w.writeheader()
    w.writerows(rows)
    f.seek(0)
    return tse.ler_resultados(f)

class TestResultados(unittest.TestCase):
    def test_segundo_turno_prevalece_em_qualquer_ordem(self):
        second=row(NR_TURNO="2", CD_SIT_TOT_TURNO="1", DS_SIT_TOT_TURNO="ELEITO", DT_GERACAO="26/10/2026")
        for rows in ((row(),second),(second,row())):
            r=parse(*rows)["280002542548"][1]
            self.assertEqual(r["turno"],2)
            self.assertEqual(r["situacaoTse"],"ELEITO")

    def test_nao_eleito_nao_e_vitoria(self):
        second=row(CD_SIT_TOT_TURNO="4",DS_SIT_TOT_TURNO="NÃO ELEITO")
        self.assertNotIn(parse(second)["280002542548"][1]["codigoTse"],tse.VITORIAS)

    def test_rejeita_codigo_e_rotulo_incompativeis(self):
        with self.assertRaises(ValueError):
            parse(row(CD_SIT_TOT_TURNO="1",DS_SIT_TOT_TURNO="NÃO ELEITO"))

    def test_rejeita_id_com_identidades_diferentes(self):
        with self.assertRaises(ValueError):
            parse(row(),row(NR_TURNO="2",NM_CANDIDATO="OUTRA PESSOA"))

    def test_rejeita_resultados_conflitantes_no_mesmo_turno(self):
        with self.assertRaises(ValueError):
            parse(row(),row(CD_SIT_TOT_TURNO="4",DS_SIT_TOT_TURNO="NÃO ELEITO"))

    def test_rejeita_fonte_incompleta(self):
        with self.assertRaises(ValueError):
            tse.conferir(parse(row()),[])

if __name__=="__main__":
    unittest.main()
