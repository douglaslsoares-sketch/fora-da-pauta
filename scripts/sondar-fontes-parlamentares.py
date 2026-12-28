#!/usr/bin/env python3
"""Consulta limitada e somente de leitura de fontes oficiais. Não vincula dados a pessoas."""
import json, pathlib, sys, urllib.request, urllib.error, urllib.parse
from datetime import datetime
ROOT="https://legis.senado.leg.br/dadosabertos"
OUT=pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True,exist_ok=True)
def consultar(url, max_bytes=8*1024*1024):
    req=urllib.request.Request(url, headers={"Accept":"application/json, text/plain, */*","User-Agent":"ForaDaPauta-auditoria-parlamentar/1.0"})
    with urllib.request.urlopen(req,timeout=20) as resp:
        if urllib.parse.urlparse(resp.geturl()).hostname != urllib.parse.urlparse(url).hostname:
            raise ValueError("Redirecionamento fora da origem")
        b=resp.read(max_bytes+1)
        if len(b)>max_bytes: raise ValueError("Resposta acima do limite")
        try: return json.loads(b)
        except (json.JSONDecodeError, UnicodeError): return b.decode("utf-8",errors="replace")
def sondar(nome,url,mostrar=False):
    try:
        d=consultar(url)
        print(nome,"OK", type(d).__name__, list(d)[:12] if isinstance(d,dict) else len(d))
        if mostrar: print(str(d)[:1500])
        return d
    except Exception as e: print(nome,"FALHA",str(e));return None
# Apenas catálogos e metadados de interesse público; não guardar contatos ou outros campos.
lista=sondar("Senado lista atual",ROOT+"/senador/lista/atual.json")
if isinstance(lista,dict):
    ps=lista.get("ListaParlamentarEmExercicio",{}).get("Parlamentares",{}).get("Parlamentar",[])
    out=[]
    for p in ps:
        i=p.get("IdentificacaoParlamentar",{})
        out.append({k:i.get(k) for k in ["CodigoParlamentar","NomeParlamentar","NomeCompletoParlamentar","UfParlamentar"]})
    (OUT/"senado-lista-publica.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
    print("Senadores listados",len(out))
# Consulta ao Swagger publicado; armazenar apenas amostra dos caminhos relevantes.
for suffix in ["/api-docs/swagger-ui/swagger-initializer.js","/api-docs/v3/api-docs","/api-docs/v3/api-docs/swagger-config","/v3/api-docs","/api-docs"]:
    d=sondar("Documentação "+suffix,ROOT+suffix,mostrar=True)
    if isinstance(d,dict) and isinstance(d.get("paths"),dict):
        paths={p:v for p,v in d["paths"].items() if any(s in p.lower() for s in ["/votacao","/senador","/autoria"])}
        (OUT/"senado-api-rotas.json").write_text(json.dumps({"paths":paths},ensure_ascii=False),encoding="utf-8")
        break
# Endpoint estadual documentado (disponibilidade HTTPS; não usar HTTP como alternativa).
d=sondar("ALEP catálogo de campos","https://webservices.assembleia.pr.leg.br/api/public/proposicao/campos")
if isinstance(d,dict): (OUT/"alep-campos.json").write_text(json.dumps(d,ensure_ascii=False),encoding="utf-8")
