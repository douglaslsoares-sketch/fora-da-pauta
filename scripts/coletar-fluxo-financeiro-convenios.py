"""Consulta somente leitura, limitada aos convênios do piloto; não retém dados pessoais."""
import codecs
import csv
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path
import re
import tempfile
from urllib.request import Request, urlopen
import zipfile

ROOT="https://api-publica.transferegov.gestao.gov.br/downloads/dadosgov/"
BASE=Path("data/eleicoes/gerado")
OUT=Path("piloto-fluxo")
OUT.mkdir(exist_ok=True)
cgu=json.loads((BASE/"emendas-londrina.json").read_text())
execucao=json.loads((BASE/"execucao-convenios-londrina.json").read_text())
resultados=json.loads((BASE/"resultados-convenios-londrina.json").read_text())
assert cgu["fonte"]["sha256"]==execucao["fonteCGU"]==resultados["fonteCGU"]
nums={str(x["numero"]):str(x["idProposta"]) for x in resultados["instrumentos"]}
assert set(nums)=={str(x["numero"]) for x in cgu["convenios"]}=={str(x["numero"]) for x in execucao["instrumentos"]}
assert len(nums)==len(set(nums.values()))
csv.field_size_limit(8_000_000)

def ler(nome,lim,lim_csv):
    url=ROOT+nome+".zip"
    req=Request(url,headers={"User-Agent":"ForaDaPauta-validacao-dados-publicos/1.0"})
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/"dados.zip"
        h=hashlib.sha256();n=0
        with urlopen(req,timeout=120) as resp, path.open("wb") as f:
            assert resp.url.startswith("https://")
            meta={"url":resp.url,"lastModified":resp.headers.get("Last-Modified")}
            while True:
                bloco=resp.read(1024*1024)
                if not bloco:break
                n+=len(bloco)
                if n>lim:raise ValueError("Limite de download excedido")
                f.write(bloco);h.update(bloco)
        meta.update(bytes=n,sha256=h.hexdigest())
        with zipfile.ZipFile(path) as z:
            files=[x for x in z.infolist() if x.filename.lower().endswith(".csv")]
            assert len(files)==1 and files[0].file_size<lim_csv
            with z.open(files[0]) as b:
                try:codecs.getincrementaldecoder("utf-8")().decode(b.peek(8192),final=False);enc="utf-8-sig"
                except UnicodeDecodeError:enc="latin-1"
                reader=csv.DictReader(io.TextIOWrapper(b,encoding=enc,newline=""),delimiter=";")
                yield meta,reader

def s(r,k):return str(r.get(k) or "").strip()

campos=["NR_CONVENIO","ID_PROPOSTA","SIT_CONVENIO","SUBSITUACAO_CONV","DIA_INIC_VIGENC_CONV","DIA_FIM_VIGENC_CONV","DIA_LIMITE_PREST_CONTAS","VL_GLOBAL_CONV","VL_REPASSE_CONV","VL_CONTRAPARTIDA_CONV","VL_EMPENHADO_CONV","VL_DESEMBOLSADO_CONV","VL_INGRESSO_CONTRAPARTIDA","VL_RENDIMENTO_APLICACAO","VL_SALDO_CONTA","VL_SALDO_REMAN_TESOURO","VL_SALDO_REMAN_CONVENENTE"]
convenios={};fonte_c=None
for meta,rows in ler("siconv_convenio",40_000_000,200_000_000):
    fonte_c=meta
    assert set(campos)<=set(rows.fieldnames or [])
    for r in rows:
        n=s(r,"NR_CONVENIO")
        if n not in nums:continue
        assert n not in convenios and nums[n]==s(r,"ID_PROPOSTA")
        convenios[n]={k:s(r,k) for k in campos}
