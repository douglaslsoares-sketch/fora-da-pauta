#!/usr/bin/env python3
"""Recorte verificável de emendas com destinação explicitamente identificada por código IBGE."""
import csv, datetime, hashlib, io, json, pathlib, re, unicodedata, urllib.request, zipfile
from decimal import Decimal
OUT=pathlib.Path("piloto-emendas"); OUT.mkdir(exist_ok=True)
URL="https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares/UNICO"
req=urllib.request.Request(URL,headers={"User-Agent":"ForaDaPauta-validacao-dados-publicos/1.0"})
with urllib.request.urlopen(req,timeout=40) as response:
    raw=response.read(110_000_001)
    assert len(raw)<=110_000_000
    source={"url":response.url,"lastModified":response.headers.get("Last-Modified"),"sha256":hashlib.sha256(raw).hexdigest(),"bytes":len(raw)}
def norm(s): return "".join(c for c in unicodedata.normalize("NFKD",str(s or "")) if not unicodedata.combining(c)).upper().strip()
def cents(v):
    v=str(v or "").strip()
    if not v or norm(v)=="SEM INFORMACAO": return None
    assert re.fullmatch(r"-?\d+(?:\.\d{3})*,\d{2}",v), v
    c=Decimal(v.replace(".","").replace(",","."))*100
    assert c==c.to_integral_value() and abs(c)<2**53
    return int(c)
z=zipfile.ZipFile(io.BytesIO(raw))
def ler(name):
    with z.open(name) as b:
        first=b.peek(4096)[:4096]
        try: first.decode("utf-8"); enc="utf-8-sig"
        except UnicodeDecodeError: enc="latin-1"
        yield from csv.DictReader(io.TextIOWrapper(b,encoding=enc,newline=""),delimiter=";")
def campo(r,k):
    if k not in r: raise KeyError(k)
    return str(r[k] or "").strip()
def is_local(v): return bool(re.fullmatch(r"LONDRINA(?:\s*[-/]\s*PR)?", norm(v)))
def is_pr(v): return norm(v) in {"PR","PARANA","4100000","41"}
registros=[]; seen=set(); duplicates=0; invalid=0
for r in ler("EmendasParlamentares.csv"):
    if campo(r,"Código Município IBGE")!="4113700": continue
    assert is_local(campo(r,"Município")) and is_pr(campo(r,"UF")), r
    code=campo(r,"Código da Emenda"); year=campo(r,"Ano da Emenda")
    if not re.fullmatch(r"\d{12}",code) or not re.fullmatch(r"\d{4}",year) or code[:4]!=year:
        invalid+=1; continue
    key=tuple(campo(r,k) for k in ["Código da Emenda","Localidade de aplicação do recurso","Código Município IBGE","Código Função","Código Subfunção","Código Programa","Código Ação","Código Plano Orçamentário"])
    if key in seen:
        duplicates+=1
    seen.add(key)
    registros.append({"codigo":code,"ano":int(year),"tipo":campo(r,"Tipo de Emenda"),"autor":campo(r,"Nome do Autor da Emenda"),"codigoAutor":campo(r,"Código do Autor da Emenda"),"apoiamento":campo(r,"Possui Apoiador/Solicitante? "),"localidade":campo(r,"Localidade de aplicação do recurso"),"funcao":campo(r,"Nome Função"),"subfuncao":campo(r,"Nome Subfunção"),"programa":campo(r,"Nome Programa"),"acao":campo(r,"Nome Ação"),"plano":campo(r,"Nome Plano Orçamentário"),"classificacao":"|".join(key[3:]),"empenhado":cents(campo(r,"Valor Empenhado")),"liquidado":cents(campo(r,"Valor Liquidado")),"pago":cents(campo(r,"Valor Pago")),"restosInscritos":cents(campo(r,"Valor Restos A Pagar Inscritos")),"restosCancelados":cents(campo(r,"Valor Restos A Pagar Cancelados")),"restosPagos":cents(campo(r,"Valor Restos A Pagar Pagos"))})
assert registros and duplicates==0, f"Registros {len(registros)}, chaves repetidas {duplicates}"
codigos={r["codigo"] for r in registros}
def code_of(s):
    s=str(s or "").strip()
    return s if re.fullmatch(r"\d{12}",s) else re.sub(r"\D","",s) if re.fullmatch(r"[\d./ -]+",s) else ""
