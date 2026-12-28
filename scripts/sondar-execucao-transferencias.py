#!/usr/bin/env python3
"""Sondagem de dados públicos Transferegov, com limites de tamanho e sem credenciais."""
import csv, concurrent.futures, hashlib, io, json, pathlib, urllib.request, zipfile, re
base=pathlib.Path("piloto-emendas")
rec=json.loads((base/"emendas-londrina.json").read_text())
numeros={str(x["numero"]).strip() for x in rec["convenios"]}
ROOT="https://repositorio.dados.gov.br/seges/detru/"
def fetch(url,limit):
    req=urllib.request.Request(url,headers={"User-Agent":"ForaDaPauta-validacao-dados-publicos/1.0"})
    with urllib.request.urlopen(req,timeout=35) as r:
        if not r.url.startswith("https://"): raise ValueError("Redirecionamento sem HTTPS")
        raw=r.read(limit+1)
        if len(raw)>limit: raise ValueError("Arquivo excede limite")
        return raw,{"url":r.url,"lastModified":r.headers.get("Last-Modified"),"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest()}
def sondar(t):
    nome,url=t
    try:
        raw,fonte=fetch(url,90_000_000)
        z=zipfile.ZipFile(io.BytesIO(raw)); files=[n for n in z.namelist() if n.lower().endswith(".csv")]
        if len(files)!=1: raise ValueError("Arquivo inesperado")
        with z.open(files[0]) as f:
            b=f.peek(4096)[:4096]
            try: b.decode("utf-8"); e="utf-8-sig"
            except UnicodeDecodeError: e="latin-1"
            reader=csv.DictReader(io.TextIOWrapper(f,encoding=e,newline=""),delimiter=";")
            campos=reader.fieldnames or []
            keys=[k for k in campos if k.upper().strip() in {"NR_CONVENIO","NUMERO_CONVENIO","N_CONVENIO"}]
            # Campos exclusivamente documentais, não exportar CPF, dados bancários ou dados de contato.
            allow={"NR_CONVENIO","NUMERO_CONVENIO","N_CONVENIO","ID_CONVENIO","SIT_CONVENIO","SUBSITUACAO_CONV","SITUACAO_PRESTACAO_CONTAS","SIT_PRESTACAO_CONTAS","DT_ASSINATURA_CONV","DT_INICIO_VIGENCIA_CONV","DT_FIM_VIGENCIA_CONV","DT_ULTIMO_DESEMBOLSO","VL_GLOBAL_CONV","VL_REPASSE_CONV","VL_DESEMBOLSADO_CONV","VL_SALDO_CONTA","VL_CONTRAPARTIDA_CONV","VL_EMPENHADO_CONV","VL_PAGO","VL_LIQUIDADO","ID_LICITACAO","NR_PROCESSO_LICITACAO","MODALIDADE_LICITACAO","TIPO_LICITACAO","SIT_LICITACAO","OBJ_LICITACAO","VL_LICITACAO","ID_CONTRATO","NR_CONTRATO","OBJETO_CONTRATO","VL_CONTRATO","DT_ASSINATURA_CONTRATO","DT_INICIO_VIGENCIA","DT_FIM_VIGENCIA","ID_META","NR_META","DESC_META","QT_META","VL_META","DT_INICIO_META","DT_FIM_META"}
            matches=[]; total=0
            for row in reader:
                total+=1
                if keys and any(str(row.get(k,"")).strip() in numeros for k in keys):
                    matches.append({k:row[k] for k in campos if k.upper().strip() in allow})
                    if len(matches)>5000: raise ValueError("Recorte excede limite")
        return {"nome":nome,"ok":True,"fonte":fonte,"campos":campos,"vinculo":keys,"total":total,"registros":matches}
    except Exception as e: return {"nome":nome,"ok":False,"erro":str(e)[:250]}
tasks=[("convenios",ROOT+"siconv_convenio.csv.zip"),("contratos",ROOT+"siconv_contrato.csv.zip"),("licitacoes",ROOT+"siconv_licitacao.csv.zip"),("metas",ROOT+"siconv_meta_crono_fisico.csv.zip")]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: result=list(pool.map(sondar,tasks))
(base/"sondagem-execucao.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
print(json.dumps([{k:v for k,v in x.items() if k not in ("registros","campos")} | {"registros":len(x.get("registros",[])),"campos":x.get("campos")} for x in result],ensure_ascii=False))
