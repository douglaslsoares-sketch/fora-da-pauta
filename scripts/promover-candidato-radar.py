#!/usr/bin/env python3
"""Prepara somente os arquivos publicáveis de um candidato validado; falha fechada."""
import argparse, base64, gzip, hashlib, json, shutil, sys, re
from pathlib import Path

DATA=Path("data/eleicoes/gerado")
PUB=Path("public/dados/politicos")
UFS=set("AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split())
def read(p): return json.loads(p.read_text(encoding="utf-8"))
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def require(ok,msg):
    if not ok: raise ValueError(msg)
def write(p,obj):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(obj,ensure_ascii=False,indent=2,allow_nan=False)+"\n",encoding="utf-8")
def permit(p):
    return p in {str(DATA/n) for n in ("resumo-rastreamento-nacional.json","medicoes-nacionais.json","ponte-aplicacao-londrina.json","metadados-obrasgov-nacional.json","historico-atualizacoes-radar.json")} or p==str(PUB/"obrasgov-nacional.json") or bool(re.fullmatch(r"public/dados/politicos/rastreamento-nacional/([A-Z]{2})\.b64",p) and Path(p).stem in UFS)
def metadados(p):
    j=read(p);s=j["estatisticas"]
    return {"sha256":sha(p),"bytes":p.stat().st_size,"atualizacao":j["fonteObrasgov"]["atualizacao"],"projetos":s["validados"],"municipios":s["municipios"],"obras":sum(s["situacoesObras"].values()),"semGeometria":s["resultados"].get("sem_geometria_coincidente",0)}
def preparar(base,stage,report,delta,out,head):
    require(not out.exists() and not out.is_relative_to(base),"Pasta de promoção deve ser nova e externa")
    require(report["estado"]=="candidato_validado_para_revisao" and report["baseGit"]==head,"Candidato não corresponde à versão de origem")
    require(delta["publicavel"] and delta["baseGit"]==head,"Diferenças requerem revisão")
    manifest=report["manifesto"]
    actual={str(p.relative_to(stage)) for d in (stage/DATA,stage/PUB) for p in d.rglob("*") if p.is_file()}
    require(actual==set(manifest),"Manifesto incompleto")
    for name,h in manifest.items():
        p=stage/name
        require(p.resolve().is_relative_to(stage) and p.is_file() and not p.is_symlink() and sha(p)==h,"Integridade de candidato divergente")
    old=read(base/DATA/"resumo-rastreamento-nacional.json");new=read(stage/DATA/"resumo-rastreamento-nacional.json")
    idx=read(base/DATA/"resumo-emendas-territorio.json");ni=read(stage/DATA/"resumo-emendas-territorio.json")
    ponte=read(base/DATA/"ponte-aplicacao-londrina.json")
    require(old["fonteCGU"]["sha256"]==new["fonteCGU"]["sha256"]==ponte["fonteCGU"] and idx["fonteIBGE"]["sha256"]==ni["fonteIBGE"]["sha256"],"Novo CGU/IBGE exige reconciliação do piloto histórico")
    require(old["arquivos"]["PR"]["sha256"]==new["arquivos"]["PR"]["sha256"]==ponte["pacoteArquivado"]==ponte["pacoteAtual"],"PR mudou: preservar a ponte documental até revisão")
    require(ponte["conveniosAtuais"]==old["fonteConvenios"]["sha256"] and ponte["pagamentosAtuais"]==old["fontePagamentos"]["sha256"],"Ponte vigente não corresponde ao publicado")
    require(set(new["arquivos"])==UFS,"Cobertura de UFs incompleta")
    require(all(new[k]>=old[k]*0.98 for k in ("municipios","linhas","instrumentos","cadastros","movimentos")),"Queda superior a 2% exige revisão")
    oldob=read(base/PUB/"obrasgov-nacional.json");ob=read(stage/PUB/"obrasgov-nacional.json")
    require(ob["fonteObrasgov"]["atualizacao"]>=oldob["fonteObrasgov"]["atualizacao"] and ob["estatisticas"]["validados"]>=oldob["estatisticas"]["validados"]*.98,"Obras anteriores ou queda de cobertura")
    oldmed=read(base/DATA/"medicoes-nacionais.json");med=read(stage/DATA/"medicoes-nacionais.json")
    require(med["cobertura"]["instrumentosComMedicao"]>=oldmed["cobertura"]["instrumentosComMedicao"]*.98,"Queda de medições exige revisão")
    require(all(delta["datas"][k] for k in ("convenios","pagamentos","medicoes")),"Data de fonte anterior ou inválida")
    # Não republicar horário de coleta quando todas as fontes e pacotes permanecem iguais.
    alterou=any(old[k]["sha256"]!=new[k]["sha256"] for k in ("fonteConvenios","fontePagamentos")) or oldmed["fonteMedicoes"]["sha256"]!=med["fonteMedicoes"]["sha256"] or oldob["fonteObrasgov"]["atualizacao"]!=ob["fonteObrasgov"]["atualizacao"] or any(oldob["fontesTransferegov"][k]["sha256"]!=ob["fontesTransferegov"][k]["sha256"] for k in oldob["fontesTransferegov"])
    require(alterou,"Sem mudança de fonte; conservar a versão publicada")
    out.mkdir()
    def copy(p):
        require(permit(str(p)),"Arquivo fora do escopo");dest=out/p;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(stage/p,dest)
    copy(DATA/"resumo-rastreamento-nacional.json");copy(PUB/"obrasgov-nacional.json")
    for uf in sorted(UFS): copy(PUB/"rastreamento-nacional"/(uf+".b64"))
    # O coletor não inclui pacotes; vinculá-los ao exato instantâneo nacional.
    med["pacotes"]={uf:v["sha256"] for uf,v in new["arquivos"].items()}
    links={n:set() for n in med["instrumentos"]}
    for uf in sorted(UFS):
        raw=gzip.decompress(base64.b64decode((stage/PUB/"rastreamento-nacional"/(uf+".b64")).read_bytes(),validate=True))
        require(hashlib.sha256(raw).hexdigest()==med["pacotes"][uf],"Pacote de medição divergente")
        pacote=json.loads(raw)
        for ibge,city in pacote["municipios"].items():
            codigos={r["codigo"] for r in city["registros"]}
            for v in city["convenios"]:
                n=v["numero"]
                if n in links and not v.get("conflito") and v["codigo"] in codigos and n in pacote["instrumentos"]:
                    links[n].add((ibge,v["codigo"]))
    require(all(links.values()),"Medição sem vínculo municipal inequívoco")
    require(len({ibge for pairs in links.values() for ibge,_ in pairs})==med["cobertura"]["municipiosComMedicao"],"Cobertura municipal de medições divergente")
    for n,items in links.items():med["instrumentos"][n]["vinculos"]=sorted(items)
    med["validacao"]={"criterio":"Vínculos exatos revalidados antes da promoção","baseGit":head}
    write(out/DATA/"medicoes-nacionais.json",med)
    ponte.update({"conveniosAtuais":new["fonteConvenios"]["sha256"],"pagamentosAtuais":new["fontePagamentos"]["sha256"],"validacaoDelta":hashlib.sha256(json.dumps(delta,sort_keys=True,ensure_ascii=False).encode()).hexdigest()})
    write(out/DATA/"ponte-aplicacao-londrina.json",ponte)
    write(out/DATA/"metadados-obrasgov-nacional.json",metadados(out/PUB/"obrasgov-nacional.json"))
    histpath=DATA/"historico-atualizacoes-radar.json";hist=read(base/histpath) if (base/histpath).exists() else {"atualizacoes":[]}
    hist["atualizacoes"].append({"coleta":report["finalizadoEm"],"baseGit":head,"fontes":{"convenios":new["fonteConvenios"]["sha256"],"pagamentos":new["fontePagamentos"]["sha256"],"medicoes":med["fonteMedicoes"]["sha256"],"obras":ob["fonteObrasgov"]["atualizacao"]},"radar":report["radar"],"saidas":delta["saidas"],"nota":"Saída do recorte por mudança de situação cadastral não comprova solução, regularidade nem entrega."})
    write(out/histpath,hist)
    write(out/"promocao.json",{"baseGit":head,"manifesto":{str(p.relative_to(out)):sha(p) for p in sorted(out.rglob("*")) if p.is_file()},"estado":"preparado_para_testes"})
