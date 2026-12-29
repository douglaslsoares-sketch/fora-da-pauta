#!/usr/bin/env python3
"""Consulta auditável do TSE: não publica nem modifica a base vigente."""
import argparse
import collections
import csv
import datetime as dt
import hashlib
import io
import json
import pathlib
import re
import tempfile
import unicodedata
import urllib.request
import zipfile

FONTE = "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2026.zip"
PAGINA = "https://dadosabertos.tse.jus.br/dataset/candidatos-2026"
CARGOS = {
    "PRESIDENTE": "presidente", "GOVERNADOR": "governador", "SENADOR": "senador",
    "DEPUTADO FEDERAL": "deputado-federal", "DEPUTADO ESTADUAL": "deputado-estadual",
    "DEPUTADO DISTRITAL": "deputado-distrital",
}
VAGAS = {"presidente": 1, "governador": 27, "senador": 54, "deputado-federal": 513,
         "deputado-estadual": 1035, "deputado-distrital": 24}
VITORIAS = {"1": "ELEITO", "2": "ELEITO POR QP", "3": "ELEITO POR MEDIA"}
CAMPOS = {"ANO_ELEICAO", "NR_TURNO", "SQ_CANDIDATO", "SG_UF", "DS_CARGO", "NR_CANDIDATO",
          "NM_CANDIDATO", "NM_URNA_CANDIDATO", "NM_PARTIDO", "SG_PARTIDO",
          "CD_SIT_TOT_TURNO", "DS_SIT_TOT_TURNO", "DT_GERACAO", "HH_GERACAO"}
LIMITE = 180 * 1024 * 1024

def normalizar(s):
    return " ".join("".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c)).upper().split())

def timestamp(row):
    return dt.datetime.strptime(row["DT_GERACAO"].strip() + " " + row["HH_GERACAO"].strip(), "%d/%m/%Y %H:%M:%S")

def ler_resultados(texto, cadastros=None):
    reader = csv.DictReader(texto, delimiter=";")
    if not CAMPOS.issubset(reader.fieldnames or []):
        raise ValueError("Campos obrigatórios ausentes: " + ", ".join(sorted(CAMPOS - set(reader.fieldnames or []))))
    por_id = {}
    for row in reader:
        cargo = CARGOS.get(normalizar(row["DS_CARGO"]))
        if cargo is None or row["ANO_ELEICAO"] != "2026":
            continue
        id_ = row["SQ_CANDIDATO"].strip()
        if not re.fullmatch(r"\d{8,20}", id_):
            raise ValueError("Identificador inválido")
        turno = int(row["NR_TURNO"])
        if turno not in (1, 2):
            raise ValueError("Turno desconhecido")
        codigo, situacao = row["CD_SIT_TOT_TURNO"].strip(), row["DS_SIT_TOT_TURNO"].strip()
        rotulo = normalizar(situacao)
        if (codigo in VITORIAS) != (rotulo in VITORIAS.values()) or (codigo in VITORIAS and VITORIAS[codigo] != rotulo):
            raise ValueError("Código e descrição de vitória divergentes: " + id_)
        data = timestamp(row)
        identidade = {"id": id_, "eleicao": 2026, "nomeUrna": row["NM_URNA_CANDIDATO"].strip(),
                       "nomeCompleto": row["NM_CANDIDATO"].strip(), "numero": int(row["NR_CANDIDATO"]),
                       "cargo": cargo, "uf": row["SG_UF"].strip(), "partido": row["NM_PARTIDO"].strip(),
                       "siglaPartido": row["SG_PARTIDO"].strip()}
        resultado = {"turno": turno, "codigoTse": codigo, "situacaoTse": situacao,
                     "geradoEmTse": data.strftime("%d/%m/%Y %H:%M:%S")}
        atual = (identidade, resultado, data)
        anterior = por_id.get(id_)
        if anterior:
            if any(normalizar(str(identidade[k])) != normalizar(str(anterior[0][k])) for k in ("nomeCompleto", "cargo", "uf", "numero")):
                raise ValueError("Identidade divergente no mesmo ID: " + id_)
            # O segundo turno prevalece sobre o primeiro; a data desempata revisões.
            chave, chave_ant = (turno, data), (anterior[1]["turno"], anterior[2])
            if chave == chave_ant and resultado != anterior[1]:
                raise ValueError("Resultados conflitantes para ID/turno/data: " + id_)
            if chave <= chave_ant:
                continue
        por_id[id_] = atual
        if cadastros is not None:
            # Dados públicos estritamente necessários à ficha eleitoral.
            situacao_tse = (row.get("DS_DETALHE_SITUACAO_CAND") or row.get("DS_SITUACAO_CANDIDATURA") or "#NÃO INFORMADO").strip()
            ns = normalizar(situacao_tse)
            estado = {"DEFERIDO": "deferida", "DEFERIDA": "deferida",
                       "INDEFERIDO": "indeferida", "INDEFERIDA": "indeferida",
                       "RENUNCIA": "renuncia", "RENUNCIOU": "renuncia",
                       "FALECIDO": "falecido", "CANCELADO": "cancelada",
                       "SUBSTITUIDO": "substituida", "#NAO INFORMADO": "nao-informada"}.get(ns, "outra")
            cadastro = {**identidade, "situacao": estado, "situacaoTse": situacao_tse,
                        "fonteOficial": PAGINA, "ultimaVerificacao": data.date().isoformat(),
                        "resultadoEleitoral": resultado}
            genero = normalizar(row.get("DS_GENERO") or "")
            if genero in ("MASCULINO", "FEMININO"):
                cadastro["genero"] = genero.lower()
            federacao = (row.get("NM_FEDERACAO") or "").strip()
            if federacao and not federacao.startswith("#") and federacao not in ("-1", "-3"):
                cadastro["federacao"] = federacao
            cadastros[id_] = cadastro
    return por_id

