#!/usr/bin/env python3
"""Prepara apenas um candidato isolado; nunca altera checkout, Git ou site."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from datetime import datetime, timezone

ROOT=Path(__file__).resolve().parents[1]
DATA=Path("data/eleicoes/gerado")
PUB=Path("public/dados/politicos")
SCRIPTS=("coletar-emendas-territorio.py","coletar-emendas-londrina.py","coletar-rastreamento-nacional.py","validar-rastreamento-nacional.py","coletar-medicoes-nacionais.py","sondar-obrasgov.py")
def ler(p):return json.loads(p.read_text(encoding="utf-8"))
def require(c,m):
    if not c:raise ValueError(m)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def gravar(p,obj):p.write_text(json.dumps(obj,ensure_ascii=False,indent=2,allow_nan=False)+"\n",encoding="utf-8")
def copiar(a,b):
    b.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(a,b)
def executar(stage,report,nome,script,*args):
    # Logs de coletores podem conter linhas brutas se um assert de esquema falhar.
    # Não encaminhá-los ao log público nem ao artefato.
    print("ETAPA "+nome,flush=True)
    with open(os.devnull,"wb") as log:
        p=subprocess.run([sys.executable,str(stage/"scripts"/script),*map(str,args)],cwd=stage,stdout=log,stderr=log,timeout=720,check=False)
    report["etapas"].append({"etapa":nome,"codigo":p.returncode})
    require(p.returncode==0,"Etapa bloqueada: "+nome)
def validar_medicoes(stage):
    rast=ler(stage/DATA/"resumo-rastreamento-nacional.json"); med=ler(stage/DATA/"medicoes-nacionais.json")
    require(med["fonteCGU"]==rast["fonteCGU"]["sha256"] and med["fonteConvenios"]["sha256"]==rast["fonteConvenios"]["sha256"],"Medições incompatíveis")
    cov=med["cobertura"];require(0<len(med["instrumentos"])==cov["instrumentosComMedicao"]<=cov["vinculosPropostaUnivocos"]<=cov["instrumentosElegiveis"]<=rast["cadastros"],"Cobertura de medições inválida")
def validar_obras(stage):
    rast=ler(stage/DATA/"resumo-rastreamento-nacional.json");obras=ler(stage/PUB/"obrasgov-nacional.json")
    require(obras["fonteCGU"]==rast["fonteCGU"]["sha256"] and obras["cadastroBase"]==rast["fonteConvenios"]["sha256"],"Obras incompatíveis")
    stat=obras["estatisticas"];require(0<len(obras["projetos"])==stat["validados"]<=stat["candidatos"],"Cobertura de obras inválida")
    require(set(stat["resultados"])<={"validado","sem_geometria_coincidente"} and sum(stat["resultados"].values())==stat["candidatos"],"Obras com consultas não concluídas")
def preparar(stage, origem, report):
    require(not stage.exists() and not stage.is_relative_to(origem),"Utilize uma pasta nova fora do repositório")
    stage.mkdir(parents=True)
    for name in SCRIPTS:copiar(origem/"scripts"/name,stage/"scripts"/name)
    executar(stage,report,"Índice CGU/IBGE","coletar-emendas-territorio.py",stage/"territorio")
    copiar(stage/"territorio/resumo.json",stage/DATA/"resumo-emendas-territorio.json")
    for p in (stage/"territorio").glob("??.json"):copiar(p,stage/PUB/"emendas-territorio"/p.name)
    for p in (stage/"territorio/detalhes").glob("*.json"):copiar(p,stage/PUB/"emendas-territorio/detalhes"/p.name)
    executar(stage,report,"Recorte CGU de Londrina","coletar-emendas-londrina.py")
    copiar(stage/"piloto-emendas/emendas-londrina.json",stage/DATA/"emendas-londrina.json")
    executar(stage,report,"Convênios e pagamentos","coletar-rastreamento-nacional.py")
    copiar(stage/"rastreamento-nacional/resumo.json",stage/DATA/"resumo-rastreamento-nacional.json")
    for p in (stage/"rastreamento-nacional").glob("??.b64"):copiar(p,stage/PUB/"rastreamento-nacional"/p.name)
    executar(stage,report,"Validação nacional e CGU local","validar-rastreamento-nacional.py","--raiz",stage,"--candidato")
    executar(stage,report,"Medições vinculadas","coletar-medicoes-nacionais.py","--raiz",stage,"--saida",stage/"medicoes.json")
    copiar(stage/"medicoes.json",stage/DATA/"medicoes-nacionais.json");validar_medicoes(stage)
    executar(stage,report,"Obras e vínculos documentais","sondar-obrasgov.py","--saida",stage/"obras.json")
    copiar(stage/"obras.json",stage/PUB/"obrasgov-nacional.json");validar_obras(stage)
    rast=ler(stage/DATA/"resumo-rastreamento-nacional.json")
    idx=ler(stage/DATA/"resumo-emendas-territorio.json")
    med=ler(stage/DATA/"medicoes-nacionais.json");obras=ler(stage/PUB/"obrasgov-nacional.json")
    old=ler(origem/DATA/"resumo-rastreamento-nacional.json")
    before=ler(origem/PUB/"obrasgov-nacional.json")["estatisticas"]
    report["cobertura"]={"ufs":len(rast["arquivos"]),"municipios":rast["municipios"],"linhas":rast["linhas"],"instrumentos":rast["instrumentos"],"cadastros":rast["cadastros"],"movimentos":rast["movimentos"],"medicoes":med["cobertura"]["instrumentosComMedicao"],"obrasValidadas":obras["estatisticas"]["validados"]}
    report["comparativo"]={k:{"publicado":old[k],"candidato":rast[k]} for k in ("municipios","linhas","instrumentos","cadastros","movimentos")}
    report["comparativo"]["obrasValidadas"]={"publicado":before["validados"],"candidato":obras["estatisticas"]["validados"]}
    report["fontes"]={"CGU":rast["fonteCGU"],"IBGE":idx["fonteIBGE"],"convenios":rast["fonteConvenios"],"pagamentos":rast["fontePagamentos"],"medicoes":med["fonteMedicoes"],"obras":obras["fonteObrasgov"]}
    # Registra hash dos derivados, não dados pessoais, ZIPs oficiais ou saídas de diagnóstico.
    report["manifesto"]={str(p.relative_to(stage)):sha(p) for d in (stage/DATA,stage/PUB) for p in sorted(d.rglob("*")) if p.is_file()}
    report["estado"]="candidato_integral_coletado"
    report["pendenciasPublicacao"]=["Revisar mudanças e exclusões", "Conferir piloto financeiro e evidências históricas de Londrina, sem substituir dados de versões incompatíveis", "Atualizar referências de versão das obras e validar o radar, o build e a interface antes de publicar"]
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--raiz",type=Path,default=ROOT);p.add_argument("--candidato",type=Path,required=True);p.add_argument("--relatorio",type=Path,required=True);a=p.parse_args()
    stage=a.candidato.resolve();origem=a.raiz.resolve();rel=a.relatorio.resolve()
    require(not rel.is_relative_to(origem),"Relatório deve ficar fora do checkout")
    report={"iniciadoEm":datetime.now(timezone.utc).isoformat(),"baseGit":os.environ.get("GITHUB_SHA"),"publicacao":False,"estado":"bloqueado","etapas":[]}
    rc=1
    try:
        preparar(stage,origem,report);rc=0
    except Exception as e:
        # Não incluir conteúdo de respostas ou linhas brutas no relatório público.
        report["bloqueio"]=str(e) if isinstance(e,ValueError) and (str(e).startswith("Etapa bloqueada: ") or str(e) in {"Medições incompatíveis","Cobertura de medições inválida","Obras incompatíveis","Cobertura de obras inválida","Obras com consultas não concluídas","Utilize uma pasta nova fora do repositório"}) else type(e).__name__
    finally:
        report["finalizadoEm"]=datetime.now(timezone.utc).isoformat();rel.parent.mkdir(parents=True,exist_ok=True);gravar(rel,report)
        print("CANDIDATO_RADAR="+json.dumps({k:v for k,v in report.items() if k!="manifesto"},ensure_ascii=False,separators=(",",":")),flush=True)
    raise SystemExit(rc)
if __name__=="__main__":main()