assert set(convenios)==set(nums)
# Pagamentos: apenas número do instrumento e movimento, data, tipo, documento
# (sem número da NF) e valor. Nome somente se identificador PJ tiver 14 dígitos.
pg=[];fonte_p=None;total=0;headers=[]
try:
    for meta,rows in ler("siconv_pagamento",450_000_000,4_500_000_000):
        fonte_p=meta
        headers=rows.fieldnames or []
        required={"NR_CONVENIO","NR_MOV_FIN","TP_MOV_FINANCEIRA","DATA_PAG","VL_PAGO","IDENTIF_FORNECEDOR","NOME_FORNECEDOR"}
        if not required<=set(headers):raise ValueError("Campos essenciais não correspondem ao esquema esperado")
        for r in rows:
            total+=1
            n=s(r,"NR_CONVENIO")
            if n not in nums:continue
            doc=re.sub(r"[^0-9]","",s(r,"IDENTIF_FORNECEDOR"))
            pj=len(doc)==14
            item={"numero":n,"movimento":s(r,"NR_MOV_FIN"),"tipo":s(r,"TP_MOV_FINANCEIRA"),"data":s(r,"DATA_PAG"),"valor":s(r,"VL_PAGO"),"tipoDocumento":s(r,"DESC_DL"),"tipoFavorecido":"PJ" if pj else "Outro ou não identificado","fornecedor":s(r,"NOME_FORNECEDOR") if pj else ""}
            # Identificadores de documentos de liquidação são usados para detectar conflitos
            # sem serem gravados no artefato ou no painel.
            fingerprint=hashlib.sha256(json.dumps({k:s(r,k) for k in ["NR_MOV_FIN","ID_DL","NR_DL","DATA_EMISSAO_DL","IDENTIF_FORNECEDOR","VL_PAGO","DATA_PAG","TP_MOV_FINANCEIRA"]},sort_keys=True).encode()).hexdigest()
            item["_controle"]=fingerprint
            pg.append(item)
            if len(pg)>50_000:raise ValueError("Limite de linhas relacionadas excedido")
    source={"ok":True,"fonte":fonte_p,"campos":headers,"linhasLidas":total,"registros":pg}
except Exception as e:
    source={"ok":False,"fonte":fonte_p,"campos":headers,"linhasLidas":total,"erro":type(e).__name__+": "+str(e)[:180],"registros":[]}
# O hash local de controle permite distinguir linhas; não é publicado nem exportado.
# Retemos somente os registros únicos e anotamos quantos registros conflitantes existem.
group={}
for r in source["registros"]:
    key=(r["numero"],r["movimento"])
    group.setdefault(key,[]).append(r)
clean=[];duplicates=0;conflicts={};invalid={}
for (num,mov),rs in group.items():
    if not mov:
        invalid[num]=invalid.get(num,0)+len(rs);continue
    variants={r["_controle"] for r in rs}
    if len(variants)!=1 or any({k:v for k,v in r.items() if k!="_controle"}!={k:v for k,v in rs[0].items() if k!="_controle"} for r in rs[1:]):
        conflicts[num]=conflicts.get(num,0)+len(rs);continue
    duplicates+=len(rs)-1
    clean.append({k:v for k,v in rs[0].items() if k!="_controle"})
source.update(registros=clean,duplicatasIdenticas=duplicates,linhasConflitantes=conflicts,linhasSemMovimento=invalid)
result={"coletadoEm":datetime.now(timezone.utc).isoformat(),"fonteCGU":cgu["fonte"]["sha256"],"fonteConvenios":fonte_c,"convenios":list(convenios.values()),"pagamentos":source}
(OUT/"sondagem-fluxo.json").write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n")
print(json.dumps({"convenios":len(convenios),"pagamentos":source["ok"],"linhasLidas":total,"registrosUnicos":len(clean),"duplicatas":duplicates,"conflitos":conflicts,"semMovimento":invalid,"tipos":sorted(set(x["tipo"] for x in clean)),"erro":source.get("erro")},ensure_ascii=False))
