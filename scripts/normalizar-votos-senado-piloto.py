#!/usr/bin/env python3
"""Converte exclusivamente votos públicos explícitos em fichas auditáveis."""
import argparse, collections, datetime, json, pathlib, re, unicodedata, urllib.parse
ROOT="https://legis.senado.leg.br/dadosabertos"
def norm(s):
    return " ".join("".join(c for c in unicodedata.normalize("NFD",s or "") if not unicodedata.combining(c)).upper().split())
def converter(d,verificado):
    v=d["vinculo"];code=v["codigoParlamentar"];pid=v["candidaturaId"]
    if not re.fullmatch(r"[1-9]\d{0,9}",code) or not re.fullmatch(r"\d{8,20}",pid):raise ValueError("Identificador inválido")
    if norm(v["nomeCivilSenado"])!=norm(v["nomeCivilTse"]):raise ValueError("Identidade divergente")
    u=urllib.parse.urlparse(d["fonte"]); q=urllib.parse.parse_qs(u.query)
    if u.scheme!="https" or u.hostname!="legis.senado.leg.br" or u.path!="/dadosabertos/votacao" or q.get("codigoParlamentar")!=[code] or q.get("v")!=["2"]:raise ValueError("Fonte do recorte incompatível")
    votos=[];seen=set();ignorados=collections.Counter()
    for sessao in d["dados"]:
        codigo=str(sessao["codigoSessaoVotacao"])
        if not re.fullmatch(r"[1-9]\d*",codigo) or codigo in seen:raise ValueError("Código de votação ausente ou duplicado")
        seen.add(codigo)
        if sessao.get("votacaoSecreta")!="N":
            ignorados["secreta_ou_indefinida"]+=1;continue
        vv=sessao.get("votos") or []
        if len(vv)!=1 or str(vv[0].get("codigoParlamentar"))!=code or vv[0].get("siglaUFParlamentar")!=v["uf"]:
            raise ValueError("Voto individual sem correspondência inequívoca")
        voto=vv[0].get("siglaVotoParlamentar")
        # Ausência, licença, missão e códigos de presença não são votos nem posição.
        if voto not in {"Sim","Não","Abstenção"}:
            ignorados["sem_voto_explicito"]+=1;continue
        dia=sessao["dataSessao"]
        if datetime.date.fromisoformat(dia).isoformat()!=dia or not ("2026-01-01"<=dia<=verificado):raise ValueError("Data fora do recorte")
        if sessao.get("casaSessao")!="SF":raise ValueError("Casa não esperada")
        idsessao=str(sessao["codigoSessao"])
        if not re.fullmatch(r"[1-9]\d*",idsessao):raise ValueError("Sessão inválida")
        descricao=sessao.get("descricaoVotacao")
        if not isinstance(descricao,str) or not descricao.strip():raise ValueError("Votação sem descrição")
        contexto=sessao.get("ementa")
        if isinstance(contexto,str) and contexto.strip():descricao+=" Ementa informada na fonte: "+contexto.strip()
        fonte=ROOT+"/votacao?"+urllib.parse.urlencode({"codigoSessao":idsessao,"codigoParlamentar":code,"v":2})
        votos.append({"votacaoId":"senado:"+codigo,"data":dia,"voto":voto,"descricao":descricao,
            "fonte":{"titulo":"Senado Federal — votação nominal, código "+codigo,"url":fonte}})
    votos.sort(key=lambda v:(v["data"],v["votacaoId"]),reverse=True)
    vinculo={**v,"verificadoEm":verificado,"fonteVinculo":ROOT+"/senador/lista/atual.json","fonteRecorte":d["fonte"]}
    return {"candidaturaId":pid,"atualizadoEm":verificado,"vinculoSenado":vinculo,"totalVotacoes":len(votos),"totalProposicoes":0,"votacoes":votos,"proposicoes":[]},ignorados
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--evidencias",required=True);parser.add_argument("--saida",required=True);parser.add_argument("--verificado",required=True)
    a=parser.parse_args();src=pathlib.Path(a.evidencias);out=pathlib.Path(a.saida);out.mkdir(parents=True,exist_ok=True)
    totais=collections.Counter();ids=set()
    for f in sorted(src.glob("senado-votos-*.json")):
        d=json.loads(f.read_text(encoding="utf-8"));r,ign=converter(d,a.verificado)
        if r["candidaturaId"] in ids:raise ValueError("Candidatura duplicada")
        ids.add(r["candidaturaId"]);totais.update(ign)
        if not r["votacoes"]:continue
        totais["votos"]+=len(r["votacoes"]);totais["fichas"]+=1
        (out/(r["candidaturaId"]+".json")).write_text(json.dumps(r,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print(dict(totais))
if __name__=="__main__":main()
