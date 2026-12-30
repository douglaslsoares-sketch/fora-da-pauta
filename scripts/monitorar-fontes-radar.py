#!/usr/bin/env python3
"""Sondagem de atualização das bases do radar, sem publicar e sem baixar ZIPs grandes."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import hashlib
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

ROOT = Path(__file__).resolve().parents[1]
CGU = "https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/emendas-parlamentares/EmendasParlamentares.zip"
IBGE = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios"
TRANSF = "https://api-publica.transferegov.gestao.gov.br/downloads/dadosgov/"
OBRAS = "https://api-publica.obrasgov.gestao.gov.br/obras/data-atualizacao"
HOSTS = {urlsplit(u).hostname for u in (CGU, IBGE, TRANSF, OBRAS)}
SEM_MUDANCA = {"mesmo_hash", "sem_indicio_de_mudanca"}
AGENTE = "ForaDaPauta-monitoramento-dados-publicos/1.0"
def require(ok, detalhe):
    if not ok:
        raise ValueError(detalhe)
class RedirectSeguro(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlsplit(newurl).scheme != "https" or urlsplit(newurl).hostname != urlsplit(req.full_url).hostname:
            raise ValueError("Redirecionamento fora da fonte")
        return super().redirect_request(req, fp, code, msg, headers, newurl)
def abrir(url, metodo):
    u=urlsplit(url)
    require(u.scheme=="https" and u.hostname in HOSTS and not u.username and not u.password and not u.port, "Fonte inesperada")
    return build_opener(RedirectSeguro()).open(Request(url, method=metodo, headers={"User-Agent": AGENTE, "Accept-Encoding":"identity"}), timeout=25)
def data_http(s):
    try:
        d=parsedate_to_datetime(s)
        return d.astimezone(timezone.utc).isoformat() if d.tzinfo else None
    except (TypeError, ValueError, OverflowError):
        return None
def tamanho(s):
    try:
        n=int(s)
        return n if n>0 else None
    except (TypeError, ValueError):
        return None
def comparar_head(base, headers):
    antigo=data_http(base.get("lastModified"))
    atual=data_http(headers.get("Last-Modified"))
    a=tamanho(base.get("bytes")); b=tamanho(headers.get("Content-Length"))
    comparacao=(antigo is not None and atual is not None, a is not None and b is not None)
    if (comparacao[0] and antigo!=atual) or (comparacao[1] and a!=b):
        estado="mudanca_indicada"
    elif all(comparacao):
        estado="sem_indicio_de_mudanca"
    else:
        estado="inconclusivo"
    return {"estado":estado,"atualizacaoPublicada":antigo,"atualizacaoInformada":atual,"bytesPublicados":a,"bytesInformados":b,"metodo":"HEAD (não verifica o hash)"}
def ler_limitado(url, limite):
    with abrir(url,"GET") as r:
        data=r.read(limite+1)
        require(0<len(data)<=limite,"Resposta vazia ou excessiva")
        return data
def consultar(item):
    nome,url,modo,base=item
    info={"fonte":nome,"url":url}
    try:
        if modo=="head":
            with abrir(url,"HEAD") as r:
                require(200<=r.status<300,"HTTP não concluído")
                return {**info,**comparar_head(base,r.headers)}
        if modo=="hash":
            raw=ler_limitado(url,5_000_000)
            atual=hashlib.sha256(raw).hexdigest()
            require(isinstance(json.loads(raw),list),"Cadastro territorial inesperado")
            return {**info,"estado":"mesmo_hash" if atual==base["sha256"] else "mudanca_indicada","metodo":"GET limitado + SHA-256","shaPublicado":base["sha256"],"shaInformado":atual}
        current=json.loads(ler_limitado(url,100_000)).get("data_ultima_atualizacao")
        def valida(s):
            return isinstance(s,str) and datetime.fromisoformat(s.replace("Z","+00:00"))
        require(valida(current) and valida(base["atualizacao"]),"Data Obrasgov inválida")
        return {**info,"estado":"sem_indicio_de_mudanca" if current==base["atualizacao"] else "mudanca_indicada","metodo":"GET data de atualização declarada","atualizacaoPublicada":base["atualizacao"],"atualizacaoInformada":current}
    except HTTPError as e:
        return {**info,"estado":"indisponivel","erro":"HTTP "+str(e.code)}
    except Exception as e:
        # Não registrar resposta bruta, credencial, conteúdo de arquivo nem exceção da fonte.
        return {**info,"estado":"indisponivel","erro":type(e).__name__}
def fontes(root):
    def load(p):return json.loads((root/p).read_text(encoding="utf-8"))
    d=Path("data/eleicoes/gerado")
    rast=load(d/"resumo-rastreamento-nacional.json"); idx=load(d/"resumo-emendas-territorio.json")
    med=load(d/"medicoes-nacionais.json"); obras=load("public/dados/politicos/obrasgov-nacional.json")
    links=obras["fontesTransferegov"]
    return [
        ("CGU — emendas",CGU,"head",rast["fonteCGU"]),
        ("IBGE — municípios",IBGE,"hash",idx["fonteIBGE"]),
        ("Transferegov — convênios",TRANSF+"siconv_convenio.zip","head",rast["fonteConvenios"]),
        ("Transferegov — pagamentos",TRANSF+"siconv_pagamento.zip","head",rast["fontePagamentos"]),
        ("Transferegov — medições",TRANSF+"siconv_resumo_fisico_financeiro.zip","head",med["fonteMedicoes"]),
        ("Transferegov — vínculos CIPI",TRANSF+"siconv_contrato_cipi.zip","head",links["contratoCipi"]),
        ("Transferegov — contratos",TRANSF+"siconv_contrato.zip","head",links["contratos"]),
        ("Transferegov — licitações",TRANSF+"siconv_licitacao.zip","head",links["licitacoes"]),
        ("Obrasgov — atualização",OBRAS,"data",obras["fonteObrasgov"]),
    ]
def sondar(root, consulta=consultar):
    with ThreadPoolExecutor(max_workers=3) as pool:
        rows=list(pool.map(consulta,fontes(root)))
    return {"consultadoEm":datetime.now(timezone.utc).isoformat(),"fontes":rows,"necessitaColeta":any(x["estado"] not in SEM_MUDANCA for x in rows),"publicacao":False}
def resumo(report):
    lines=["## Monitor de fontes do radar","",
      "Checagem de metadados: HEAD não comprova identidade dos arquivos. Ausência de mudança indicada não garante que o conteúdo é o mesmo.","",
      "| Fonte | Resultado | Data publicada | Data informada |","|---|---|---|---|"]
    for r in report["fontes"]:
        lines.append("| "+ " | ".join(str(x or "—").replace("|"," ") for x in [r["fonte"],r["estado"],r.get("atualizacaoPublicada"),r.get("atualizacaoInformada")])+" |")
    lines.extend(["","Coleta recomendada: **"+("sim" if report["necessitaColeta"] else "não indicada pelos metadados")+"**. Nenhuma alteração em produção."])
    return "\n".join(lines)+"\n"
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--raiz",type=Path,default=ROOT);p.add_argument("--saida",type=Path,required=True);p.add_argument("--summary",type=Path);a=p.parse_args()
    r=sondar(a.raiz)
    a.saida.parent.mkdir(parents=True,exist_ok=True)
    a.saida.write_text(json.dumps(r,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("MONITOR_RADAR="+json.dumps(r,ensure_ascii=False,separators=(",",":")))
    if a.summary:
        with a.summary.open("a",encoding="utf-8") as f:f.write(resumo(r))
if __name__=="__main__":main()
