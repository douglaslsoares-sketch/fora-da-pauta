#!/usr/bin/env python3
"""Auditoria de vínculos exatos CIPI -> contrato -> licitação -> convênio.
Produz apenas diagnóstico, sem publicar obras, atribuir pagamentos ou alterar dados.
"""
import importlib.util
import json
import re
from collections import defaultdict, Counter
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT=Path(__file__).resolve().parents[1]
BASE="https://api-publica.obrasgov.gestao.gov.br/obras"
spec=importlib.util.spec_from_file_location("medicoes",ROOT/"scripts/coletar-medicoes-nacionais.py")
med=importlib.util.module_from_spec(spec);spec.loader.exec_module(med)
FIELDS=("NR_CONTRATO","DATA_ASSINATURA_CONTRATO","ID_FORNECEDOR_CONTRATO")

def emit(k,v): print(k+"="+json.dumps(v,ensure_ascii=False,sort_keys=True),flush=True)
def txt(x):return str(x or "").strip()
def num(x):
    s=txt(x);return s if re.fullmatch(r"[0-9]+",s) else ""
def project(x):
    s=txt(x);return s if re.fullmatch(r"[0-9]+\.[0-9]{2}-[0-9]{2}",s) else ""
def signature(r):
    return tuple(txt(r.get(k)) for k in FIELDS)
def valid_signature(sig):
    # Campos literais independentes: número, assinatura e identificador do fornecedor.
    return len(sig)==3 and all(sig)
def strict_matches(bridge,contracts):
    out=set();bad=Counter()
    for key,entries in bridge.items():
        rows=contracts.get(key,[])
        if len(rows)!=1:
            bad["contrato_ausente_ou_multiplo"]+=1;continue
        row=rows[0];sig=signature(row);lid=num(row.get("ID_LICITACAO"))
        if not lid or not valid_signature(sig):
            bad["identificacao_incompleta"]+=1;continue
        for pid,origin,bsig in entries:
            if not valid_signature(bsig) or bsig!=sig:
                bad["assinatura_divergente"]+=1;continue
            out.add((pid,key,lid,origin))
    return out,bad
def link_licitation(matches,lics,prop_to_conv,eligible):
    out=set();bad=Counter()
    for pid,cid,lid,origin in matches:
        rows=lics.get(lid,[])
        if len(rows)!=1:
            bad["licitacao_ausente_ou_multipla"]+=1;continue
        direct,proposal=rows[0]
        via=prop_to_conv.get(proposal,"")
        if direct and via and direct!=via:
            bad["convenio_divergente"]+=1;continue
        conv=direct or via
        if not conv or conv not in eligible:
            bad["sem_convenio_no_recorte"]+=1;continue
        out.add((pid,cid,lid,conv,origin))
    return out,bad
def smoke():
    good={"NR_CONTRATO":"01","DATA_ASSINATURA_CONTRATO":"01/02/2024","ID_FORNECEDOR_CONTRATO":"10000000000000","ID_LICITACAO":"9"}
    sig=signature(good)
    b={"1":[("100.41-12","SICONV",sig)],"2":[("200.41-12","SICONV",sig)],"3":[("300.41-12","SICONV",sig)],"4":[("400.41-12","SICONV",sig)]}
    c={"1":[good],"2":[good,good],"3":[dict(good,NR_CONTRATO="02")],"4":[dict(good,ID_LICITACAO="")]}
    result,bad=strict_matches(b,c)
    assert result=={("100.41-12","1","9","SICONV")}
    assert sum(bad.values())==3
    assert link_licitation(result,{"9":[("88","7")]},{"7":"88"},{"88"})[0]=={("100.41-12","1","9","88","SICONV")}
    assert not link_licitation(result,{"9":[("88","7")]},{"7":"99"},{"88"})[0]
    assert not link_licitation(result,{"9":[("88","7"),("88","7")]},{"7":"88"},{"88"})[0]
    assert not link_licitation(result,{"9":[("88","7")]},{"7":"88"},{"99"})[0]
    emit("TESTES_INTERNOS","aprovados")
def get(path,**filters):
    url=BASE+path+("?" + urlencode(filters) if filters else "")
    with urlopen(Request(url,headers={"Accept":"application/json","User-Agent":"ForaDaPauta-validacao-obrasgov/1.0"}),timeout=25) as response:
        if not response.url.startswith(BASE+"/"):raise ValueError("Redirecionamento inesperado")
        raw=response.read(5_000_001)
        if len(raw)>5_000_000:raise ValueError("Resposta excede limite")
        return json.loads(raw)
def pages(path,**filters):
    result=[];total=None
    for i in range(1,11):
        body=get(path,pagina=i,tamanho_da_pagina=200,**filters)
        if not isinstance(body.get("data"),list) or body.get("page_number")!=i:raise ValueError("Página inválida")
        if total is None:total=body["total_items"]
        if total!=body["total_items"]:raise ValueError("Base modificada durante paginação")
        result.extend(body["data"])
        if i>=body["total_pages"]:
            if len(result)!=total:raise ValueError("Total inconsistente")
            return result
    raise ValueError("Mais de 2000 registros; não utilizar amostra parcial como completa")