def conferir(por_id, base):
    conhecidos = {str(p["id"]): p for p in base}
    if len(conhecidos) != len(base):
        raise ValueError("IDs duplicados na base vigente")
    vencedores = [item for item in por_id.values() if item[1]["codigoTse"] in VITORIAS]
    cargo_counts = collections.Counter(item[0]["cargo"] for item in vencedores)
    majoritarios = collections.Counter((item[0]["cargo"],item[0]["uf"]) for item in vencedores
                                        if item[0]["cargo"] in ("governador","senador","presidente"))
    if any(n > (2 if cargo == "senador" else 1) for (cargo, uf), n in majoritarios.items()):
        raise ValueError("Vitórias majoritárias conflitantes na mesma circunscrição")
    if any(cargo_counts[cargo] > vagas for cargo, vagas in VAGAS.items()):
        raise ValueError("Número de eleitos excede o de vagas")
    # Um arquivo anterior ao segundo turno ou uma extração parcial não substitui o retrato em uso.
    if len(por_id) < 1000 or not vencedores or cargo_counts["presidente"] != 1 or cargo_counts["governador"] < 20:
        raise ValueError("Fonte sem resultado presidencial ou com cobertura insuficiente")
    presidente = next(item for item in vencedores if item[0]["cargo"] == "presidente")
    if presidente[1]["turno"] != 2 or presidente[2].date() <= dt.date(2026, 10, 25):
        raise ValueError("Resultado presidencial não é posterior ao segundo turno")
    conflitos = []
    associados = {}
    for id_, (p, resultado, _) in por_id.items():
        atual = conhecidos.get(id_)
        if atual:
            divergencias = {k: {"baseVigente": atual.get(k), "fonteTse": p[k]}
                            for k in ("nomeCompleto", "cargo", "uf", "numero")
                            if normalizar(str(p[k])) != normalizar(str(atual.get(k, "")))}
            if divergencias:
                # A divergência é auditada, nunca transferida ao perfil anterior.
                conflitos.append({"id": id_, "campos": divergencias,
                                   "resultadoNaFonte": resultado})
            else:
                associados[id_] = resultado
    if conflitos:
        print("Identidades em revisão (excluídas da associação):", len(conflitos))
        print("Campos divergentes:", dict(collections.Counter(k for c in conflitos for k in c["campos"])))
    if len(associados) < len(conhecidos) * 0.85:
        raise ValueError("Cobertura inferior a 85% da base vigente")
    eleitos = []
    for p, r, _ in vencedores:
        eleitos.append({**p, "codigoResultadoTse": r["codigoTse"], "resultadoTse": r["situacaoTse"],
                        "geradoEmTse": r["geradoEmTse"], "fonteOficial": FONTE})
    auditoria = {
        "fonte": FONTE, "pagina": PAGINA, "geracaoMaisRecente": max(i[2] for i in por_id.values()).isoformat(),
        "candidaturasNaFonte": len(por_id), "candidaturasNaBaseVigente": len(conhecidos),
        "resultadosAssociados": len(associados), "semCorrespondenciaNaFonte": len(set(conhecidos)-set(por_id)),
        "candidaturasNovasNaFonte": len(set(por_id)-set(conhecidos)), "eleitos": len(eleitos),
        "eleitosSemFicha": sum(p["id"] not in conhecidos for p in eleitos),
        "identidadesEmRevisao": len(conflitos),
        "camposDivergentes": dict(collections.Counter(k for c in conflitos for k in c["campos"])),
        "eleitosComIdentidadeEmRevisao": sum(p["id"] in conhecidos and p["id"] not in associados for p in eleitos),
        "porCargo": dict(cargo_counts), "vagasSegundoTse": VAGAS,
        "diferencaPorCargo": {k: n-cargo_counts[k] for k,n in VAGAS.items()},
        "presidente": {"id": presidente[0]["id"], "nomeUrna": presidente[0]["nomeUrna"], **presidente[1]},
        "situacoes": dict(collections.Counter(item[1]["situacaoTse"] for item in por_id.values())),
    }
    return associados, sorted(eleitos, key=lambda p:p["id"]), auditoria, conflitos

