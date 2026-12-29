"""Consulta pública somente leitura: índice por município do IBGE e detalhamento piloto CGU."""
from collections import defaultdict, Counter
from datetime import datetime, timezone
from decimal import Decimal
import csv
import hashlib
import io
import json
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen
import zipfile

CGU = "https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/emendas-parlamentares/EmendasParlamentares.zip"
IBGE = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios"
UF = dict(zip("11 12 13 14 15 16 17 21 22 23 24 25 26 27 28 29 31 32 33 35 41 42 43 50 51 52 53".split(),
              "RO AC AM RR PA AP TO MA PI CE RN PB PE AL SE BA MG ES RJ SP PR SC RS MS MT GO DF".split()))
# Um novo recorte em cada região, com dois municípios do Paraná.
PILOTOS = {"4106902", "4115200", "1302603", "2611606", "3550308", "5208707"}
CAMPOS_VALOR = ["Valor Empenhado", "Valor Liquidado", "Valor Pago", "Valor Restos A Pagar Pagos"]
CAMPOS_CLASSIFICACAO = ["Código da Emenda", "Ano da Emenda", "Tipo de Emenda", "Código do Autor da Emenda", "Código Município IBGE", "Código Função", "Código Subfunção", "Código Programa", "Código Ação", "Código Plano Orçamentário"]
MAX_BYTES = 100_000_000

def baixar(url):
    req = Request(url, headers={"User-Agent":"ForaDaPauta/1.0 (consulta de dados abertos)"})
    with urlopen(req, timeout=120) as resp:
        dados = resp.read(MAX_BYTES+1)
        if len(dados) > MAX_BYTES or not dados:
            raise ValueError("Fonte vazia ou maior que o limite")
        return dados, {"url":url,"bytes":len(dados),"lastModified":resp.headers.get("Last-Modified"),"sha256":hashlib.sha256(dados).hexdigest()}

def valor(v):
    v = v.strip()
    if v in ("", "Sem informação", "S/I", "-"):
        return None
    if not re.fullmatch(r"-?\d+(?:\.\d{3})*,\d{2}", v):
        raise ValueError(f"Formato monetário inesperado: {v!r}")
    return int(Decimal(v.replace(".","").replace(",","."))*100)

def chave(r):
    return tuple(r[c].strip() for c in CAMPOS_CLASSIFICACAO)

def codigo_valido(r):
    return bool(re.fullmatch(r"\d{12}",r["Código da Emenda"].strip()) and re.fullmatch(r"\d{4}",r["Ano da Emenda"].strip()) and r["Código da Emenda"][:4] == r["Ano da Emenda"].strip())

def soma(linhas, i):
    vs = [r["valores"][i] for r in linhas]
    if not vs or None in vs:
        return None
    total = sum(vs)
    if abs(total) > 9007199254740991:
        raise ValueError("Total fora do intervalo inteiro seguro")
    return total

