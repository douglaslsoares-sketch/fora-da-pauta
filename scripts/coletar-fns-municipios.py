#!/usr/bin/env python3
"""Agrega valores de repasses FAF municipais; não divulga CNPJ, contas ou saldos."""
import argparse, collections, datetime, hashlib, io, json, re, unicodedata, sys
from decimal import Decimal, InvalidOperation
from pathlib import Path
from openpyxl import load_workbook
import importlib.util
spec=importlib.util.spec_from_file_location("sondar_fns",Path(__file__).with_name("sondar-fns.py"))
source=importlib.util.module_from_spec(spec);spec.loader.exec_module(source)
URLS,coletar=source.URLS,source.coletar
ROOT=Path(__file__).resolve().parents[1]
UFS="AC AL AM AP BA CE ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split()
HEADER="BLOCO GRUPO ESTRATEGIA UF MUNICIPIO CO_MUNICIPIO_IBGE QT_POPULACAO NU_ANO_REFERENCIA_IBGE CNPJ ENTIDADE BANCO AGENCIA CONTA TP_REPASSE TP_REPASSE_ESTADO ST_FAF ST_HU DT_ULTIMA_LIBERACAO VL_BRUTO VL_LIQUIDO VL_SALDO_CONTA DT_SALDO_CONTA".split()
PERIODS={2025:"2025-12-31",2026:"2026-07-31"}
ALIASES={"2922250":"MUQUEM DE SAO FRANCISCO","2104552":"GOVERNADOR EDISON LOBAO","3105509":"BARAO DE MONTE ALTO","3122900":"DONA EUSEBIA","3165206":"SAO THOME DAS LETRAS","5107008":"POXOREO","5107800":"SANTO ANTONIO DO LEVERGER","1502954":"ELDORADO DOS CARAJAS","2400208":"ACU","2401206":"ARES","1400605":"SAO LUIZ","2800100":"AMPARO DE SAO FRANCISCO","2802601":"GRACHO CARDOSO","3550001":"SAO LUIS DO PARAITINGA"}
def req(ok,msg):
    if not ok: raise ValueError(msg)
def norm(s):return re.sub(r"[^A-Z0-9]","",unicodedata.normalize("NFKD",str(s)).encode("ascii","ignore").decode().upper())
def text(v):return str(v).strip() if v is not None else ""
def cents(v):
    if isinstance(v,bool) or v is None:raise ValueError("valor ausente/inválido")
    try:
        d=Decimal(str(v))*100
        req(d.is_finite() and abs(d)<10**15,"valor fora do limite monetário")
        rounded=d.to_integral_value()
        # XLSX armazena números em ponto flutuante; aceitar apenas resíduos inferiores a 0,0001 centavo.
        req(abs(d-rounded)<=Decimal("0.0001"),"valor fora de centavos exatos")
        return int(rounded)
    except InvalidOperation:raise ValueError("valor não numérico")
def sha(raw):return hashlib.sha256(raw).hexdigest()
def ibge(root):
    idx=json.loads((root/"data/eleicoes/gerado/resumo-emendas-territorio.json").read_text())
    codes={};ufs={}
    for uf in UFS+["DF"]:
        p=json.loads((root/"public/dados/politicos/emendas-territorio"/(uf+".json")).read_text())
        req(p["uf"]==uf and p["fonteCGU"]==idx["fonteCGU"]["sha256"],"cadastro municipal incompatível")
        ufs[uf]={}
        for row in p["municipios"]:
            code,name=row[:2];req(re.fullmatch(r"\d{7}",code) and code[:6] not in codes,"código IBGE ambíguo")
            codes[code[:6]]=(uf,code,name);ufs[uf][code]=name
    req(len(codes)>=5570,"cadastro municipal incompleto")
    return codes,ufs,idx["fonteIBGE"]
