#!/usr/bin/env python3
"""Coleta pública limitada: correspondência inequívoca por número de convênio e ID_PROPOSTA."""
import codecs, csv, concurrent.futures, datetime, hashlib, io, json, pathlib, re, urllib.request, zipfile
OUT=pathlib.Path("piloto-resultados");OUT.mkdir(exist_ok=True)
CGU=json.loads(pathlib.Path("data/eleicoes/gerado/emendas-londrina.json").read_text())
BASE=json.loads(pathlib.Path("data/eleicoes/gerado/execucao-convenios-londrina.json").read_text())
assert CGU["fonte"]["sha256"]==BASE["fonteCGU"]
nums={str(x["numero"]) for x in BASE["instrumentos"]}
assert nums=={str(x["numero"]) for x in CGU["convenios"]}
ROOT="https://api-publica.transferegov.gestao.gov.br/downloads/dadosgov/"
def baixar(nome,lim=40_000_000):
    u=ROOT+nome+".zip"
    req=urllib.request.Request(u,headers={"User-Agent":"ForaDaPauta-validacao-dados-publicos/1.0"})
    with urllib.request.urlopen(req,timeout=35) as rr:
        assert rr.url.startswith("https://")
        data=rr.read(lim+1)
        assert len(data)<=lim
        return data,{"url":rr.url,"bytes":len(data),"lastModified":rr.headers.get("Last-Modified"),"sha256":hashlib.sha256(data).hexdigest()}
def ler(nome,lim=40_000_000):
    data,meta=baixar(nome,lim)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        files=[x for x in z.infolist() if x.filename.lower().endswith(".csv")]
        assert len(files)==1 and files[0].file_size<400_000_000
        with z.open(files[0]) as b:
            try: codecs.getincrementaldecoder("utf-8")().decode(b.peek(8192),final=False);enc="utf-8-sig"
            except UnicodeDecodeError:enc="latin-1"
            reader=csv.DictReader(io.TextIOWrapper(b,encoding=enc,newline=""),delimiter=";")
            yield meta, reader
def code(v):
    v=str(v or "").strip()
    return v if re.fullmatch(r"[0-9]+",v) else ""
# Revalidar a relação entre número do instrumento e ID de proposta na fonte atual.
mapping={}; csource=None
for meta,recs in ler("siconv_convenio"):
    csource=meta
    for r in recs:
        n=code(r.get("NR_CONVENIO"))
        if n in nums:
            pid=code(r.get("ID_PROPOSTA"));assert pid and n not in mapping and pid not in mapping.values()
            mapping[n]=pid
assert set(mapping)==nums, f"Vínculos encontrados {len(mapping)} de {len(nums)}"
byprop={p:n for n,p in mapping.items()}
# Somente campos documentais do projeto; nenhum documento de pessoas, endereço ou contato.
allow={"ID_PROPOSTA","NR_CONVENIO","NUMERO_CONVENIO","ID_CIPI","ID_OBRA","ID_OBRASGOV","ID_EMPREENDIMENTO","ID_CTEF","ID_CONTRATO","ID_MEDICAO","NR_MEDICAO","NUMERO_MEDICAO","DT_MEDICAO","DATA_MEDICAO","DATA_INICIO_MEDICAO","DATA_FIM_MEDICAO","DATA_MEDICAO_EMPRESA","DATA_MEDICAO_CONVENENTE","DATA_MEDICAO_CONCEDENTE","VALOR_TOTAL_RESUMO_FISICO_FINANCEIRO","VALOR_REALIZADO_RESUMO_FISICO_FINANCEIRO","PERCENTUAL_EXECUCAO_RESUMO_FISICO_FINANCEIRO","SITUACAO_OBRA","STATUS_OBRA","SITUACAO_EXECUCAO_FISICA","SITUACAO_MEDICAO","STATUS_MEDICAO","PERCENTUAL_EXECUCAO_FISICA","PERCENTUAL_EXECUCAO","PERCENTUAL_EXECUTADO","VL_EXECUTADO","VALOR_EXECUTADO","VALOR_MEDIDO","VALOR_MEDICAO","VALOR_TOTAL","VALOR_REALIZADO","DATA_ATUALIZACAO","DT_ATUALIZACAO","DATA_ATUALIZACAO_OBRA","DATA_CONCLUSAO","DATA_CONCLUSAO_OBRA","DATA_INICIO_OBRA","DATA_PREVISTA_CONCLUSAO","NOME_OBRA","NOME_EMPREENDIMENTO","OBJETO_OBRA","DESCRICAO_OBRA","DESCRICAO_EXECUCAO_FISICA","SITUACAO_EMPREENDIMENTO","STATUS_EMPREENDIMENTO"}
def sondar(name):
    try:
        hits=[];total=0;conflicts=0
        for meta,recs in ler(name):
            headers=recs.fieldnames or []
            for r in recs:
                total+=1
                p=code(r.get("ID_PROPOSTA"))
                n=code(r.get("NR_CONVENIO") or r.get("NUMERO_CONVENIO"))
                pn=byprop.get(p)
                cn=n if n in nums else None
                if not pn and not cn:continue
                if (pn and n and n!=pn) or (cn and p and p!=mapping[cn]):
                    conflicts+=1;continue
                selected={k:r[k] for k in headers if k in allow}
                hits.append({"numero":pn or cn,"join":"ID_PROPOSTA" if pn else "NR_CONVENIO","campos":selected})
                assert len(hits)<=5000
            return {"nome":name,"ok":True,"fonte":meta,"headers":headers,"total":total,"conflitos":conflicts,"registros":hits}
    except Exception as e:return {"nome":name,"ok":False,"erro":str(e)[:240]}
names=["siconv_resumo_fisico_financeiro","siconv_execucao_fisica_cipi","siconv_dados_obrasgov_geral","siconv_acomp_obras_contratos_medicoes_modulo_empresas"]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(sondar,names))
data={"coletadoEm":datetime.datetime.now(datetime.timezone.utc).isoformat(),"fonteCGU":CGU["fonte"]["sha256"],"fonteVinculo":csource,"propostas":mapping,"fontes":results}
(OUT/"sondagem-resultados.json").write_text(json.dumps(data,ensure_ascii=False,indent=2))
print(json.dumps({"vinculos":len(mapping),"fontes":[{"nome":x["nome"],"ok":x["ok"],"registros":len(x.get("registros",[])),"conflitos":x.get("conflitos"),"erro":x.get("erro")} for x in results]},ensure_ascii=False))
