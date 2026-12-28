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

    def test_divergencia_na_base_nao_transfere_resultado(self):
        # Fixture ampla para validar o caminho completo, incluindo o teste de cobertura.
        data="26/10/2026"
        rows=[row(NR_TURNO="2",CD_SIT_TOT_TURNO="1",DS_SIT_TOT_TURNO="ELEITO",DT_GERACAO=data)]
        for i in range(20):
            rows.append(row(SQ_CANDIDATO=str(200000000000+i),DS_CARGO="GOVERNADOR",SG_UF=f"UF{i}",
                            CD_SIT_TOT_TURNO="1",DS_SIT_TOT_TURNO="ELEITO",DT_GERACAO=data))
        for i in range(1000):
            rows.append(row(SQ_CANDIDATO=str(300000000000+i),DS_CARGO="DEPUTADO FEDERAL",SG_UF="PR",
                            CD_SIT_TOT_TURNO="4",DS_SIT_TOT_TURNO="NÃO ELEITO",DT_GERACAO=data))
        p=parse(*rows)
        base=[dict(x[0]) for x in p.values()]
        base[-1]["nomeCompleto"]="OUTRA PESSOA"
        resultados, _, audit, conflitos=tse.conferir(p,base)
        self.assertNotIn(base[-1]["id"],resultados)
        self.assertEqual(audit["identidadesEmRevisao"],1)
        self.assertEqual(conflitos[0]["campos"]["nomeCompleto"]["baseVigente"],"OUTRA PESSOA")

    def test_rejeita_fonte_incompleta(self):
        with self.assertRaises(ValueError):
            tse.conferir(parse(row()),[])

if __name__=="__main__":
    unittest.main()