def gerar(cgu, ibge, dst, fonte_cgu, fonte_ibge):
    municipios = {}
    for m in ibge:
        c = str(m["id"])
        if not re.fullmatch(r"\d{7}",c) or c[:2] not in UF or c in municipios or not m["nome"].strip():
            raise ValueError("Cadastro IBGE inesperado")
        municipios[c] = (m["nome"], UF[c[:2]])
    if not (5500 <= len(municipios) <= 5700) or set(u for _,u in municipios.values()) != set(UF.values()) or not PILOTOS <= municipios.keys() or "4113700" not in municipios:
        raise ValueError("Cadastro IBGE incompleto")
    por_municipio = defaultdict(dict)
    excluidos = Counter()
    sem_codigo = Counter()
    duplicadas = Counter()
    conflitantes = defaultdict(set)
    with zipfile.ZipFile(io.BytesIO(cgu)) as z:
        with z.open("EmendasParlamentares.csv") as f:
            linhas = csv.DictReader(io.TextIOWrapper(f,encoding="cp1252",newline=""),delimiter=";")
            requeridos=set(CAMPOS_CLASSIFICACAO+CAMPOS_VALOR+["Código UF IBGE","Nome do Autor da Emenda","Nome Função","Nome Subfunção","Nome Ação","Nome Programa","Nome Plano Orçamentário","Possui Apoiador/Solicitante? "])
            if not requeridos <= set(linhas.fieldnames or []):
                raise ValueError("Cabeçalho diferente do esperado")
            for r in linhas:
                excluidos["totalLidas"]+=1
                c = r["Código Município IBGE"].strip()
                if c not in municipios:
                    excluidos["semMunicipioIBGECorrespondente"]+=1
                    continue
                if r["Código UF IBGE"].strip() != c[:2]+"00000":
                    excluidos["ufDivergente"]+=1
                    continue
                if not codigo_valido(r):
                    sem_codigo[c]+=1
                    excluidos["semCodigoEmendaValido"]+=1
                    continue
                cod = r["Código da Emenda"].strip()
                item = {"codigo":cod,"ano":int(r["Ano da Emenda"]),"tipo":r["Tipo de Emenda"].strip(),
                        "autor":r["Nome do Autor da Emenda"].strip(),"funcao":r["Nome Função"].strip(),
                        "subfuncao":r["Nome Subfunção"].strip(),"acao":r["Nome Ação"].strip(),
                        "programa":r["Nome Programa"].strip(),"plano":r["Nome Plano Orçamentário"].strip(),
                        "apoiamento":r["Possui Apoiador/Solicitante? "].strip(),
                        "valores":[valor(r[k]) for k in CAMPOS_VALOR]}
                k=chave(r)
                prev=por_municipio[c].get(k)
                if k in conflitantes[c]:
                    excluidos["linhasConflitantes"]+=1
                elif prev is None:
                    por_municipio[c][k]=item
                elif prev==item:
                    duplicadas[c]+=1
                    excluidos["duplicatasIdenticas"]+=1
                else:
                    conflitantes[c].add(k)
                    del por_municipio[c][k]
                    excluidos["linhasConflitantes"]+=2
    dst.mkdir(parents=True,exist_ok=True)
    (dst/"detalhes").mkdir(exist_ok=True)
    por_uf=defaultdict(list)
    codigos=set()
    for c,(nome,uf) in sorted(municipios.items()):
        linhas=list(por_municipio[c].values())
        linhas.sort(key=lambda x:(-x["ano"],x["codigo"],x["funcao"],x["acao"]))
        cs={r["codigo"] for r in linhas}
        codigos.update(cs)
        anos=[r["ano"] for r in linhas]
        # Estrutura compacta para carregar só uma UF de cada vez.
        por_uf[uf].append([c,nome,len(cs),len(linhas),sem_codigo[c],min(anos) if anos else None,max(anos) if anos else None,
                           *[soma(linhas,i) for i in range(4)],len(conflitantes[c])])
        if c in PILOTOS:
            escrever(dst/"detalhes"/f"{c}.json",{"ibge":c,"municipio":nome,"uf":uf,"fonteCGU":fonte_cgu["sha256"],"registros":linhas})
    estados=[]
    for uf, cidades in sorted(por_uf.items()):
        cidades.sort(key=lambda x:x[1])
        escrever(dst/f"{uf}.json",{"uf":uf,"fonteCGU":fonte_cgu["sha256"],"municipios":cidades})
        estados.append({"uf":uf,"municipios":len(cidades),"comRegistros":sum(x[3]>0 for x in cidades),"linhas":sum(x[3] for x in cidades)})
    resumo={"coletadoEm":datetime.now(timezone.utc).isoformat(),"fonteCGU":fonte_cgu,"fonteIBGE":fonte_ibge,
            "estados":estados,"municipios":len(municipios),"municipiosComRegistros":sum(e["comRegistros"] for e in estados),
            "linhasValidas":sum(e["linhas"] for e in estados),"codigosUnicos":len(codigos),"exclusoes":dict(excluidos),
            "pilotos":[{"ibge":c,"nome":municipios[c][0],"uf":municipios[c][1]} for c in sorted(PILOTOS)]}
    assert resumo["linhasValidas"]+sum(v for k,v in excluidos.items() if k!="totalLidas")==excluidos["totalLidas"],resumo
    escrever(dst/"resumo.json",resumo)
    return resumo

def escrever(p, obj):
    p.write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")

if __name__=="__main__":
    cgu, fonte = baixar(CGU)
    ibge, ref = baixar(IBGE)
    print(json.dumps(gerar(cgu,json.loads(ibge),Path(sys.argv[1]),fonte,ref),ensure_ascii=False,indent=2))
