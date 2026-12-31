"""Conferência independente dos pacotes FNS, dos totais e do catálogo territorial."""
import argparse, collections, hashlib, json, re
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument("--raiz",type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument("--territorio",type=Path);a=p.parse_args();root=a.raiz;territorio=a.territorio or root
m=json.loads((root/"data/politicos/fns-municipios.json").read_text());assert m["schema"]==1
ufs=set("AC AL AM AP BA CE ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO".split())
assert set(m["arquivos"])==ufs and set(m["fontes"])=={"2025","2026"}
assert m["fontes"]["2025"]["ate"]=="2025-12-31" and m["fontes"]["2026"]["ate"]=="2026-07-31"
tot={year:collections.Counter() for year in m["fontes"]};seen=set()
assert len(m["blocos"])==len(set(m["blocos"])) and len(m["grupos"])==len(set(m["grupos"]))
for uf,meta in m["arquivos"].items():
    raw=(root/"public/dados/politicos/saude-fns"/(uf+".json")).read_bytes()
    assert len(raw)==meta["bytes"] and hashlib.sha256(raw).hexdigest()==meta["sha256"]
    data=json.loads(raw);assert set(data)=={"schema","uf","municipios"} and data["schema"]==1 and data["uf"]==uf
    index=json.loads((territorio/"public/dados/politicos/emendas-territorio"/(uf+".json")).read_text())
    cidades={r[0]:r[1] for r in index["municipios"]}
    assert len(data["municipios"])==meta["municipios"]
    for c in data["municipios"]:
        assert set(c)=={"ibge","nome","periodos"}
        code=c["ibge"];assert re.fullmatch(r"\d{7}",code) and code not in seen and cidades[code]==c["nome"]
        seen.add(code);assert c["periodos"] and set(c["periodos"])<=set(m["fontes"])
        for y,v in c["periodos"].items():
            assert set(v)=={"bruto","liquido","linhas","grupos"} and v["grupos"]
            keys=set()
            for row in v["grupos"]:
                assert len(row)==5 and all(type(x) is int for x in row)
                assert 0<=row[0]<len(m["blocos"]) and 0<=row[1]<len(m["grupos"]) and row[4]>0
                k=tuple(row[:2]);assert k not in keys;keys.add(k)
            assert [sum(r[i] for r in v["grupos"]) for i in (2,3,4)]==[v["bruto"],v["liquido"],v["linhas"]]
            tot[y].update({"bruto":v["bruto"],"liquido":v["liquido"],"linhasMunicipais":v["linhas"],"municipios":1})
for y,c in tot.items():
    s=m["fontes"][y];assert s["linhasArquivo"]==s["linhasMunicipais"]+sum(s["exclusoes"].values())
    assert re.fullmatch(r"[0-9a-f]{64}",s["sha256"]) and s["urlFinal"].startswith("https://portalfns.saude.gov.br/")
    for k,v in c.items():assert s[k]==v
    assert s["municipios"]>=5500 and s["liquido"]>0
print("FNS_VALIDADO="+json.dumps({y:dict(c) for y,c in tot.items()},ensure_ascii=False))