convenios=[]
for r in ler("EmendasParlamentares_Convenios.csv"):
    code=code_of(campo(r,"Código da Emenda"))
    if code not in codigos or not is_local(campo(r,"Localidade do gasto")): continue
    convenios.append({"codigo":code,"convenente":campo(r,"Convenente"),"numero":campo(r,"Número Convênio"),"data":campo(r,"Data Publicação Convênio"),"objeto":campo(r,"Objeto Convênio"),"valor":cents(campo(r,"Valor Convênio"))})
parcerias=[]
for r in ler("EmendasParlamentares_Parcerias.csv"):
    code=code_of(campo(r,"Emenda Parlamentar"))
    if code not in codigos or not is_local(campo(r,"Município")) or not is_pr(campo(r,"UF")): continue
    parcerias.append({"codigo":code,"recebedor":campo(r,"Beneficiário (Ente Recebedor)"),"repassador":campo(r,"Ente Repassador"),"numero":campo(r,"Código da Parceria"),"situacao":campo(r,"Situação da Parceria"),"objeto":campo(r,"Objeto"),"inicio":campo(r,"Início Período Execução"),"fim":campo(r,"Fim Período Execução"),"valor":cents(campo(r,"Valor (R$)"))})
planos=[]
for r in ler("EmendasParlamentares_PlanodeTrabalhoTransferenciasEspeciais.csv"):
    code=code_of(campo(r,"Emenda Parlamentar"))
    if code not in codigos or not is_pr(campo(r,"UF do Beneficiário")): continue
    if norm(campo(r,"Beneficiário")) not in {"MUNICIPIO DE LONDRINA","PREFEITURA MUNICIPAL DE LONDRINA","LONDRINA","PREFEITURA DE LONDRINA"}: continue
    planos.append({"codigo":code,"beneficiario":campo(r,"Beneficiário"),"programa":campo(r,"Programa do Plano de Trabalho"),"situacao":campo(r,"Situação do Plano de Trabalho"),"planoAcao":campo(r,"Plano de Ação"),"situacaoAcao":campo(r,"Situação do Plano de Ação"),"objeto":campo(r,"Detalhamento do Objeto"),"valor":cents(campo(r,"Valor"))})
# Não associar repasses a indivíduos; somente nomes oficiais de favorecidos institucionais com cidade e UF explícitas, sem números de documentos pessoais.
recebimentos=[]; tipos={}
for r in ler("EmendasParlamentares_PorFavorecido.csv"):
    code=code_of(campo(r,"Código da Emenda"))
    if code not in codigos or not is_local(campo(r,"Município Favorecido")) or not is_pr(campo(r,"UF Favorecido")): continue
    tipo=campo(r,"Tipo Favorecido"); tipos[tipo]=tipos.get(tipo,0)+1
    if norm(tipo) not in {"PESSOA JURIDICA","PJ","ORGAO PUBLICO","ENTIDADE PUBLICA"}: continue
    recebimentos.append({"codigo":code,"favorecido":campo(r,"Favorecido"),"competencia":campo(r,"Ano/Mês"),"tipo":tipo,"natureza":campo(r,"Natureza Jurídica"),"valor":cents(campo(r,"Valor Recebido"))})
# Registros de arquivos distintos permanecem separados; valores não são adicionados aos de execução da emenda.
def distinct(rows):
    return list({json.dumps(r,ensure_ascii=False,sort_keys=True):r for r in rows}.values())
meta={"municipio":"Londrina","uf":"PR","ibge":"4113700","coletadoEm":datetime.datetime.now(datetime.timezone.utc).isoformat(),"fonte":source,"linhasSemCodigoValido":invalid,"duplicatasChave":duplicates,"tiposFavorecidoLocal":tipos}
data={**meta,"registros":registros,"convenios":distinct(convenios),"parcerias":distinct(parcerias),"planosPix":distinct(planos),"recebimentos":recebimentos}
(OUT/"emendas-londrina.json").write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
print(json.dumps({**meta,"anos":{str(y):sum(r["ano"]==y for r in registros) for y in sorted({r["ano"] for r in registros})},"registros":len(registros),"emendas":len(codigos),"convenios":len(data["convenios"]),"parcerias":len(data["parcerias"]),"planosPix":len(data["planosPix"]),"recebimentos":len(recebimentos)},ensure_ascii=False))
