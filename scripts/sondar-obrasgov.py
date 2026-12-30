#!/usr/bin/env python3
"""Auditoria de vínculos exatos CIPI -> contrato -> licitação -> convênio.
Produz apenas diagnóstico, sem publicar obras, atribuir pagamentos ou alterar dados.
"""
import argparse
import importlib.util
import base64, gzip, hashlib, math, time
from datetime import date
from concurrent.futures import ThreadPoolExecutor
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
def iso(x):
    if x is None or not isinstance(x,str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}",x):return None
    try:return date.fromisoformat(x).isoformat()
    except ValueError:return None
def validate_one(pid, refs, eligible, cutoff):
    try:
        projs=pages("/projeto-investimento",id_projeto_investimento=pid)
        if len(projs)!=1 or projs[0].get("id_projeto_investimento")!=pid:return "projeto_nao_confirmado",None
        p=projs[0]
        status=p.get("situacao");natureza=p.get("natureza_intervencao")
        if status not in {"Cadastrada","Cancelada","Concluída","Em execução","Inacabada","Paralisada"}:return "situacao_desconhecida",None
        if natureza not in {"Obra","Projeto","Estudo","Projeto de Investimento em Infraestrutura","Outros"}:return "natureza_desconhecida",None
        geoms=pages("/geometria",id_projeto_investimento=pid)
        if any(g.get("id_projeto_investimento")!=pid for g in geoms):raise ValueError("Geometria divergente")
        cities={str(g.get("cod_ibge")) for g in geoms if re.fullmatch(r"\d{7}",str(g.get("cod_ibge")))}
        valid=[]
        for cv,cid,lid,origin in refs:
            common=sorted(cities & set(eligible[cv]))
            if common:valid.append({"convenio":cv,"contrato":cid,"licitacao":lid,"origem":origin,"municipios":common})
        if not valid:return "sem_geometria_coincidente",None
        execs=pages("/execucao-fisica",id_projeto_investimento=pid)
        if any(e.get("id_projeto_investimento")!=pid for e in execs):raise ValueError("Execução divergente")
        measurement=None
        if len(execs)==1:
            e=execs[0];pct=e.get("percentual_execucao_fisica");dt=iso(e.get("dt_atualizacao_execucao"));ident=e.get("id_execucao_fisica")
            if type(pct) in (float,int) and math.isfinite(pct) and 0<=pct<=100 and dt and dt<=cutoff and type(ident) is int:
                measurement={"id":ident,"percentual":pct,"atualizacao":dt,"instrumento":e.get("tipo_instrumento")}
        history=[]
        if status in {"Paralisada","Cancelada"}:
            hist=pages("/historico-situacao-cancelada-paralisada",id_projeto_investimento=pid)
            if any(h.get("id_projeto_investimento")!=pid for h in hist):raise ValueError("Histórico divergente")
            history=sorted({(d,h.get("descricao_historico_situacao_investimento")) for h in hist if (d:=iso(h.get("data_historico_situacao_investimento"))) and d<=cutoff and h.get("descricao_historico_situacao_investimento") in {"Paralisada","Cancelada"}})
        previsto=iso(p.get("dt_final_prevista"));efetivo=iso(p.get("dt_final_efetiva"))
        if efetivo and efetivo>cutoff:efetivo=None
        prazo=bool(natureza=="Obra" and status in {"Em execução","Paralisada","Inacabada"} and previsto and previsto<cutoff and not efetivo)
        record={"cipi":pid,"nome":txt(p.get("desc_nome"))[:300],"natureza":natureza,"situacao":status,
                "fimPrevisto":previsto,"fimEfetivo":efetivo,"prazoPrevistoUltrapassado":prazo,
                "medicao":measurement,"quantidadeRegistrosExecucao":len(execs),
                "historico":[{"data":d,"situacao":s} for d,s in history],"vinculos":sorted(valid,key=lambda x:(x["convenio"],x["contrato"],x["licitacao"]))}
        return "validado",record
    except Exception as e:
        return "erro_"+type(e).__name__,None

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--saida',type=Path,help='Salvar candidato fora da pasta pública, em vez de imprimir a base no log')
    args=parser.parse_args()
    if args.saida and args.saida.resolve().is_relative_to((ROOT/'public').resolve()):raise ValueError('Saída deve estar fora da pasta pública')
    smoke()
    assert iso("2026-02-31") is None and iso("2024-02-29")=="2024-02-29"
    sources={}
    cgu,old,eligible=med.read_index(ROOT)
    emit("BASE",{"cgu":cgu,"cadastro":old,"convenios":len(eligible)})
    bridge=defaultdict(list);origins=Counter()
    with med.csv_source("siconv_contrato_cipi") as (meta,rows):
        emit("PONTE_FONTE",meta);sources["contratoCipi"]=meta
        assert {"ID_CONTRATO","ID_PROJETO_INVESTIMENTO","SISTEMA_ORIGEM",*FIELDS}<=set(rows.fieldnames)
        for r in rows:
            cid,pid,origin=num(r.get("ID_CONTRATO")),project(r.get("ID_PROJETO_INVESTIMENTO")),txt(r.get("SISTEMA_ORIGEM"))
            origins[origin]+=1
            if cid and pid and origin=="PMBDISCRICIONARIAS":bridge[cid].append((pid,origin,signature(r)))
    emit("PONTE_ORIGENS",origins)
    contracts=defaultdict(list)
    with med.csv_source("siconv_contrato") as (meta,rows):
        emit("CONTRATOS_FONTE",meta);sources["contratos"]=meta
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
        emit("LICITACOES_FONTE",meta);sources["licitacoes"]=meta
        emit("LICITACOES_CAMPOS",sorted(fields))
        assert "ID_LICITACAO" in fields and ({"NR_CONVENIO","ID_PROPOSTA"}&fields), "Sem chave oficial para a ligação com convênio"
        for r in rows:
            lid=num(r.get("ID_LICITACAO"))
            if lid in lids:lics[lid].append((num(r.get("NR_CONVENIO")),num(r.get("ID_PROPOSTA"))))
    if any(p for entries in lics.values() for _,p in entries):
        with med.csv_source("siconv_convenio") as (meta,rows):
            emit("CONVENIOS_FONTE",meta);sources["convenios"]=meta
            assert meta["sha256"]==old,"Cadastro mudou entre coleta do rastreamento e vínculos de obras"
            prop_to_conv=med.match_proposals(rows,set(eligible))
    candidates,bad=link_licitation(matches,lics,prop_to_conv,eligible)
    emit("CANDIDATOS",{"vinculos":len(candidates),"projetos":len({x[0] for x in candidates}),"convenios":len({x[3] for x in candidates}),"origens":Counter(x[4] for x in candidates),"excluidos":bad})
    # Validação nacional por município, com demanda limitada à API oficial.
    pids=defaultdict(set)
    for pid,cid,lid,cv,origin in candidates:pids[pid].add((cv,cid,lid,origin))
    before=get("/data-atualizacao")
    cutoff=iso(txt(before.get("data_ultima_atualizacao"))[:10])
    if not cutoff:raise ValueError("Data de atualização inválida")
    emit("ATUALIZACAO_OBRASGOV",before)
    count=Counter();records=[]
    ordered=sorted(pids)
    with ThreadPoolExecutor(max_workers=3) as executor:
        for i,(result,record) in enumerate(executor.map(lambda pid:validate_one(pid,pids[pid],eligible,cutoff),ordered),1):
            count[result]+=1
            if record:records.append(record)
            if i%50==0:emit("PROGRESSO",{"consultados":i,"total":len(pids),"resultados":count})
    assert before==get("/data-atualizacao"),"Instantâneo Obrasgov mudou"
    stats={"candidatos":len(pids),"validados":len(records),"resultados":count,
           "situacoesObras":Counter(r["situacao"] for r in records if r["natureza"]=="Obra"),
           "outrasNaturezas":Counter(r["natureza"] for r in records if r["natureza"]!="Obra"),
           "convenios":len({v["convenio"] for r in records for v in r["vinculos"]}),
           "municipios":len({m for r in records for v in r["vinculos"] for m in v["municipios"]}),
           "prazoPrevistoUltrapassado":sum(r["prazoPrevistoUltrapassado"] for r in records),
           "medicaoUnicaValida":sum(r["medicao"] is not None for r in records)}
    assert sum(count.values())==len(pids) and len(records)==count["validado"]
    assert len({r["cipi"] for r in records})==len(records)
    assert all(v["convenio"] in eligible and set(v["municipios"])<=set(eligible[v["convenio"]]) and v["origem"]=="PMBDISCRICIONARIAS" for r in records for v in r["vinculos"])
    emit("NACIONAL",stats)
    result={"schema":1,"fonteCGU":cgu,"cadastroBase":old,"fontesTransferegov":sources,
            "fonteObrasgov":{"api":BASE,"atualizacao":before["data_ultima_atualizacao"],"licenca":"ODbL"},
            "estatisticas":stats,"projetos":records}
    raw=json.dumps(result,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()
    if args.saida:
        assert records and set(count)<= {"validado","sem_geometria_coincidente"},"Consultas de obras não concluídas: candidato bloqueado"
        args.saida.parent.mkdir(parents=True,exist_ok=True)
        args.saida.write_bytes(raw)
        print("CANDIDATO_SHA256="+hashlib.sha256(raw).hexdigest())
    else:
        encoded=base64.b64encode(gzip.compress(raw,mtime=0)).decode()
        print("CANDIDATO_SHA256="+hashlib.sha256(raw).hexdigest())
        for i in range(0,len(encoded),1000):print("CANDIDATO_B64="+encoded[i:i+1000])
        print("CANDIDATO_FIM="+str(len(encoded)))
    emit("FIM",{"publicacao":False})

if __name__=="__main__":main()
