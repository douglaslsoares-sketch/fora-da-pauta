"""Normaliza os campos de fluxo da fonte; valores ausentes não viram zero."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime
from decimal import Decimal
import json
from pathlib import Path
import re

parser=argparse.ArgumentParser()
parser.add_argument("sondagem",type=Path)
parser.add_argument("--obtv",type=Path)
parser.add_argument("--raiz",type=Path,default=Path(__file__).resolve().parents[1])
args=parser.parse_args()
base=args.raiz/"data/eleicoes/gerado"
ler=lambda p:json.loads(p.read_text())
raw=ler(args.sondagem)
cgu=ler(base/"emendas-londrina.json")
execucao=ler(base/"execucao-convenios-londrina.json")
resultados=ler(base/"resultados-convenios-londrina.json")
assert raw["fonteCGU"]==cgu["fonte"]["sha256"]==execucao["fonteCGU"]==resultados["fonteCGU"]
numeros={i["numero"]:i["idProposta"] for i in resultados["instrumentos"]}
assert set(numeros)=={x["NR_CONVENIO"] for x in raw["convenios"]}
def dinheiro(v):
    if v is None or not str(v).strip():return None
    v=str(v).strip()
    if not re.fullmatch(r"-?\d+(?:[,.]\d{1,2})?",v):
        raise ValueError("Formato monetário não validado")
    cent=Decimal(v.replace(",","."))*100
    assert cent==cent.to_integral_value() and abs(cent)<2**53
    return int(cent)
def data(v):
    if not v:return ""
    for fmt in ("%d/%m/%Y","%Y-%m-%d"):
        try:return datetime.strptime(v,fmt).date().isoformat()
        except ValueError:pass
    return ""
def soma(rs):
    if not rs or any(x is None for x in rs):return None
    v=sum(rs)
    assert abs(v)<2**53
    return v
fields={"repassePrevisto":"VL_REPASSE_CONV","desembolsado":"VL_DESEMBOLSADO_CONV","valorGlobal":"VL_GLOBAL_CONV","contrapartidaPrevista":"VL_CONTRAPARTIDA_CONV","contrapartidaIngressada":"VL_INGRESSO_CONTRAPARTIDA","rendimentos":"VL_RENDIMENTO_APLICACAO","saldoConta":"VL_SALDO_CONTA","remanescenteTesouro":"VL_SALDO_REMAN_TESOURO","remanescenteConvenente":"VL_SALDO_REMAN_CONVENENTE"}
fonte_p=raw["pagamentos"]
por=defaultdict(list)
seen=set()
for r in fonte_p["registros"]:
    n=r["numero"];k=(n,r["movimento"])
    assert n in numeros and r["movimento"] and k not in seen
    assert r["tipoFavorecido"]=="PJ" or not r["fornecedor"]
    seen.add(k)
    por[n].append({"movimento":r["movimento"],"tipo":r["tipo"],"data":data(r["data"]),"valor":dinheiro(r["valor"]),"tipoDocumento":r["tipoDocumento"],"fornecedor":r["fornecedor"]})
obtv=ler(args.obtv) if args.obtv else None
obtv_rows=defaultdict(list)
pais={r["movimento"]:r for r in fonte_p["registros"] if r["tipoDocumento"]=="OBTV PARA O CONVENENTE"}
if obtv:
    assert obtv["fontePagamentos"]==fonte_p["fonte"]["sha256"] and set(obtv["movimentosPais"])==set(pais)
    for q in obtv["registros"]:
        pai=pais[q["movimento"]]
        assert pai["numero"]==q["numero"] and (q["tipoFavorecido"]=="PJ" or not q["favorecido"])
        obtv_rows[q["movimento"]].append({"tipoAquisicao":q["tipoAquisicao"],"valor":dinheiro(q["valor"]),"favorecido":q["favorecido"]})
out=[]
for r in raw["convenios"]:
    n=r["NR_CONVENIO"]
    assert numeros[n]==r["ID_PROPOSTA"]
    campos={k:dinheiro(r.get(v)) for k,v in fields.items()}
    # Na mesma versão do cadastro, valores previamente incorporados devem coincidir.
    anterior=next(x for x in execucao["instrumentos"] if x["numero"]==n)
    f_anterior=next(x for x in execucao["fontes"] if x["nome"]=="convenios")
    if f_anterior["fonte"]["sha256"]==raw["fonteConvenios"]["sha256"]:
        for basekey,key in [("repasse","repassePrevisto"),("desembolsado","desembolsado"),("contrapartida","contrapartidaPrevista"),("valorGlobal","valorGlobal")]:
            assert anterior[basekey]==campos[key]
    ps=por[n]
    fiscais=[p for p in ps if p["tipoDocumento"] in ("NOTA FISCAL","INVOICE - DOCUMENTO FISCAL DE IMPORTAÇÃO(Inscrição Genérica-IG)")]
    intermediarios=[p for p in ps if p["tipoDocumento"]=="OBTV PARA O CONVENENTE"]
    outros=[p for p in ps if p not in fiscais and p not in intermediarios]
    for p in intermediarios:
        rows=obtv_rows[p["movimento"]]
        total_discriminado=soma([q["valor"] for q in rows])
        repetidas=len(rows)-len({json.dumps(q,ensure_ascii=False,sort_keys=True) for q in rows})
        p["discriminacao"]={"fonteValidada":obtv is not None,"registros":rows,"somaLinhas":total_discriminado,"linhasIguais":repetidas,
          "coincide":bool(rows and total_discriminado is not None and p["valor"] is not None and total_discriminado==p["valor"] and repetidas==0)}
    tipos=defaultdict(list)
    for p in ps:tipos[p["tipo"] or "Não informado"].append(p)
    conflito=fonte_p.get("linhasConflitantes",{}).get(n,0)
    invalidas=fonte_p.get("linhasSemMovimento",{}).get(n,0)
    faltantes=sum(p["valor"] is None for p in ps)
    semdata=sum(not p["data"] for p in ps)
    datas=sorted(p["data"] for p in ps if p["data"])
    # Totais por tipo são somas dos movimentos publicados, não extrato bancário conciliado.
    por_tipo=[{"tipo":tipo,"registros":len(rows),"valor":soma([x["valor"] for x in rows])} for tipo,rows in sorted(tipos.items())]
    out.append({"numero":n,"idProposta":r["ID_PROPOSTA"],**campos,"situacao":r["SIT_CONVENIO"],"inicio":data(r["DIA_INIC_VIGENC_CONV"]),"fim":data(r["DIA_FIM_VIGENC_CONV"]),"limitePrestacao":data(r["DIA_LIMITE_PREST_CONTAS"]),
        "pagamentos":{"fonteValidada":fonte_p["ok"],"registros":len(ps),"conflitantes":conflito,"semMovimento":invalidas,"semValor":faltantes,"semData":semdata,"porTipo":por_tipo,"fiscais":{"registros":len(fiscais),"valor":soma([p["valor"] for p in fiscais])},"intermediarios":{"registros":len(intermediarios),"valor":soma([p["valor"] for p in intermediarios])},"outros":{"registros":len(outros),"valor":soma([p["valor"] for p in outros])},
        "somaRegistros":soma([p["valor"] for p in ps]) if fonte_p["ok"] and conflito==0 and invalidas==0 else None,
        "primeiro":datas[0] if datas else "","ultimo":datas[-1] if datas else "",
        "movimentos":sorted(ps,key=lambda x:(x["data"],x["movimento"]),reverse=True)}})
assert len(out)==len(numeros)==len({i["numero"] for i in out})
result={"fonteCGU":raw["fonteCGU"],"coletadoEm":raw["coletadoEm"],"fonteConvenios":raw["fonteConvenios"],"fontePagamentos":{k:v for k,v in fonte_p.items() if k!="registros"},"fonteOBTV":obtv["fonte"] if obtv else None,"instrumentos":out}
(base/"fluxo-financeiro-convenios-londrina.json").write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n")
print(json.dumps({"instrumentos":len(out),"saldoPositivo":sum((x["saldoConta"] or 0)>0 for x in out),"pagamento":sum(x["pagamentos"]["registros"]>0 for x in out),"tipos":sorted({t["tipo"] for x in out for t in x["pagamentos"]["porTipo"]})},ensure_ascii=False))
