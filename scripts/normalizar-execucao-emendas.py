#!/usr/bin/env python3
"""Normaliza apenas vínculos oficiais convênio -> licitação -> contrato, sem atribuir toda a despesa do instrumento à emenda."""
import argparse, collections, json, re
from decimal import Decimal
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("recorte",type=Path); p.add_argument("sondagem",type=Path); p.add_argument("saida",type=Path)
a=p.parse_args()
d=json.loads(a.recorte.read_text()); fontes=json.loads(a.sondagem.read_text())
src={x["nome"]:x for x in fontes}
nums={str(x["numero"]) for x in d["convenios"]}
def linhas(nome):
    f=src[nome]
    if not f["ok"]: return []
    return f["registros"]
def strval(r,k):
    return str(r.get(k) or "").strip()
def money(r,k):
    s=strval(r,k)
    if not s: return None
    if not re.fullmatch(r"-?\d+(?:[,.]\d{1,2})?",s): raise ValueError(f"Valor inesperado: {k}")
    v=Decimal(s.replace(",","."))*100
    assert v==v.to_integral_value() and abs(v)<2**53
    return int(v)
def key(r,k):
    v=strval(r,k)
    assert v.isascii() and v.isdigit(), (k,v)
    return v
conv={}
for r in linhas("convenios"):
    n=key(r,"NR_CONVENIO")
    assert n in nums and n not in conv
    conv[n]={"numero":n,"situacao":strval(r,"SIT_CONVENIO"),"subsituacao":strval(r,"SUBSITUACAO_CONV"),"inicio":strval(r,"DIA_INIC_VIGENC_CONV"),"fim":strval(r,"DIA_FIM_VIGENC_CONV"),"limitePrestacao":strval(r,"DIA_LIMITE_PREST_CONTAS"),"valorGlobal":money(r,"VL_GLOBAL_CONV"),"repasse":money(r,"VL_REPASSE_CONV"),"contrapartida":money(r,"VL_CONTRAPARTIDA_CONV"),"desembolsado":money(r,"VL_DESEMBOLSADO_CONV"),"licitacoes":[],"metas":[]}
lics={}
for r in linhas("licitacoes"):
    n=key(r,"NR_CONVENIO"); i=key(r,"ID_LICITACAO")
    assert n in conv and i not in lics
    lic={"id":i,"numero":strval(r,"NR_LICITACAO"),"processo":strval(r,"NR_PROCESSO_LICITACAO"),"modalidade":strval(r,"MODALIDADE_LICITACAO"),"situacao":strval(r,"STATUS_LICITACAO"),"homologacao":strval(r,"DATA_HOMOLOGACAO_LICITACAO"),"valor":money(r,"VALOR_LICITACAO"),"contratos":[]}
    lics[i]=lic; conv[n]["licitacoes"].append(lic)
seen=set()
for r in linhas("contratos"):
    i=key(r,"ID_LICITACAO"); c=key(r,"ID_CONTRATO")
    assert i in lics and c not in seen
    seen.add(c)
    lics[i]["contratos"].append({"id":c,"numero":strval(r,"NR_CONTRATO"),"objeto":strval(r,"OBJETO_CONTRATO"),"assinatura":strval(r,"DATA_ASSINATURA_CONTRATO"),"inicio":strval(r,"DATA_INICIO_VIGENCIA_CONTRATO"),"fim":strval(r,"DATA_FIM_VIGENCIA_CONTRATO"),"valor":money(r,"VALOR_GLOBAL_CONTRATO"),"fornecedor":strval(r,"NOME_FORNECEDOR_CONTRATO")})
seen_metas=set()
for r in linhas("metas"):
    n=key(r,"NR_CONVENIO"); i=key(r,"ID_META")
    assert n in conv and i not in seen_metas
    seen_metas.add(i)
    conv[n]["metas"].append({"id":i,"numero":strval(r,"NR_META"),"descricao":strval(r,"DESC_META"),"quantidade":strval(r,"QTD_META"),"unidade":strval(r,"UND_FORNECIMENTO_META"),"inicio":strval(r,"DATA_INICIO_META"),"fim":strval(r,"DATA_FIM_META"),"valor":money(r,"VL_META")})
out={"fonteCGU":d["fonte"]["sha256"],"coletadoEm":d["coletadoEm"],"fontes":[{"nome":x["nome"],"ok":x["ok"],"fonte":x.get("fonte"),"erro":x.get("erro"),"linhasVinculadas":len(x.get("registros",[]))} for x in fontes],"instrumentos":list(conv.values())}
a.saida.write_text(json.dumps(out,ensure_ascii=False,separators=(",",":")))
print(json.dumps({"convenios":len(conv),"licitacoes":len(lics),"contratos":len(seen),"metas":len(seen_metas),"fornecedoresNomeados":sum(bool(c["fornecedor"]) for l in lics.values() for c in l["contratos"])},ensure_ascii=False))
