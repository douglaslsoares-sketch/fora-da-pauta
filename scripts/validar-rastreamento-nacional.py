"""Verifica cada pacote público, a coerência dos totais e os instrumentos repetidos."""
import argparse,base64,gzip,hashlib,json
from collections import defaultdict
from pathlib import Path
from collections import Counter
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--raiz",type=Path,default=Path(__file__).resolve().parents[1])
parser.add_argument("--candidato",action="store_true",help="Valida recorte nacional e novo índice Londrina; não autoriza substituir o piloto financeiro histórico.")
args=parser.parse_args()
root=args.raiz.resolve()
data=root/"data/eleicoes/gerado"
p=root/"public/dados/politicos"
r=json.loads((data/"resumo-rastreamento-nacional.json").read_text())
idx=json.loads((data/"resumo-emendas-territorio.json").read_text())
assert r["fonteCGU"]["sha256"]==idx["fonteCGU"]["sha256"]
assert r["linhas"]==idx["linhasValidas"] and r["municipios"]==idx["municipiosComRegistros"]
ufs=set("AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split())
assert set(r["arquivos"])==ufs=={e["uf"] for e in idx["estados"]} and len(idx["estados"])==27
seen={};counts=Counter();nums=set();cidades=set();lond=None
for uf,meta in r["arquivos"].items():
    raw64=(p/"rastreamento-nacional"/(uf+".b64")).read_bytes()
    assert len(raw64)==meta["bytes"]
    raw=gzip.decompress(base64.b64decode(raw64,validate=True))
    assert hashlib.sha256(raw).hexdigest()==meta["sha256"]
    j=json.loads(raw);assert j["uf"]==uf and j["fonteCGU"]==r["fonteCGU"]["sha256"]
    index=json.loads((p/"emendas-territorio"/(uf+".json")).read_text())
    assert index["uf"]==uf and index["fonteCGU"]==r["fonteCGU"]["sha256"]
    assert len(index["municipios"])==len({x[0] for x in index["municipios"]})==next(e["municipios"] for e in idx["estados"] if e["uf"]==uf)
    eligible={x[0]:x for x in index["municipios"] if x[3]>0}
    assert set(eligible)==set(j["municipios"]) and not cidades.intersection(eligible)
    cidades.update(eligible)
    assert len(eligible)==meta["municipios"]
    classes=0
    for c,d in j["municipios"].items():
        code={x["codigo"] for x in d["registros"]}
        row=eligible[c]
        assert len(code)==row[2] and len(d["registros"])==row[3]
        for i in range(4):
            vals=[x["valores"][i] for x in d["registros"]]
            assert (None if None in vals else sum(vals))==row[7+i]
        classes+=len(d["registros"])
        for k in ("convenios","recebimentos","parcerias"):
            assert all(x["codigo"] in code for x in d[k])
            counts[k]+=len(d[k]);counts["c_"+k]+=bool(d[k])
        nums.update(v["numero"] for v in d["convenios"])
        assert not any("cpf" in str(k).lower() or "cnpj" in str(k).lower() for q in d["recebimentos"] for k in q)
        if c=="4113700":lond=d
    assert classes==meta["linhas"]
    for n,v in j["instrumentos"].items():
        assert n in {x["numero"] for d in j["municipios"].values() for x in d["convenios"]}
        assert n not in seen or seen[n]==v
        seen[n]=v
        pg=v["pagamentos"]
        assert pg["registros"]==sum(pg[k]["registros"] for k in ("fiscais","intermediarios","outros"))
assert len(cidades)==r["municipios"] and len(nums)==r["instrumentos"] and len(seen)==r["cadastros"]
assert counts["convenios"]==r["vinculosConvenios"] and counts["recebimentos"]==r["recebimentos"] and counts["parcerias"]==r["parcerias"]
assert counts["c_convenios"]==r["municipiosComConvenios"] and counts["c_recebimentos"]==r["municipiosComRecebimentos"] and counts["c_parcerias"]==r["municipiosComParcerias"]
assert sum(v["pagamentos"]["registros"] for v in seen.values())==r["movimentos"]
assert sum((v["saldo"] or 0)>0 for v in seen.values())==r["saldosPositivos"]
assert sum(v["pagamentos"]["registros"]>0 for v in seen.values())==r["instrumentosComPagamentos"]
# A versão candidata não substitui, nem invalida, o piloto financeiro publicado.
if args.candidato:
    local=json.loads((data/"emendas-londrina.json").read_text())
    assert local["ibge"]=="4113700" and local["fonte"]["sha256"]==r["fonteCGU"]["sha256"]
    assert lond is not None and set(x["codigo"] for x in lond["registros"])==set(x["codigo"] for x in local["registros"])
    assert set((x["codigo"],x["numero"]) for x in lond["convenios"])==set((x["codigo"],x["numero"]) for x in local["convenios"])
    assert set((x["codigo"],x["numero"]) for x in lond["parcerias"])==set((x["codigo"],x["numero"]) for x in local["parcerias"])
    assert len(lond["recebimentos"])==len(local["recebimentos"])
    # Comparar os quatro valores por emenda, sem converter ausência em zero.
    for i,k in enumerate(("empenhado","liquidado","pago","restosPagos")):
        a=defaultdict(list);b=defaultdict(list)
        for x in lond["registros"]:a[x["codigo"]].append(x["valores"][i])
        for x in local["registros"]:b[x["codigo"]].append(x[k])
        total=lambda v:None if None in v else sum(v)
        assert {n:total(v) for n,v in a.items()}=={n:total(v) for n,v in b.items()},k
    print("Candidato: 27 UFs e recorte CGU de Londrina validados; piloto financeiro histórico não substituído.")
    raise SystemExit(0)
old=json.loads((data/"fluxo-financeiro-convenios-londrina.json").read_text())
if old["fonteConvenios"]["sha256"]!=r["fonteConvenios"]["sha256"] or old["fontePagamentos"]["fonte"]["sha256"]!=r["fontePagamentos"]["sha256"]:
    ponte=json.loads((data/"ponte-aplicacao-londrina.json").read_text())
    assert ponte["ibge"]=="4113700" and ponte["fonteCGU"]==r["fonteCGU"]["sha256"]
    assert ponte["conveniosArquivados"]==old["fonteConvenios"]["sha256"] and ponte["conveniosAtuais"]==r["fonteConvenios"]["sha256"]
    assert ponte["pagamentosArquivados"]==old["fontePagamentos"]["fonte"]["sha256"] and ponte["pagamentosAtuais"]==r["fontePagamentos"]["sha256"]
    assert ponte["pacoteArquivado"]==ponte["pacoteAtual"]==r["arquivos"]["PR"]["sha256"]
assert set(x["numero"] for x in lond["convenios"])==set(x["numero"] for x in old["instrumentos"])
for v in old["instrumentos"]:
    n=v["numero"];x=seen[n]
    for a,b in (("repasse","repassePrevisto"),("desembolsado","desembolsado"),("saldo","saldoConta"),("contrapartidaIngressada","contrapartidaIngressada"),("rendimentos","rendimentos")):
        assert x[a]==v[b],(n,a,x[a],v[b])
    assert x["pagamentos"]["registros"]==v["pagamentos"]["registros"],n
    for k in ("fiscais","intermediarios","outros"):
        assert x["pagamentos"][k]==v["pagamentos"][k],(n,k)
print("27 UFs, %s cidades, %s instrumentos e %s movimentos: verificados; Londrina coincide com o piloto."%(len(cidades),len(seen),r["movimentos"]))
