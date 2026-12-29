#!/usr/bin/env python3
"""Recorte somente leitura de votos nominais públicos, com vínculo conservador.
Não consulta dados pessoais privados, não modifica fichas, não presume posse futura."""
import collections, json, pathlib, re, sys, time, unicodedata, urllib.parse, urllib.request
from datetime import date
BASE="https://legis.senado.leg.br/dadosabertos"
ROOT=pathlib.Path("data/eleicoes/gerado")
OUT=pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True,exist_ok=True)
def read(name):
    return json.loads((ROOT/name).read_text(encoding="utf-8-sig"))
def norm(s):
    return " ".join("".join(c for c in unicodedata.normalize("NFD",s or "") if not unicodedata.combining(c)).upper().split())
def fetch(url,limit=12*1024*1024):
    req=urllib.request.Request(url,headers={"Accept":"application/json","User-Agent":"ForaDaPauta-piloto-votos/1.0"})
    with urllib.request.urlopen(req,timeout=25) as r:
        if urllib.parse.urlparse(r.geturl()).hostname!="legis.senado.leg.br":raise ValueError("Origem não autorizada")
        b=r.read(limit+1)
        if len(b)>limit:raise ValueError("Resposta excessiva")
        return json.loads(b)
def write(name,v):
    (OUT/name).write_text(json.dumps(v,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
eleitos=read("eleitos-2026.json")
base=read("candidaturas-2026.json")
rev=read("reconciliacao-2026.json")
por_id={p["id"]:p for p in base}
for c in rev["correcoes"]:
    for k,v in c["campos"].items():
        if por_id[c["id"]][k]!=v["baseVigente"]:raise ValueError("Base divergente")
        por_id[c["id"]][k]=v["fonteTse"]
for p in rev["novas"]:
    if p["id"] in por_id:raise ValueError("Id duplicado")
    por_id[p["id"]]=p
nomes=collections.Counter((norm(p["nomeCompleto"]),p["uf"]) for p in por_id.values())
revisao=set(read("resultados-2026-compactos.json")["idsEmRevisao"])-{c["id"] for c in rev["correcoes"]}
identidades=collections.defaultdict(list)
for i in read("identidades-politicas.json"):
    for p in i["candidaturas"]:
        if p["eleicao"]==2026:identidades[p["candidaturaId"]].append(i["situacaoIdentidade"])
lista=fetch(BASE+"/senador/lista/atual.json")["ListaParlamentarEmExercicio"]["Parlamentares"]["Parlamentar"]
senadores=collections.defaultdict(list)
for p in lista:
    i=p["IdentificacaoParlamentar"]
    chave=(norm(i.get("NomeCompletoParlamentar")),i.get("UfParlamentar") or p.get("Mandato",{}).get("UfParlamentar"))
    if chave[0] and chave[1]:senadores[chave].append(i)
vinculos=[]
for p in eleitos:
    chave=(norm(p["nomeCompleto"]),p["uf"])
    matches=senadores[chave]
    if nomes[chave]!=1 or len(matches)!=1 or p["id"] in revisao:continue
    if identidades.get(p["id"])!=["CONFIRMADA"]:continue
    i=matches[0]
    codigo=str(i["CodigoParlamentar"])
    if not re.fullmatch(r"[1-9][0-9]{0,9}",codigo):continue
    vinculos.append({"candidaturaId":p["id"],"nomeCivilTse":p["nomeCompleto"],"nomeCivilSenado":i["NomeCompletoParlamentar"],"nomeUrna":p["nomeUrna"],"uf":p["uf"],"cargoDisputado":p["cargo"],"codigoParlamentar":codigo,"criterio":"Nome civil completo e UF únicos nas duas bases; identidade política confirmada; ID oficial do Senado."})
if not 1<=len(vinculos)<=27:raise ValueError("Quantidade inesperada de vínculos")
if len({v["codigoParlamentar"] for v in vinculos})!=len(vinculos):raise ValueError("Vínculo parlamentar duplicado")
write("vinculos-senado-piloto.json",vinculos)
print("Vínculos únicos conservadores:",len(vinculos))
schema=fetch(BASE+"/v3/api-docs")
schemas=schema["components"]["schemas"]
roots={k:v for k,v in schemas.items() if "votacao" in k.lower() or "voto" in k.lower()}
write("senado-esquemas-votacao.json",roots)
fim="2026-12-28"
status=[]
for v in vinculos:
    code=v["codigoParlamentar"]
    url=BASE+"/votacao?"+urllib.parse.urlencode({"codigoParlamentar":code,"dataInicio":"2026-01-01","dataFim":fim,"v":2})
    try:
        data=fetch(url)
        if not isinstance(data,list):raise ValueError("Formato inesperado")
        # Resposta da API oficial de votações nominais; não inclui fichas de contato.
        write("senado-votos-"+code+".json",{"fonte":url,"vinculo":v,"dados":data})
        status.append({"codigo":code,"id":v["candidaturaId"],"sessoes":len(data),"sucesso":True})
        print(code,"sessões",len(data), "campos", list(data[0]) if data else [])
    except Exception as e:
        status.append({"codigo":code,"id":v["candidaturaId"],"sucesso":False,"erro":str(e)})
        print(code,"falha",str(e))
    time.sleep(0.35)
write("status-senado-piloto.json",status)
if not any(v["sucesso"] and v["sessoes"] for v in status): raise ValueError("Nenhum registro recuperado")
