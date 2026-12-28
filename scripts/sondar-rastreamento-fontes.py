#!/usr/bin/env python3
"""Sondagem limitada de fontes públicas, sem credenciais e sem alterações externas."""
import concurrent.futures, csv, datetime, hashlib, io, json, pathlib, re, unicodedata, urllib.request, zipfile
OUT = pathlib.Path("sondagem-dinheiro"); OUT.mkdir(exist_ok=True)
def salvar(nome, dados):
    (OUT / (nome + ".json")).write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding="utf-8")
def baixar(url, limite=16_000_000, accept="*/*"):
    req = urllib.request.Request(url, headers={"User-Agent": "ForaDaPauta-validacao-dados-publicos/1.0", "Accept": accept})
    with urllib.request.urlopen(req, timeout=25) as res:
        data = res.read(limite + 1)
        if len(data) > limite: raise ValueError("Resposta excede limite da sondagem")
        return data, {"url": res.url, "status": res.status, "contentType": res.headers.get("Content-Type"), "lastModified": res.headers.get("Last-Modified"), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
def norm(s):
    return "".join(c for c in unicodedata.normalize("NFKD", str(s)) if not unicodedata.combining(c)).upper().strip()
def cgu():
    raw, meta = baixar("https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares/UNICO", 110_000_000)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        files = []
        for f in z.infolist():
            info = {"nome": f.filename, "bytes": f.file_size}
            files.append(info)
            if not f.filename.lower().endswith(".csv") or f.file_size > 850_000_000: continue
            with z.open(f) as binary:
                first = binary.peek(4096)[:4096]
                try: first.decode("utf-8"); encoding = "utf-8-sig"
                except UnicodeDecodeError: encoding = "latin-1"
                reader = csv.DictReader(io.TextIOWrapper(binary, encoding=encoding, newline=""), delimiter=";")
                headers = reader.fieldnames or []
                info["campos"] = headers
                # Somente linhas locais com o ano da emenda explicitamente identificado, sem CPF/CNPJ.
                allowed = [h for h in headers if not any(s in norm(h) for s in ("CPF","CNPJ","DOCUMENTO","ENDERECO","FAVORECIDO","BENEFICIARIO"))]
                years = [h for h in headers if norm(h) in ("ANO DA EMENDA","ANO EMENDA","ANO")]
                local = [h for h in headers if any(s in norm(h) for s in ("MUNICIPIO", "LOCALIDADE"))]
                info["anoCampos"] = years; info["municipioCampos"] = local
                if not years or not local: continue
                rows = []; count = 0; exemplos = []
                for r in reader:
                    count += 1
                    if count <= 2: exemplos.append({h:r.get(h) for h in allowed})
                    if any(str(r.get(h,"")).strip()=="2026" for h in years) and any(re.fullmatch(r"(?:LONDRINA(?:\s*[-/]\s*PR)?|4113700)", norm(r.get(h,""))) for h in local):
                        rows.append({h:r.get(h) for h in allowed})
                info["linhas"] = count; info["exemplos"] = exemplos; info["londrina2026"] = rows
        salvar("cgu", {"coletadoEm": datetime.datetime.now(datetime.timezone.utc).isoformat(), "fonte": meta, "arquivos": files})
def transferegov():
    fonte = "https://api-publica.transferegov.gestao.gov.br/especiais"
    data, meta = baixar(fonte + "/", accept="application/openapi+json")
    api = json.loads(data)
    schemas = api.get("definitions") or api.get("components",{}).get("schemas",{})
    props = {k: {p:{"type":v.get("type"),"description":v.get("description")} for p,v in s.get("properties",{}).items()} for k,s in schemas.items()}
    salvar("transferegov", {"fonte":meta,"rotas":list(api.get("paths",{})),"campos":props})
def alesp():
    url = "https://www3.al.sp.gov.br/repositorio/dados-abertos/output/json/deputados.json"
    raw, meta = baixar(url)
    obj = json.loads(raw)
    # Conservar apenas estrutura e campos de identidade pública institucionais.
    def outline(v, depth=0):
        if depth>3: return type(v).__name__
        if isinstance(v, list): return {"quantidade":len(v),"primeiro":outline(v[0],depth+1) if v else None}
        if isinstance(v, dict): return {k:outline(x,depth+1) for k,x in v.items() if not any(s in norm(k) for s in ("CPF","EMAIL","TELEFONE","ENDERECO"))}
        return type(v).__name__
    salvar("alesp", {"fonte":meta,"estrutura":outline(obj)})
def executar(n, f):
    try:
        f(); return {"fonte":n,"ok":True}
    except Exception as e:
        return {"fonte":n,"ok":False,"erro":str(e)[:300]}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    status = list(pool.map(lambda item: executar(*item), [("CGU",cgu),("Transferegov",transferegov),("ALESP",alesp)]))
salvar("status",status)
print(json.dumps(status,ensure_ascii=False))
