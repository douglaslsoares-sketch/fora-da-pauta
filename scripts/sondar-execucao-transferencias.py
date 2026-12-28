#!/usr/bin/env python3
"""Sondagem de dados públicos Transferegov, com limites de tamanho e sem credenciais."""
import codecs, csv, concurrent.futures, hashlib, io, json, pathlib, urllib.request, zipfile, re
base=pathlib.Path("piloto-emendas")
rec=json.loads((base/"emendas-londrina.json").read_text())
numeros={str(x["numero"]).strip() for x in rec["convenios"]}
ROOT="https://api-publica.transferegov.gestao.gov.br/downloads/dadosgov/"
def fetch(url,limit):
    req=urllib.request.Request(url,headers={"User-Agent":"ForaDaPauta-validacao-dados-publicos/1.0"})
    with urllib.request.urlopen(req,timeout=35) as r:
        if not r.url.startswith("https://"): raise ValueError("Redirecionamento sem HTTPS")
        raw=r.read(limit+1)
        if len(raw)>limit: raise ValueError("Arquivo excede limite")
        return raw,{"url":r.url,"lastModified":r.headers.get("Last-Modified"),"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest()}
def sondar(t, ids_licitacao=frozenset()):
    nome,url=t
    try:
        raw,fonte=fetch(url,130_000_000)
        z=zipfile.ZipFile(io.BytesIO(raw)); files=[n for n in z.namelist() if n.lower().endswith(".csv")]
        if len(files)!=1: raise ValueError("Arquivo inesperado")
        with z.open(files[0]) as f:
            b=f.peek(4096)[:4096]
            try: codecs.getincrementaldecoder("utf-8")().decode(b,final=False); e="utf-8-sig"
            except UnicodeDecodeError: e="latin-1"
            reader=csv.DictReader(io.TextIOWrapper(f,encoding=e,newline=""),delimiter=";")
            campos=reader.fieldnames or []
            keys=[k for k in campos if k.upper().strip() in ({"ID_LICITACAO"} if nome=="contratos" else {"NR_CONVENIO","NUMERO_CONVENIO","N_CONVENIO"})]
            alvos=ids_licitacao if nome=="contratos" else numeros
            # Campos exclusivamente documentais, não exportar CPF, dados bancários ou dados de contato.
            allow={"NR_CONVENIO","NUMERO_CONVENIO","N_CONVENIO","ID_CONVENIO","SIT_CONVENIO","SUBSITUACAO_CONV","SITUACAO_PRESTACAO_CONTAS","SIT_PRESTACAO_CONTAS","DT_ASSINATURA_CONV","DT_INICIO_VIGENCIA_CONV","DT_FIM_VIGENCIA_CONV","DT_ULTIMO_DESEMBOLSO","VL_GLOBAL_CONV","VL_REPASSE_CONV","VL_DESEMBOLSADO_CONV","VL_SALDO_CONTA","VL_CONTRAPARTIDA_CONV","VL_EMPENHADO_CONV","VL_PAGO","VL_LIQUIDADO","ID_LICITACAO","NR_PROCESSO_LICITACAO","MODALIDADE_LICITACAO","TIPO_LICITACAO","SIT_LICITACAO","OBJ_LICITACAO","VL_LICITACAO","ID_CONTRATO","NR_CONTRATO","OBJETO_CONTRATO","VL_CONTRATO","DT_ASSINATURA_CONTRATO","DT_INICIO_VIGENCIA","DT_FIM_VIGENCIA","ID_META","NR_META","DESC_META","QT_META","VL_META","DT_INICIO_META","DT_FIM_META","ID_PROPOSTA","DIA_ASSIN_CONV","DIA_PUBL_CONV","DIA_INIC_VIGENC_CONV","DIA_FIM_VIGENC_CONV","DIA_LIMITE_PREST_CONTAS","SITUACAO_PUBLICACAO","INSTRUMENTO_ATIVO","SITUACAO_CONTRATACAO","DATA_PUBLICACAO_CONTRATO","DATA_ASSINATURA_CONTRATO","DATA_INICIO_VIGENCIA_CONTRATO","DATA_FIM_VIGENCIA_CONTRATO","TIPO_AQUISICAO_CONTRATO","VALOR_GLOBAL_CONTRATO","VALOR_LICITACAO","DATA_HOMOLOGACAO_LICITACAO","DATA_PUBLICACAO_LICITACAO","STATUS_LICITACAO","QTD_META","UND_FORNECIMENTO_META","DATA_INICIO_META","DATA_FIM_META","SIT_PREST_CONTAS","SIT_CONTRATO","SITUACAO_CONTRATO","VL_TOTAL_CONTRATO","VL_GLOBAL","VL_REPASSE","VL_DESEMBOLSADO","NR_CONTRATO","NUMERO_CONTRATO","OBJ_CONTRATO","NM_ORGAO","DT_FIM_VIGENCIA","VL_CONTRATO","SITUACAO_LICITACAO","ID_CONTRATACAO","NR_LICITACAO"}
            matches=[]; total=0
            for row in reader:
                total+=1
                if keys and any(str(row.get(k,"")).strip() in alvos for k in keys):
                    item={k:row[k] for k in campos if k.upper().strip() in allow}
                    # Nome de fornecedor só quando existe identificador CNPJ completo no próprio campo de fornecedor.
                    ids=[str(row.get(k,"")).strip() for k in campos if ("FORNECEDOR" in k.upper() or "CONTRATADO" in k.upper()) and ("CNPJ" in k.upper() or "IDENTIF" in k.upper() or k.upper()=="ID_FORNECEDOR_CONTRATO")]
                    if any(re.fullmatch(r"\d{14}",re.sub(r"[. /-]","",v)) for v in ids):
                        for k in campos:
                            if k.upper().strip() in {"NM_FORNECEDOR","NOME_FORNECEDOR","NM_CONTRATADO","NOME_CONTRATADO","RAZAO_SOCIAL_FORNECEDOR","RAZAO_SOCIAL_CONTRATADO","NOME_FORNECEDOR_CONTRATO"}:
                                item[k]=row[k]
                    matches.append(item)
                    if len(matches)>5000: raise ValueError("Recorte excede limite")
        return {"nome":nome,"ok":True,"fonte":fonte,"campos":campos,"vinculo":keys,"total":total,"registros":matches}
    except Exception as e: return {"nome":nome,"ok":False,"erro":str(e)[:250]}
tasks=[("convenios",ROOT+"siconv_convenio.zip"),("licitacoes",ROOT+"siconv_licitacao.zip"),("metas",ROOT+"siconv_meta_crono_fisico.zip"),("resumoFisicoFinanceiro",ROOT+"siconv_resumo_fisico_financeiro.zip")]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: result=list(pool.map(sondar,tasks))
lic=next(x for x in result if x["nome"]=="licitacoes")
ids={r.get("ID_LICITACAO","") for r in lic.get("registros",[]) if str(r.get("ID_LICITACAO","")).isdigit()}
result.append(sondar(("contratos",ROOT+"siconv_contrato.zip"),ids))
(base/"sondagem-execucao.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
print(json.dumps([{k:v for k,v in x.items() if k not in ("registros","campos")} | {"registros":len(x.get("registros",[])),"campos":x.get("campos")} for x in result],ensure_ascii=False))