def collect_file(raw,ano,codes):
    wb=load_workbook(io.BytesIO(raw),read_only=True,data_only=True,keep_links=False)
    req(wb.sheetnames==["Sheet1"],"abas inesperadas")
    sh=wb["Sheet1"];rows=sh.iter_rows(values_only=True)
    req(list(next(rows))==HEADER,"esquema inesperado")
    agg=collections.defaultdict(lambda:collections.defaultdict(lambda:[0,0,0]))
    # Valores separados por recorte; nenhuma linha bruta ou conta no relatório/artefato.
    types=collections.Counter();flags=collections.Counter();excluded=collections.Counter();bad=collections.Counter();unmatched=set();mismatches=set();groups=set();blocks=set()
    reasons=collections.Counter();samples=[];totals=collections.Counter();seen=set();dups=0;duplicate_keys=0;row_count=0;maxdate="";keys=set()
    for row in rows:
        if all(v is None for v in row):continue
        row_count+=1;row=dict(zip(HEADER,row))
        uf,kind,est,faf,hu=(text(row[k]) for k in ("UF","TP_REPASSE","TP_REPASSE_ESTADO","ST_FAF","ST_HU"))
        types[kind]+=1;flags[(kind,est,faf,hu)]+=1
        if kind!="MUNICIPAL" or est!="N" or faf!="S" or hu!="N" or uf=="DF":
            excluded["fora_recorte_municipal_faf"]+=1;continue
        try:
            cod=text(row["CO_MUNICIPIO_IBGE"]); match=codes.get(cod)
            if not match or match[0]!=uf:
                bad["codigo_ou_uf"]+=1;unmatched.add((uf,cod));continue
            _,code,name=match
            if norm(name)!=norm(row["MUNICIPIO"]):
                mismatches.add((uf,code,name,text(row["MUNICIPIO"])))
                # Código oficial de seis dígitos + UF é a chave; divergência de nome bloqueia publicação até revisão.
                if norm(ALIASES.get(code,""))!=norm(row["MUNICIPIO"]):
                    bad["nome_divergente"]+=1;continue
            block,group,strategy=(text(row[k]) for k in ("BLOCO","GRUPO","ESTRATEGIA"))
            req(0<len(block)<=150 and 0<len(group)<=160 and 0<len(strategy)<=400,"classificação inválida")
            a,b=cents(row["VL_BRUTO"]),cents(row["VL_LIQUIDO"])
            date=row["DT_ULTIMA_LIBERACAO"]
            req(isinstance(date,(datetime.date,datetime.datetime)) and f"{ano}-01-01"<=date.isoformat()[:10]<=PERIODS[ano],"data fora do período")
            maxdate=max(maxdate,date.isoformat()[:10])
            # Chave documental retida somente em memória para detectar duplicatas; não é publicada.
            k=tuple(text(row[x]) for x in HEADER[:18])
            signature=(k,a,b)
            if signature in seen:dups+=1;continue
            seen.add(signature)
            if k in keys:duplicate_keys+=1
            keys.add(k)
            v=agg[code][(block,group)]
            v[0]+=a;v[1]+=b;v[2]+=1;totals["bruto"]+=a;totals["liquido"]+=b;totals["linhas"]+=1
            groups.add(group);blocks.add(block)
        except (ValueError,TypeError,OverflowError):
            bad["valor_data_classificacao"]+=1
            reasons[str(sys.exc_info()[1]) if str(sys.exc_info()[1]) in {"classificação inválida","valor ausente/inválido","valor fora do limite monetário","valor fora de centavos exatos","valor não numérico","data fora do período"} else "outro"]+=1
            if len(samples)<8:
                samples.append({"gross":text(row["VL_BRUTO"])[:40],"net":text(row["VL_LIQUIDO"])[:40],"date":text(row["DT_ULTIMA_LIBERACAO"])[:40],"block":bool(text(row["BLOCO"])),"group":bool(text(row["GRUPO"])),"strategy":bool(text(row["ESTRATEGIA"]))})
    wb.close()
    report={"ano":ano,"linhasArquivo":row_count,"tipos":dict(types),"flags":[[list(k),v] for k,v in sorted(flags.items())],"exclusoes":dict(excluded),"invalidos":dict(bad),"motivosInvalidos":dict(reasons),"amostrasValoresInvalidos":samples,"codigosSemVinculo":sorted(unmatched),"nomesDivergentes":sorted(mismatches),"duplicatasExatas":dups,"chavesRepetidas":duplicate_keys,"municipios":len(agg),"grupos":sorted(groups),"blocos":sorted(blocks),"totais":dict(totals),"ultimaLiberacao":maxdate}
    print("FNS_RECONCILIACAO="+json.dumps(report,ensure_ascii=False,separators=(",",":")),flush=True)
    req(row_count==totals["linhas"]+sum(excluded.values())+sum(bad.values())+dups,"reconciliação de linhas divergente")
    req(not bad and not dups and not duplicate_keys and len(agg)>=5500 and totals["liquido"]>0,"revisão necessária: veja relatório de cobertura")
    return agg,report