def main():
    smoke()
    cgu,old,eligible=med.read_index(ROOT)
    emit("BASE",{"cgu":cgu,"cadastro":old,"convenios":len(eligible)})
    bridge=defaultdict(list);origins=Counter()
    with med.csv_source("siconv_contrato_cipi") as (meta,rows):
        emit("PONTE_FONTE",meta)
        assert {"ID_CONTRATO","ID_PROJETO_INVESTIMENTO","SISTEMA_ORIGEM",*FIELDS}<=set(rows.fieldnames)
        for r in rows:
            cid,pid,origin=num(r.get("ID_CONTRATO")),project(r.get("ID_PROJETO_INVESTIMENTO")),txt(r.get("SISTEMA_ORIGEM"))
            origins[origin]+=1
            if cid and pid:bridge[cid].append((pid,origin,signature(r)))
    emit("PONTE_ORIGENS",origins)
    contracts=defaultdict(list)
    with med.csv_source("siconv_contrato") as (meta,rows):
        emit("CONTRATOS_FONTE",meta)
        assert {"ID_CONTRATO","ID_LICITACAO",*FIELDS}<=set(rows.fieldnames)
        for r in rows:
            cid=num(r.get("ID_CONTRATO"))
            if cid in bridge:contracts[cid].append(r)
    matches,bad=strict_matches(bridge,contracts)
    emit("CONTRATOS_CORROBORADOS",{"vinculos":len(matches),"origens":Counter(t[3] for t in matches),"excluidos":bad})
    # Uma fonte diferente com o mesmo ID não basta. A origem e o escopo
    # do vínculo serão confirmados antes de publicar, mesmo com assinatura coincidente.
    lics=defaultdict(list);lids={x[2] for x in matches};prop_to_conv={}
    with med.csv_source("siconv_licitacao") as (meta,rows):
        fields=set(rows.fieldnames or [])
        emit("LICITACOES_FONTE",meta)
        emit("LICITACOES_CAMPOS",sorted(fields))
        assert "ID_LICITACAO" in fields and ({"NR_CONVENIO","ID_PROPOSTA"}&fields), "Sem chave oficial para a ligação com convênio"
        for r in rows:
            lid=num(r.get("ID_LICITACAO"))
            if lid in lids:lics[lid].append((num(r.get("NR_CONVENIO")),num(r.get("ID_PROPOSTA"))))
    if any(p for entries in lics.values() for _,p in entries):
        with med.csv_source("siconv_convenio") as (meta,rows):
            emit("CONVENIOS_FONTE",meta)
            prop_to_conv=med.match_proposals(rows,set(eligible))
    candidates,bad=link_licitation(matches,lics,prop_to_conv,eligible)
    emit("CANDIDATOS",{"vinculos":len(candidates),"projetos":len({x[0] for x in candidates}),"convenios":len({x[3] for x in candidates}),"origens":Counter(x[4] for x in candidates),"excluidos":bad})
    # Validação de geometria por IBGE (o estado no código CIPI não prova município).
    pids=defaultdict(set)
    for pid,_,_,cv,origin in candidates:pids[pid].add((cv,origin))
    ordered=sorted(pids,key=lambda p:(not any(city.startswith("41") for cv,_ in pids[p] for city in eligible[cv]),p))
    before=get("/data-atualizacao")
    emit("ATUALIZACAO_OBRASGOV",before)
    count=Counter()
    for pid in ordered[:12]:
        try:
            projs=pages("/projeto-investimento",id_projeto_investimento=pid)
            if len(projs)!=1 or projs[0].get("id_projeto_investimento")!=pid:
                count["projeto_nao_confirmado"]+=1;continue
            p=projs[0]
            geoms=pages("/geometria",id_projeto_investimento=pid)
            if any(g.get("id_projeto_investimento")!=pid for g in geoms):raise ValueError("Geometria de outro projeto")
            cities={str(g.get("cod_ibge")) for g in geoms if re.fullmatch(r"\d{7}",str(g.get("cod_ibge")))}
            valid=sorted((cv,origin,sorted(cities & set(eligible[cv]))) for cv,origin in pids[pid] if cities&set(eligible[cv]))
            if not valid:
                count["sem_geometria_coincidente"]+=1;continue
            count["projeto_com_geometria_coincidente"]+=1
            emit("AMOSTRA_CORROBORADA",{"cipi":pid,"natureza":p.get("natureza_intervencao"),"situacao":p.get("situacao"),"fim_previsto":p.get("dt_final_prevista"),"fim_efetivo":p.get("dt_final_efetiva"),"vinculos":valid})
        except Exception as e:
            count["erro_consulta"]+=1
            emit("ERRO_PILOTO",{"cipi":pid,"tipo":type(e).__name__,"status":getattr(e,"code",None)})
    assert before==get("/data-atualizacao"),"Instantâneo Obrasgov mudou"
    emit("PILOTO",count)
    emit("FIM",{"publicacao":False,"candidatos_nao_publicados":len(candidates)})

if __name__=="__main__":main()
