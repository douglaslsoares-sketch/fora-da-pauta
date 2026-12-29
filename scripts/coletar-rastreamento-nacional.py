"""Auditoria nacional: vínculos exatos CGU/IBGE, cadastro e pagamentos Transferegov.
Saídas públicas sem identificadores pessoais; nenhum rateio de instrumento por emenda.
"""
import base64, codecs, csv, gzip, hashlib, importlib.util, io, json, re, tempfile, unicodedata, zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from urllib.request import Request, urlopen

root=Path(__file__).resolve().parents[1]
base=root/"public/dados/politicos/emendas-territorio"
resumo=json.loads((root/"data/eleicoes/gerado/resumo-emendas-territorio.json").read_text())
spec=importlib.util.spec_from_file_location("territorio",root/"scripts/coletar-emendas-territorio.py")
t=importlib.util.module_from_spec(spec);spec.loader.exec_module(t)
out=root/"rastreamento-nacional";out.mkdir(exist_ok=True)
csv.field_size_limit(8_000_000)
def norm(s):return " ".join("".join(c for c in unicodedata.normalize("NFD",s) if not unicodedata.combining(c)).upper().split())
def s(r,k):return str(r.get(k) or "").strip()
def jsonbytes(x):return json.dumps(x,ensure_ascii=False,separators=(",",":")).encode()
def money(v):
    if not v:return None
    if not re.fullmatch(r"-?\d+(?:[,.]\d{1,2})?",v):raise ValueError("Valor Transferegov inesperado: "+repr(v))
    x=Decimal(v.replace(",","."))*100
    assert x==x.to_integral_value() and abs(x)<2**53
    return int(x)
def sum_or_none(values):
    if not values or None in values:return None
    x=sum(values);assert abs(x)<2**53
    return x
def cgu_money(v):
    try:return t.valor(v)
    except ValueError:
        # Não converte formatos desconhecidos em zero.
        return None
def csv_rows(z,filename,required):
    with z.open(filename) as f:
        reader=csv.DictReader(io.TextIOWrapper(f,encoding="cp1252",newline=""),delimiter=";")
        assert set(required)<=set(reader.fieldnames or []),filename
        yield from reader
def transfere(name,limit,expanded):
    url="https://api-publica.transferegov.gestao.gov.br/downloads/dadosgov/"+name+".zip"
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp)/"dados.zip";h=hashlib.sha256();size=0
        with urlopen(Request(url,headers={"User-Agent":"ForaDaPauta-validacao-dados-publicos/1.0"}),timeout=120) as resp,p.open("wb") as f:
            meta={"url":resp.url,"lastModified":resp.headers.get("Last-Modified")}
            while chunk:=resp.read(1024*1024):
                size+=len(chunk)
                if size>limit:raise ValueError("Limite de download")
                h.update(chunk);f.write(chunk)
        meta.update(bytes=size,sha256=h.hexdigest())
        with zipfile.ZipFile(p) as z:
            files=[x for x in z.infolist() if x.filename.lower().endswith(".csv")]
            assert len(files)==1 and files[0].file_size<expanded
            with z.open(files[0]) as b:
                try:codecs.getincrementaldecoder("utf-8")().decode(b.peek(8192),final=False);enc="utf-8-sig"
                except UnicodeDecodeError:enc="latin-1"
                yield meta,csv.DictReader(io.TextIOWrapper(b,encoding=enc,newline=""),delimiter=";")