def gravar(path, objeto):
    path.write_text(json.dumps(objeto, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="data/eleicoes/gerado/candidaturas-2026.json")
    parser.add_argument("--saida", required=True, help="Pasta de evidências, fora da base vigente")
    parser.add_argument("--zip", dest="arquivo", help="ZIP oficial já baixado (para revisão/reprodutibilidade)")
    args = parser.parse_args()
    base = json.loads(pathlib.Path(args.base).read_text(encoding="utf-8-sig"))
    out = pathlib.Path(args.saida)
    if out.resolve() == pathlib.Path("data/eleicoes/gerado").resolve():
        raise ValueError("A importação de auditoria não sobrescreve a base vigente")
    with tempfile.TemporaryDirectory() as temp:
        zip_path = pathlib.Path(args.arquivo) if args.arquivo else pathlib.Path(temp)/"tse.zip"
        if not args.arquivo:
            req = urllib.request.Request(FONTE, headers={"User-Agent":"ForaDaPauta-auditoria-eleitoral/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r, zip_path.open("wb") as f:
                if not r.geturl().startswith("https://cdn.tse.jus.br/"):
                    raise ValueError("Redirecionamento fora da fonte oficial")
                size = 0
                while chunk := r.read(1024*1024):
                    size += len(chunk)
                    if size > LIMITE:
                        raise ValueError("Arquivo excede limite de ingestão")
                    f.write(chunk)
        if zip_path.stat().st_size > LIMITE:
            raise ValueError("Arquivo excede limite de ingestão")
        sha = hashlib.file_digest(zip_path.open("rb"), "sha256").hexdigest()
        with zipfile.ZipFile(zip_path) as z:
            arquivos = [i for i in z.infolist() if pathlib.PurePosixPath(i.filename).name.lower()=="consulta_cand_2026_brasil.csv"]
            if len(arquivos)!=1 or arquivos[0].file_size > LIMITE:
                raise ValueError("CSV nacional ausente, duplicado ou excessivo")
            # O TSE usa codificação Latin-1 nos arquivos CSV de candidaturas.
            with z.open(arquivos[0]) as f, io.TextIOWrapper(f, encoding="latin-1", newline="") as csv_text:
                cadastros = {}
                por_id = ler_resultados(csv_text, cadastros)
        associados, eleitos, auditoria, conflitos = conferir(por_id, base)
        auditoria["sha256Zip"] = sha
        out.mkdir(parents=True, exist_ok=True)
        gravar(out/"resultados-2026.json", {"fonteOficial": FONTE, "resultados": associados})
        gravar(out/"eleitos-2026.json", eleitos)
        gravar(out/"auditoria-resultados-2026.json", auditoria)
        gravar(out/"identidades-em-revisao-2026.json", conflitos)
        conhecidos = {str(p["id"]): p for p in base}
        novas = [cadastros[i] for i in sorted(set(cadastros) - set(conhecidos))]
        # Número não identifica pessoa entre eleições. Neste recorte, só é
        # corrigido quando o ID de candidatura, cargo, UF e nome civil já coincidem.
        correcoes = []
        for conflito in conflitos:
            id_ = conflito["id"]
            if set(conflito["campos"]) == {"numero"}:
                criterio = "Mesmo SQ_CANDIDATO, nome civil, cargo e UF na fonte oficial."
            elif id_ == "80002549451" and conflito["campos"] == {"nomeCompleto": {
                "baseVigente": "RAQUEL FERREIRA MAGESTES LESSA",
                "fonteTse": "RAQUEL FERREIRA MAGESTE LESSA"
            }} and normalizar(cadastros[id_]["nomeUrna"]) == "RAQUEL LESSA":
                criterio = "Mesmo SQ_CANDIDATO, cargo, UF e número; nome civil atualizado pelo TSE. Nome de urna corroborado por https://agenciasertao.com/eleicoes/candidato/ES/raquel-lessa-pp-es--80002549451/."
            else:
                continue
            correcoes.append({**conflito, "criterio": criterio})
        base_bytes = pathlib.Path(args.base).read_bytes()
        base_sha = hashlib.sha1(b"blob "+str(len(base_bytes)).encode()+b"\0"+base_bytes).hexdigest()
        gravar(out/"reconciliacao-2026.json", {
            "versao": 1, "baseGitBlobSha": base_sha, "sha256Zip": sha,
            "fonteOficial": FONTE, "correcoes": correcoes, "novas": novas
        })
        print("Reconciliação: correções", len(correcoes), "; novas fichas", len(novas))
        print(json.dumps(auditoria, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
