#!/usr/bin/env python3
"""Consolida somente produção hospitalar aprovada por CNES, município e mês."""
import argparse, collections, codecs, csv, datetime, hashlib, io, json, re, tempfile, zipfile
from pathlib import Path
import importlib.util
spec=importlib.util.spec_from_file_location("sondar",Path(__file__).with_name("sondar-sih.py"))
source=importlib.util.module_from_spec(spec);spec.loader.exec_module(source)
ROOT=Path(__file__).resolve().parents[1]
UFS="AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split()
MONTHS="jan fev mar abr mai jun jul ago set out nov dez".split()
HEADER="ANO ANO_MES UF IBGE MUNICIPIO CNES CNPJ NOME_FANTASIA NATUREZA_JURIDICA GRUPO_NAT_JUR IBGE_MUNICIPIO_PACIENTE FINANCIAMENTO PROCEDIMENTO COMPLEXIDADE_PROCEDIMENTO QUANTIDADE VALOR".split()
ZIP_SHA="1498d13a01e29a6a537a6a53f846c774e2be534831d7ec1c3431b46e1f85fda6"
DICT_SHA="616d7e059f43214994b9a1cc9d7e1bd76911e86328bd977c79dfb25c098207ae"
def req(ok,msg):
    if not ok:raise ValueError(msg)
def exact(v,scale):
    # Decimal brasileiro, sem arredondamento; permite zeros finais.
    sign=-1 if v.startswith("-") else 1
    if sign<0:v=v[1:]
    a,sep,b=v.partition(",")
    req(a.isascii() and a.isdigit() and (not sep or b.isascii() and b.isdigit()),"número inválido")
    req(not b[scale:].strip("0"),"precisão inesperada")
    return sign*(int(a)*10**scale+int((b[:scale]+"0"*scale)[:scale] or "0"))
def get_codes(root):
    idx=json.loads((root/"data/eleicoes/gerado/resumo-emendas-territorio.json").read_text())
    codes={}
    for uf in UFS:
        p=json.loads((root/"public/dados/politicos/emendas-territorio"/(uf+".json")).read_text())
        req(p["uf"]==uf and p["fonteCGU"]==idx["fonteCGU"]["sha256"],"cadastro municipal incompatível")
        for row in p["municipios"]:
            code,name=row[:2];req(re.fullmatch(r"\d{7}",code) and code[:6] not in codes,"código IBGE ambíguo")
            codes[code[:6]]=(uf,code,name)
    req(len(codes)>=5570,"cadastro municipal incompleto")
    return codes,idx["fonteIBGE"]
def write(path,obj):
    raw=(json.dumps(obj,ensure_ascii=False,separators=(",",":"),allow_nan=False)+"\n").encode()
    path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw)
    return {"sha256":hashlib.sha256(raw).hexdigest(),"bytes":len(raw)}
