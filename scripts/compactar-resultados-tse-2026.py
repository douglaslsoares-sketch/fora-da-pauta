#!/usr/bin/env python3
"""Compacta os resultados revisados sem alterar o conteúdo eleitoral."""
import argparse
import collections
import hashlib
import json
import pathlib

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--evidencias",required=True)
    parser.add_argument("--base",help="Arquivo de candidaturas auditado")
    parser.add_argument("--base-sha",help="SHA do blob Git da base auditada")
    parser.add_argument("--saida",required=True)
    a=parser.parse_args()
    if bool(a.base)==bool(a.base_sha):
        parser.error("Escolha --base ou --base-sha")
    if a.base:
        b=pathlib.Path(a.base).read_bytes()
        sha=hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
    else:
        sha=a.base_sha
    if len(sha)!=40 or any(c not in "0123456789abcdef" for c in sha):
        raise ValueError("Identificador do blob Git inválido")
    origem=pathlib.Path(a.evidencias)
    read=lambda n:json.loads((origem/n).read_text(encoding="utf-8"))
    raw=read("resultados-2026.json")
    audit=read("auditoria-resultados-2026.json")
    revisao=sorted(x["id"] for x in read("identidades-em-revisao-2026.json"))
    resultados=raw["resultados"]
    if len(resultados)!=audit["resultadosAssociados"] or len(revisao)!=audit["identidadesEmRevisao"] or set(revisao)&set(resultados):
        raise ValueError("Dados de auditoria incompatíveis")
    grupos=collections.defaultdict(list)
    for id_,r in resultados.items():
        key=tuple(r[k] for k in ("turno","codigoTse","situacaoTse","geradoEmTse"))
        grupos[key].append(id_)
    snapshot={"versao":1,"baseGitBlobSha":sha,"fonteOficial":raw["fonteOficial"],
              "auditoria":audit,"idsEmRevisao":revisao,
              "grupos":[{"resultado":{"turno":t[0],"codigoTse":t[1],"situacaoTse":t[2],"geradoEmTse":t[3]},
                         "ids":sorted(ids)} for t,ids in sorted(grupos.items())]}
    pathlib.Path(a.saida).write_text(json.dumps(snapshot,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")

if __name__=="__main__":main()
