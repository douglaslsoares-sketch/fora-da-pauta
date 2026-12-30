#!/usr/bin/env python3
"""Read-only discovery of authoritative Obrasgov <-> Transferegov join keys.
No changes to published datasets, no credentials, no full project/person records in logs.
"""
import importlib.util
import json
import re
from collections import Counter
from itertools import islice
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://api-publica.obrasgov.gestao.gov.br/obras"
spec = importlib.util.spec_from_file_location("medicoes", ROOT / "scripts/coletar-medicoes-nacionais.py")
med = importlib.util.module_from_spec(spec)
spec.loader.exec_module(med)

def emit(label, data):
    print(label + "=" + json.dumps(data, ensure_ascii=False, sort_keys=True), flush=True)

def get(path, **filters):
    url = BASE + path + ("?" + urlencode(filters) if filters else "")
    with urlopen(Request(url, headers={"Accept":"application/json", "User-Agent":"ForaDaPauta-validacao-obrasgov/1.0"}), timeout=35) as res:
        if not res.url.startswith(BASE + "/"):
            raise ValueError("Redirecionamento não esperado")
        raw = res.read(5_000_001)
        if len(raw) > 5_000_000:
            raise ValueError("Resposta excede limite")
        return json.loads(raw)

def page(path, **filters):
    j = get(path, pagina=1, tamanho_da_pagina=10, **filters)
    if not isinstance(j, dict) or not isinstance(j.get("data"), list) or not isinstance(j.get("total_items"), int):
        raise ValueError("Formato de paginação inesperado")
    return j

def public_id(x):
    s = str(x or "")
    return s if re.fullmatch(r"[0-9A-Za-z.\-]{1,36}", s) else None

def safe_fields(row, names):
    return {k: row.get(k) for k in names}

def probe(label, func):
    try:
        return func()
    except Exception as e:
        emit("FALHA_" + label, {"tipo":type(e).__name__, "status":getattr(e,"code",None), "mensagem":str(e)[:160]})
        return None

def bridge(name, eligible):
    with med.csv_source(name) as (meta, rows):
        fields = rows.fieldnames or []
        allowed = [k for k in fields if re.fullmatch(r"(?:ID|NR|NUMERO|COD|CD)_[A-Z0-9_]*(?:CONTRATO|CONVENIO|PROPOSTA|CIPI|OBRA|PROJETO)[A-Z0-9_]*", k)]
        emit("FONTE_"+name,meta)
        emit("CAMPOS_"+name,fields)
        samples = []
        direct = set()
        total = 0
        for row in rows:
            total += 1
            if len(samples) < 3:
                samples.append({k:public_id(row.get(k)) for k in allowed})
            n = row.get("NR_CONVENIO","")
            if n in eligible:
                direct.add(n)
        emit("PERFIL_"+name, {"linhas":total,"campos_identificadores":allowed,"amostra":samples,"convenios_recorte_direto":len(direct)})
        return fields

def api_probe():
    schema=get("/openapi.json")
    emit("RECURSOS_OBRASGOV",list(schema["paths"]))
    emit("ATUALIZACAO_OBRASGOV",get("/data-atualizacao"))
    g=page("/geometria",cod_ibge=4113700)
    emit("GEOMETRIA_LONDRINA",{"total":g["total_items"],"amostra":[safe_fields(r,["id_projeto_investimento","cod_ibge","sg_uf"]) for r in g["data"]]})
    p=page("/projeto-investimento",uf_principal="PR",situacao="Paralisada",natureza_intervencao="Obra")
    emit("PARALISADAS_PR",{"total":p["total_items"],"amostra":[safe_fields(r,["id_projeto_investimento","situacao","natureza_intervencao","dt_final_prevista","dt_final_efetiva"]) for r in p["data"]]})
    # No query by name or approximated proximity to create links.
    ids=list(dict.fromkeys([r.get("id_projeto_investimento") for r in g["data"][:2]+p["data"][:1] if public_id(r.get("id_projeto_investimento"))]))
    for pid in ids:
        details={}
        for endpoint,fields in [
            ("/projeto-investimento",["id_projeto_investimento","situacao","natureza_intervencao","dt_final_prevista","dt_final_efetiva"]),
            ("/execucao-fisica",["id_projeto_investimento","id_execucao_fisica","percentual_execucao_fisica","dt_atualizacao_execucao","tipo_instrumento"]),
            ("/historico-situacao-cancelada-paralisada",["id_projeto_investimento","descricao_historico_situacao_investimento","data_historico_situacao_investimento"]),
            ("/empenho",["id_projeto_investimento","ug_emitente","nr_empenho","codigo_autor_emenda","data_emissao"]),
            ("/contrato",["id_projeto_investimento","id_contrato","numero_contrato"])
        ]:
            result=probe(endpoint.replace("/",""),lambda:page(endpoint,id_projeto_investimento=pid))
            if result:
                details[endpoint]={"total":result["total_items"],"amostra":[safe_fields(r,fields) for r in result["data"][:2]]}
        emit("AMOSTRA_PROJETO",{"id":pid,"recursos":details})
    return True

def main():
    cgu, cadastro, eligible = med.read_index(ROOT)
    emit("BASE_NACIONAL",{"cgu_sha256":cgu,"cadastro_sha256":cadastro,"convenios_elegiveis":len(eligible)})
    bridge_fields=probe("PONTE_CIPI",lambda:bridge("siconv_contrato_cipi",eligible))
    # O contrato completo pode ser grande; só o consultamos se a ponte não incluir convênio.
    if bridge_fields and "NR_CONVENIO" not in bridge_fields:
        probe("CONTRATOS", lambda:bridge("siconv_contrato",eligible))
    result=probe("API_OBRASGOV",api_probe)
    if bridge_fields is None or result is None:
        raise SystemExit("Sondagem parcial: sem confirmação do vínculo; não publicar.")
    emit("FIM",{"publicacao":False,"vinculos_atribuidos":0})

if __name__=="__main__":
    main()