def aplicar(out,base,head):
    m=read(out/"promocao.json")
    require(m["baseGit"]==head and m["estado"]=="preparado_para_testes","Versão de promoção inválida")
    allfiles={str(p.relative_to(out)) for p in out.rglob("*") if p.is_file()}-{"promocao.json"}
    require(allfiles==set(m["manifesto"]) and all(permit(p) for p in allfiles),"Arquivo não autorizado na promoção")
    for p,h in m["manifesto"].items():require(sha(out/p)==h and not (out/p).is_symlink() and (out/p).resolve().is_relative_to(out),"Integridade da promoção divergente")
    for p in m["manifesto"]:
        dest=base/p;dest.parent.mkdir(parents=True,exist_ok=True);require(dest.resolve().is_relative_to(base),"Destino inesperado");shutil.copyfile(out/p,dest)
def main():
    p=argparse.ArgumentParser();p.add_argument("--raiz",type=Path,required=True);p.add_argument("--candidato",type=Path);p.add_argument("--relatorio",type=Path);p.add_argument("--delta",type=Path);p.add_argument("--promocao",type=Path,required=True);p.add_argument("--base-git",required=True);p.add_argument("--aplicar",action="store_true");a=p.parse_args()
    try:
        if a.aplicar:aplicar(a.promocao.resolve(),a.raiz.resolve(),a.base_git)
        else:preparar(a.raiz.resolve(),a.candidato.resolve(),read(a.relatorio),read(a.delta),a.promocao.resolve(),a.base_git)
    except (ValueError,KeyError,TypeError,OSError) as e:
        print("Promoção bloqueada: "+(str(e) if isinstance(e,ValueError) else type(e).__name__));sys.exit(1)
if __name__=="__main__":main()
