"""Localiza discriminação de OBTV por ID exato do movimento; sem nomes/dados de pessoas físicas."""
import codecs, csv, datetime, hashlib, io, json, pathlib, re, urllib.request, zipfile
OUT=pathlib.Path("piloto-obtv");OUT.mkdir(exist_ok=True)
base=json.loads(pathlib.Path("data/eleicoes/gerado/sondagem-fluxo-financeiro-londrina.json").read_text())
assert base["pagamentos"]["ok"]
pais={r["movimento"]:r for r in base["pagamentos"]["registros"] if r["tipoDocumento"]=="OBTV PARA O CONVENENTE"}
assert pais and len(pais)==sum(r["tipoDocumento"]=="OBTV PARA O CONVENENTE" for r in base["pagamentos"]["registros"])
u="https://api-publica.transferegov.gestao.gov.br/downloads/dadosgov/siconv_obtv_convenente.zip"
r=urllib.request.Request(u,headers={"User-Agent":"ForaDaPauta-validacao-dados-publicos/1.0"})
with urllib.request.urlopen(r,timeout=90) as rr:
    assert rr.url.startswith("https://")
    data=rr.read(75_000_001);assert 0<len(data)<=75_000_000
    meta={"url":rr.url,"bytes":len(data),"lastModified":rr.headers.get("Last-Modified"),"sha256":hashlib.sha256(data).hexdigest()}
linhas=[];total=0;headers=[]
def s(r,k):return str(r.get(k) or "").strip()
with zipfile.ZipFile(io.BytesIO(data)) as z:
    fs=[x for x in z.infolist() if x.filename.lower().endswith(".csv")]
    assert len(fs)==1 and fs[0].file_size<1_000_000_000
    with z.open(fs[0]) as b:
        try:codecs.getincrementaldecoder("utf-8")().decode(b.peek(8192),final=False);enc="utf-8-sig"
        except UnicodeDecodeError:enc="latin-1"
        csv.field_size_limit(8_000_000)
        rows=csv.DictReader(io.TextIOWrapper(b,encoding=enc,newline=""),delimiter=";")
        headers=rows.fieldnames or []
        assert {"NR_MOV_FIN","IDENTIF_FAVORECIDO_OBTV_CONV","NM_FAVORECIDO_OBTV_CONV","TP_AQUISICAO","VL_PAGO_OBTV_CONV"}<=set(headers)
        for r in rows:
            total+=1
            mov=s(r,"NR_MOV_FIN")
            if mov not in pais:continue
            pn=pais[mov]["numero"]
            if "NR_CONVENIO" in headers and s(r,"NR_CONVENIO") and s(r,"NR_CONVENIO")!=pn:raise ValueError("Número de convênio divergente")
            doc=re.sub(r"[^0-9]","",s(r,"IDENTIF_FAVORECIDO_OBTV_CONV"))
            pj=len(doc)==14
            linhas.append({"movimento":mov,"numero":pn,"tipoAquisicao":s(r,"TP_AQUISICAO"),"valor":s(r,"VL_PAGO_OBTV_CONV"),"favorecido":s(r,"NM_FAVORECIDO_OBTV_CONV") if pj else "","tipoFavorecido":"PJ" if pj else "Outro ou não identificado"})
            assert len(linhas)<=15000
result={"coletadoEm":datetime.datetime.now(datetime.timezone.utc).isoformat(),"fonte":meta,"fontePagamentos":base["pagamentos"]["fonte"]["sha256"],"campos":headers,"linhasLidas":total,"movimentosPais":sorted(pais),"registros":linhas}
(OUT/"obtv-londrina.json").write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n")
print(json.dumps({"movimentosPais":len(pais),"comDiscriminacao":len({r["movimento"] for r in linhas}),"linhas":len(linhas),"tipos":sorted(set(r["tipoAquisicao"] for r in linhas))},ensure_ascii=False))