def write(path,obj):
    raw=(json.dumps(obj,ensure_ascii=False,separators=(",",":"),allow_nan=False)+"\n").encode()
    path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(raw)
    return {"sha256":sha(raw),"bytes":len(raw)}
def main():
    p=argparse.ArgumentParser();p.add_argument("--raiz",type=Path,default=ROOT);p.add_argument("--saida",type=Path,required=True);a=p.parse_args()
    out=a.saida.resolve();req(not out.is_relative_to(a.raiz.resolve()),"saída deve estar fora do checkout")
    codes,ufs,fonteibge=ibge(a.raiz)
    sources={};years={};reports={}
    for ano,url in URLS.items():
        raw,meta=coletar(url);data,report=collect_file(raw,ano,codes)
        sources[str(ano)]={**meta,"ate":PERIODS[ano],"ultimaLiberacao":report["ultimaLiberacao"],"linhasArquivo":report["linhasArquivo"],"linhasMunicipais":report["totais"]["linhas"],"municipios":report["municipios"],"bruto":report["totais"]["bruto"],"liquido":report["totais"]["liquido"],"exclusoes":report["exclusoes"]}
        years[str(ano)]=data;reports[str(ano)]=report
    blocks=sorted({b for d in years.values() for c in d.values() for b,g in c});groups=sorted({g for d in years.values() for c in d.values() for b,g in c})
    files={};counts={year:collections.Counter() for year in years}
    for uf in UFS:
        municipios=[]
        for code,name in sorted(ufs[uf].items(),key=lambda x:x[1]):
            periods={}
            for year,agg in years.items():
                if code not in agg:continue
                rows=[[blocks.index(b),groups.index(g),*v] for (b,g),v in sorted(agg[code].items())]
                sums=[sum(r[i] for r in rows) for i in (2,3,4)]
                periods[year]={"bruto":sums[0],"liquido":sums[1],"linhas":sums[2],"grupos":rows}
                counts[year].update({"bruto":sums[0],"liquido":sums[1],"linhas":sums[2],"municipios":1})
            if periods:municipios.append({"ibge":code,"nome":name,"periodos":periods})
        files[uf]={**write(out/"public/dados/politicos/saude-fns"/(uf+".json"),{"schema":1,"uf":uf,"municipios":municipios}),"municipios":len(municipios)}
    for year,c in counts.items():
        req(dict(c)=={k:sources[year][k] if k!="linhas" else sources[year]["linhasMunicipais"] for k in c},"totais dos pacotes divergentes")
    manifest={"schema":1,"coletadoEm":datetime.datetime.now(datetime.timezone.utc).isoformat(),"fonteIBGE":fonteibge,"fontes":sources,"blocos":blocks,"grupos":groups,"arquivos":files,"escopo":"TP_REPASSE=MUNICIPAL, TP_REPASSE_ESTADO=N, ST_FAF=S, ST_HU=N, exceto DF"}
    write(out/"data/politicos/fns-municipios.json",manifest)
    print("FNS_CANDIDATO="+json.dumps({"fontes":sources,"ufs":len(files)},ensure_ascii=False),flush=True)
if __name__=="__main__":main()