def add(dst,q,v,n=1):dst[0]+=q;dst[1]+=v;dst[2]+=n
def main():
    p=argparse.ArgumentParser();p.add_argument("--raiz",type=Path,default=ROOT);p.add_argument("--saida",type=Path,required=True);a=p.parse_args()
    out=a.saida.resolve();req(not out.is_relative_to(a.raiz.resolve()),"saída fora do checkout")
    codes,fonteibge=get_codes(a.raiz)
    totals=[0,0,0];monthly={};excluded={};unknown=collections.Counter()
    agg=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0,0]))
    names={};name_variants=collections.defaultdict(set);locations=collections.defaultdict(set);encoding={}
    with tempfile.TemporaryDirectory() as td:
        z=Path(td)/"sih.zip";d=Path(td)/"dict.pdf"
        zm=source.download(source.URL,z,650_000_000);dm=source.download(source.DICT,d,5_000_000)
        req(zm["sha256"]==ZIP_SHA and dm["sha256"]==DICT_SHA,"fonte alterada: revisar novo snapshot")
        with zipfile.ZipFile(z) as ar:
            expected={f"sih_procedimentos_hospitalares_sus_{m}_2025.csv":i+1 for i,m in enumerate(MONTHS)}
            req(set(ar.namelist())==set(expected) and len(ar.namelist())==12,"meses inesperados")
            for fname,m in sorted(expected.items(),key=lambda i:i[1]):
                info=ar.getinfo(fname);req(info.file_size<300_000_000,"CSV acima do limite")
                with ar.open(fname) as f:
                    try:codecs.getincrementaldecoder("utf-8-sig")().decode(f.read(65536),final=False);enc="utf-8-sig"
                    except UnicodeDecodeError:enc="cp1252"
                encoding[str(m)]=enc
                sums=[0,0,0];ex=[0,0,0];mn=collections.defaultdict(collections.Counter)
                with ar.open(fname) as f, io.TextIOWrapper(f,encoding=enc,newline="") as reader:
                    rows=csv.reader(reader,delimiter=";",strict=True)
                    req(next(rows)==HEADER,"cabeçalho inesperado")
                    for row in rows:
                        req(len(row)==len(HEADER) and row[0]=="2025" and row[1]==f"2025{m:02d}","linha ou competência inválida")
                        q,v=exact(row[14],0),exact(row[15],2)
                        req(abs(q)<10**10 and abs(v)<10**13,"valor fora dos limites")
                        add(sums,q,v)
                        uf,ib,cnes,name=row[2].strip(),row[3].strip(),row[5].strip(),row[7].strip()
                        loc=codes.get(ib[:6]) if len(ib) in (6,7) else None
                        if not loc or loc[0]!=uf or (len(ib)==7 and loc[1]!=ib) or not re.fullmatch(r"\d{7}",cnes) or cnes=="0000000":
                            add(ex,q,v);unknown[(uf,ib,"local" if not loc or loc[0]!=uf or (len(ib)==7 and loc[1]!=ib) else "cnes")]+=1;continue
                        k=(uf,loc[1],cnes);locations[cnes].add((uf,loc[1]))
                        add(agg[k][m],q,v)
                        if name and len(name)<=200 and not any(ord(c)<32 for c in name):
                            mn[k][name]+=1;name_variants[k].add(name)
                for k,variants in mn.items():names[k]=sorted(variants,key=lambda n:(-variants[n],n))[0]
                monthly[str(m)]=sums;excluded[str(m)]=ex;add(totals,*sums)
                print("SIH_MES="+json.dumps({"mes":m,"totais":sums,"exclusoes":ex,"encoding":enc,"prestadores":len(mn)}),flush=True)
    req(len(agg)>3000 and totals[0]>0 and totals[1]>0 and totals[2]>1_000_000,"cobertura nacional insuficiente")
    byuf=collections.defaultdict(lambda:collections.defaultdict(list))
    for (uf,ib,cnes),mm in sorted(agg.items()):
        byuf[uf][ib].append({"cnes":cnes,"nome":names.get((uf,ib,cnes),"Nome não informado"),"variantes":len(name_variants[(uf,ib,cnes)]),"multiplosLocais":len(locations[cnes])>1,"meses":[[m,*vals] for m,vals in sorted(mm.items())]})
    files={};check=collections.defaultdict(lambda:[0,0,0])
    for uf in UFS:
        municipios=[];total=[0,0,0];np=0
        for ib,providers in sorted(byuf[uf].items(),key=lambda x:codes[x[0][:6]][2]):
            np+=len(providers)
            for pr in providers:
                for m,q,v,r in pr["meses"]:add(total,q,v,r);add(check[str(m)],q,v,r)
            municipios.append({"ibge":ib,"nome":codes[ib[:6]][2],"prestadores":providers})
        req(len(municipios)>0,"UF sem dados")
        files[uf]={**write(out/"public/dados/politicos/producao-hospitalar"/(uf+".json"),{"schema":1,"uf":uf,"ano":2025,"municipios":municipios}),"municipios":len(municipios),"prestadores":np,"totais":total}
    for m,sums in monthly.items():req([x+y for x,y in zip(check[m],excluded[m])]==sums,"reconciliação mensal divergente")
    ex=[sum(x[i] for x in excluded.values()) for i in range(3)]
    published=[sum(x["totais"][i] for x in files.values()) for i in range(3)]
    req([x+y for x,y in zip(published,ex)]==totals,"reconciliação nacional divergente")
    # Exclusões de localização/CNES são explícitas e a publicação depende de revisão.
    req(ex[2]<totals[2]*0.001 and abs(ex[1])<totals[1]*0.001,"exclusão acima de 0,1% da base")
    manifest={"schema":1,"ano":2025,"coletadoEm":datetime.datetime.now(datetime.timezone.utc).isoformat(),"fonte":zm,"dicionario":dm,"fonteIBGE":fonteibge,"totaisFonte":totals,"totaisPublicados":published,"totaisExcluidos":ex,"meses":monthly,"exclusoesMes":excluded,"codigosExcluidos":[[*k,n] for k,n in sorted(unknown.items())],"codificacoes":encoding,"arquivos":files,"municipios":sum(x["municipios"] for x in files.values()),"prestadoresLocal":sum(x["prestadores"] for x in files.values()),"cnesDistintos":len(locations),"cnesMultiplosLocais":sum(len(s)>1 for s in locations.values())}
    write(out/"data/politicos/sih-producao.json",manifest)
    print("SIH_CANDIDATO="+json.dumps({k:v for k,v in manifest.items() if k not in ("arquivos","meses","exclusoesMes","codificacoes")},ensure_ascii=False),flush=True)
if __name__=="__main__":main()
