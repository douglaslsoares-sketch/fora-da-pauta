"""Normaliza medições oficiais por ID exato e evidências documentais revisadas."""
import argparse
import json
from decimal import Decimal, InvalidOperation
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("sondagem", type=Path)
parser.add_argument("--raiz", type=Path, default=Path(__file__).resolve().parents[1])
args = parser.parse_args()
base = args.raiz / "data/eleicoes/gerado"
ler = lambda p: json.loads(p.read_text(encoding="utf-8"))
raw = ler(args.sondagem)
cgu = ler(base / "emendas-londrina.json")
execucao = ler(base / "execucao-convenios-londrina.json")
docs = ler(base / "evidencias-documentais-londrina.json")
assert raw["fonteCGU"] == cgu["fonte"]["sha256"] == execucao["fonteCGU"]
numeros = {x["numero"] for x in cgu["convenios"]}
assert numeros == set(raw["propostas"]) == {x["numero"] for x in execucao["instrumentos"]}
assert len(set(raw["propostas"].values())) == len(numeros)
assert len({d["numero"] for d in docs}) == len(docs)
assert all(d["numero"] in numeros and d["documentos"] for d in docs)
out = {n: {"numero": n, "idProposta": raw["propostas"][n], "medicao": None, "evidencia": next((d for d in docs if d["numero"] == n), None)} for n in sorted(numeros)}
resumo = next(f for f in raw["fontes"] if f["nome"] == "siconv_resumo_fisico_financeiro")
assert resumo["ok"]
def dec(v):
    return Decimal(v.replace(",", "."))
def cent(v):
    assert v * 100 == (v * 100).to_integral_value()
    return int(v * 100)
contagem = {}
for r in resumo["registros"]:
    contagem[r["numero"]] = contagem.get(r["numero"], 0) + 1
inconsistentes = []
for r in resumo["registros"]:
    n, c = r["numero"], r["campos"]
    if contagem[n] != 1 or r["join"] != "ID_PROPOSTA" or c["ID_PROPOSTA"] != raw["propostas"][n]:
        inconsistentes.append(n)
        continue
    try:
        total = dec(c["VALOR_TOTAL_RESUMO_FISICO_FINANCEIRO"])
        realizado = dec(c["VALOR_REALIZADO_RESUMO_FISICO_FINANCEIRO"])
        percentual = dec(c["PERCENTUAL_EXECUCAO_RESUMO_FISICO_FINANCEIRO"])
        assert total > 0 and 0 <= realizado <= total and 0 <= percentual <= 100
        assert abs(realizado / total * 100 - percentual) <= Decimal("0.01")
        out[n]["medicao"] = {"total": cent(total), "realizado": cent(realizado), "percentual": float(percentual)}
    except (KeyError, InvalidOperation, AssertionError, ValueError):
        inconsistentes.append(n)
fontes = [{"nome": f["nome"], "ok": f["ok"], "fonte": f.get("fonte"), "linhasVinculadas": len(f.get("registros", [])), "conflitos": f.get("conflitos", 0)} for f in raw["fontes"]]
resultado = {"fonteCGU": raw["fonteCGU"], "coletadoEm": raw["coletadoEm"], "fonteVinculo": raw["fonteVinculo"],
             "fontes": fontes, "medicoesInconsistentes": sorted(set(inconsistentes)), "instrumentos": list(out.values())}
(base / "resultados-convenios-londrina.json").write_text(json.dumps(resultado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"{len(out)} instrumentos; {sum(x['medicao'] is not None for x in out.values())} medições validadas; {len(docs)} evidências documentais.")