UFN=dict(zip("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(),"ACRE|ALAGOAS|AMAPA|AMAZONAS|BAHIA|CEARA|DISTRITO FEDERAL|ESPIRITO SANTO|GOIAS|MARANHAO|MATO GROSSO|MATO GROSSO DO SUL|MINAS GERAIS|PARA|PARAIBA|PARANA|PERNAMBUCO|PIAUI|RIO DE JANEIRO|RIO GRANDE DO NORTE|RIO GRANDE DO SUL|RONDONIA|RORAIMA|SANTA CATARINA|SAO PAULO|SERGIPE|TOCANTINS".split("|")))
ufmap={**{x:x for x in UFN},**{v:k for k,v in UFN.items()}}
index={};byname=defaultdict(list);byuf={}
for e in resumo["estados"]:
    uf=e["uf"];d=json.loads((base/(uf+".json")).read_text())
    assert d["fonteCGU"]==resumo["fonteCGU"]["sha256"] and d["uf"]==uf
    byuf[uf]=[r[0] for r in d["municipios"]]
    for r in d["municipios"]:index[r[0]]=r;byname[(norm(r[1]),uf)].append(r[0])
def place(name,uf):
    ids=byname.get((norm(name),ufmap.get(norm(uf),"")),[])
    return ids[0] if len(ids)==1 else None
def loc(value):
    a=value.rsplit(" - ",1)
    return place(*a) if len(a)==2 else None
cgu,source=t.baixar(t.CGU)
assert source["sha256"]==resumo["fonteCGU"]["sha256"],"CGU mudou: atualizar índice e detalhes no mesmo instantâneo"
classif=defaultdict(dict);conflict=defaultdict(set);stats=Counter()
with zipfile.ZipFile(io.BytesIO(cgu)) as z:
    req=t.CAMPOS_CLASSIFICACAO+t.CAMPOS_VALOR+["Código UF IBGE","Nome do Autor da Emenda","Nome Função","Nome Subfunção","Nome Ação","Nome Programa","Nome Plano Orçamentário","Possui Apoiador/Solicitante? "]
    for r in csv_rows(z,"EmendasParlamentares.csv",req):
        c=s(r,"Código Município IBGE")
        if c not in index or s(r,"Código UF IBGE")!=c[:2]+"00000" or not t.codigo_valido(r):continue
        item={"codigo":s(r,"Código da Emenda"),"ano":int(r["Ano da Emenda"]),"tipo":s(r,"Tipo de Emenda"),"autor":s(r,"Nome do Autor da Emenda"),"funcao":s(r,"Nome Função"),"subfuncao":s(r,"Nome Subfunção"),"acao":s(r,"Nome Ação"),"programa":s(r,"Nome Programa"),"plano":s(r,"Nome Plano Orçamentário"),"apoiamento":s(r,"Possui Apoiador/Solicitante? "),"valores":[t.valor(r[k]) for k in t.CAMPOS_VALOR]}
        k=t.chave(r)
        if k in conflict[c]:continue
        if k in classif[c] and classif[c][k]!=item:
            del classif[c][k];conflict[c].add(k)
        else:classif[c][k]=item
    records={c:sorted(classif[c].values(),key=lambda x:(-x["ano"],x["codigo"],x["funcao"],x["acao"])) for c in index}
    codes={c:{r["codigo"] for r in rows} for c,rows in records.items()}
    for c,rs in records.items():
        r=index[c]
        assert len(rs)==r[3] and len(codes[c])==r[2] and [t.soma(rs,i) for i in range(4)]==r[7:11] and len(conflict[c])==r[11],c
    links=defaultdict(dict);receipts=defaultdict(list);partnerships=defaultdict(dict)
    for r in csv_rows(z,"EmendasParlamentares_Convenios.csv",["Código da Emenda","Localidade do gasto","Número Convênio","Objeto Convênio","Valor Convênio"]):
        stats["conveniosLidos"]+=1
        c=loc(s(r,"Localidade do gasto"));cod=s(r,"Código da Emenda");num=s(r,"Número Convênio")
        if not c or cod not in codes[c] or not re.fullmatch(r"\d{5,12}",num):continue
        item={"codigo":cod,"numero":num,"objeto":s(r,"Objeto Convênio"),"valor":cgu_money(s(r,"Valor Convênio"))}
        k=(cod,num)
        if k in links[c] and links[c][k]!=item: # múltiplas classificações: preserve conflito sem escolher valor
            links[c][k]={"codigo":cod,"numero":num,"objeto":"","valor":None,"conflito":True}
        elif k not in links[c]:links[c][k]=item
    for r in csv_rows(z,"EmendasParlamentares_PorFavorecido.csv",["Código da Emenda","Tipo Favorecido","UF Favorecido","Município Favorecido","Favorecido","Ano/Mês","Valor Recebido","Natureza Jurídica"]):
        stats["recebimentosLidos"]+=1
        c=place(s(r,"Município Favorecido"),s(r,"UF Favorecido"));cod=s(r,"Código da Emenda")
        if not c or cod not in codes[c]:continue
        if norm(s(r,"Tipo Favorecido"))!="PESSOA JURIDICA":
            stats["recebimentosNaoPJExcluidos"]+=1;continue
        receipts[c].append({"codigo":cod,"favorecido":s(r,"Favorecido"),"competencia":s(r,"Ano/Mês"),"natureza":s(r,"Natureza Jurídica"),"valor":cgu_money(s(r,"Valor Recebido"))})
    for r in csv_rows(z,"EmendasParlamentares_Parcerias.csv",["Emenda Parlamentar","Código da Parceria","Município","UF","Situação da Parceria","Beneficiário (Ente Recebedor)","CNPJ Beneficiário (Ente Recebedor)","Objeto","Valor (R$)"]):
        stats["parceriasLidas"]+=1
        c=place(s(r,"Município"),s(r,"UF"));cod=s(r,"Emenda Parlamentar");num=s(r,"Código da Parceria")
        if not c or cod not in codes[c] or not num:continue
        entity=re.sub(r"\D","",s(r,"CNPJ Beneficiário (Ente Recebedor)"))
        item={"codigo":cod,"numero":num,"recebedor":s(r,"Beneficiário (Ente Recebedor)") if len(entity)==14 else "", "situacao":s(r,"Situação da Parceria"),"objeto":s(r,"Objeto"),"valor":cgu_money(s(r,"Valor (R$)"))}
        k=(cod,num)
        if k in partnerships[c] and partnerships[c][k]!=item:
            partnerships[c][k]={"codigo":cod,"numero":num,"recebedor":"","situacao":"","objeto":"","valor":None,"conflito":True}
        elif k not in partnerships[c]:partnerships[c][k]=item
nums={x["numero"] for d in links.values() for x in d.values()}
assert len(nums)>14 and receipts and partnerships
convenios={};div=set()
fields={"repasse":"VL_REPASSE_CONV","desembolsado":"VL_DESEMBOLSADO_CONV","saldo":"VL_SALDO_CONTA","contrapartidaIngressada":"VL_INGRESSO_CONTRAPARTIDA","rendimentos":"VL_RENDIMENTO_APLICACAO","global":"VL_GLOBAL_CONV"}
for meta,rows in transfere("siconv_convenio",40_000_000,200_000_000):
    fc=meta
    assert set(["NR_CONVENIO","SIT_CONVENIO","DIA_FIM_VIGENC_CONV",*fields.values()])<=set(rows.fieldnames or [])
    for r in rows:
        num=s(r,"NR_CONVENIO")
        if num not in nums:continue
        item={"situacao":s(r,"SIT_CONVENIO"),"fim":s(r,"DIA_FIM_VIGENC_CONV"),**{k:money(s(r,v)) for k,v in fields.items()}}
        if num in div:continue
        if num in convenios and convenios[num]!=item:
            del convenios[num];div.add(num)
        else:convenios[num]=item
assert convenios
print("Vínculos validados:",len(nums),"cadastros:",len(convenios),flush=True)
# Mantém identificador de movimento apenas na memória; valores por categorias não são extrato conciliado.
movs=defaultdict(dict);bad=defaultdict(set);missing=Counter();fp=None
for meta,rows in transfere("siconv_pagamento",450_000_000,4_500_000_000):
    fp=meta
    cols=["NR_CONVENIO","NR_MOV_FIN","VL_PAGO","DESC_DL","TP_MOV_FINANCEIRA","DATA_PAG","ID_DL","NR_DL","IDENTIF_FORNECEDOR"]
    assert set(cols)<=set(rows.fieldnames or [])
    for r in rows:
        stats["pagamentosLidos"]+=1
        num=s(r,"NR_CONVENIO")
        if num not in convenios:continue
        mov=s(r,"NR_MOV_FIN")
        if not mov:missing[num]+=1;continue
        if mov in bad[num]:continue
        doc=s(r,"DESC_DL")
        kind="fiscais" if doc in ("NOTA FISCAL","INVOICE - DOCUMENTO FISCAL DE IMPORTAÇÃO(Inscrição Genérica-IG)") else "intermediarios" if doc=="OBTV PARA O CONVENENTE" else "outros"
        item=(kind,money(s(r,"VL_PAGO")),hashlib.sha256(jsonbytes([s(r,k) for k in cols])).digest())
        if mov in movs[num] and movs[num][mov]!=item:
            del movs[num][mov];bad[num].add(mov)
        elif mov not in movs[num]:movs[num][mov]=item
for num,inst in convenios.items():
    groups=defaultdict(list)
    for kind,v,_ in movs[num].values():groups[kind].append(v)
    inst["pagamentos"]={"registros":len(movs[num]),"conflitos":len(bad[num]),"semMovimento":missing[num],**{k:{"registros":len(groups[k]),"valor":sum_or_none(groups[k])} for k in ("fiscais","intermediarios","outros")}}
# Verifica o mesmo recorte londrinense já auditado, quando os arquivos são idênticos.
lond=json.loads((root/"data/eleicoes/gerado/emendas-londrina.json").read_text())
assert lond["fonte"]["sha256"]==source["sha256"]
assert {x["numero"] for x in links["4113700"].values()}=={x["numero"] for x in lond["convenios"]}
assert len(receipts["4113700"])==len(lond["recebimentos"])
assert {x["numero"] for x in partnerships["4113700"].values()}=={x["numero"] for x in lond["parcerias"]}
manifest={}
for uf,ids in byuf.items():
    cities={c:{"registros":records[c],"convenios":list(links[c].values()),"recebimentos":receipts[c],"parcerias":list(partnerships[c].values())} for c in ids if records[c]}
    ns={x["numero"] for c in cities.values() for x in c["convenios"]}
    pack={"uf":uf,"fonteCGU":source["sha256"],"municipios":cities,"instrumentos":{n:convenios[n] for n in sorted(ns) if n in convenios}}
    raw=jsonbytes(pack);payload=base64.b64encode(gzip.compress(raw,compresslevel=9,mtime=0))
    (out/(uf+".b64")).write_bytes(payload)
    manifest[uf]={"sha256":hashlib.sha256(raw).hexdigest(),"bytes":len(payload),"municipios":len(cities),"linhas":sum(len(c["registros"]) for c in cities.values())}
result={"coletadoEm":datetime.now(timezone.utc).isoformat(),"fonteCGU":source,"fonteConvenios":fc,"fontePagamentos":fp,"municipios":sum(len(x)>0 for x in records.values()),"linhas":sum(len(x) for x in records.values()),"vinculosConvenios":sum(len(x) for x in links.values()),"municipiosComConvenios":sum(bool(x) for x in links.values()),"instrumentos":len(nums),"cadastros":len(convenios),"cadastrosConflitantes":len(div),"saldosPositivos":sum((x["saldo"] or 0)>0 for x in convenios.values()),"instrumentosComPagamentos":sum(x["pagamentos"]["registros"]>0 for x in convenios.values()),"movimentos":sum(len(x) for x in movs.values()),"recebimentos":sum(len(x) for x in receipts.values()),"municipiosComRecebimentos":sum(bool(x) for x in receipts.values()),"parcerias":sum(len(x) for x in partnerships.values()),"municipiosComParcerias":sum(bool(x) for x in partnerships.values()),"contagensFonte":dict(stats),"arquivos":manifest}
(out/"resumo.json").write_bytes(jsonbytes(result))
print(json.dumps(result,ensure_ascii=False),flush=True)
