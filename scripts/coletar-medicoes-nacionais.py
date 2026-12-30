#!/usr/bin/env python3
"""Medições declaradas no Transferegov, com vínculo exato e versão auditada.
Não avalia a entrega nem atribui a execução a uma emenda específica.
Gera um candidato de dados fora da pasta pública, sem alterar o site.
"""
import argparse
import base64
import codecs
import csv
import gzip
import hashlib
import io
import json
import re
import tempfile
import zipfile
from collections import Counter, defaultdict
from contextlib import contextmanager
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://api-publica.transferegov.gestao.gov.br/downloads/dadosgov/'
CONVENIOS = 'siconv_convenio'
MEDICOES = 'siconv_resumo_fisico_financeiro'
FIELDS = ('VALOR_TOTAL_RESUMO_FISICO_FINANCEIRO', 'VALOR_REALIZADO_RESUMO_FISICO_FINANCEIRO', 'PERCENTUAL_EXECUCAO_RESUMO_FISICO_FINANCEIRO')

def require(condition, message):
    if not condition:
        raise ValueError(message)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def code(value):
    value = str(value or '').strip()
    return value if re.fullmatch(r'[0-9]+', value) else ''

def read_index(root):
    summary = json.loads((root / 'data/eleicoes/gerado/resumo-rastreamento-nacional.json').read_text())
    source = summary['fonteCGU']['sha256']
    convenio_hash = summary['fonteConvenios']['sha256']
    require(all(re.fullmatch(r'[0-9a-f]{64}', h) for h in (source, convenio_hash)), 'Hashes inválidos')
    require(len(summary['arquivos']) == 27, 'Índice nacional incompleto')
    by_num, registered, seen = defaultdict(set), set(), {}
    for uf, info in summary['arquivos'].items():
        packed = (root / 'public/dados/politicos/rastreamento-nacional' / (uf + '.b64')).read_bytes()
        require(len(packed) == info['bytes'], f'Tamanho divergente: {uf}')
        raw = gzip.decompress(base64.b64decode(packed, validate=True))
        require(sha(raw) == info['sha256'], f'Hash divergente: {uf}')
        pack = json.loads(raw)
        require(pack['uf'] == uf and pack['fonteCGU'] == source, f'Versão divergente: {uf}')
        for num, inst in pack['instrumentos'].items():
            require(num not in seen or seen[num] == inst, f'Cadastro divergente: {num}')
            seen[num] = inst
        for city, data in pack['municipios'].items():
            require(re.fullmatch(r'[0-9]{7}', city), f'IBGE inválido: {city}')
            codes = {r['codigo'] for r in data['registros']}
            for link in data['convenios']:
                num, emenda = link['numero'], link['codigo']
                require(code(num) == num and re.fullmatch(r'[0-9]{12}', emenda) and emenda in codes, 'Vínculo nacional inválido')
                registered.add(num)
                if not link.get('conflito') and num in pack['instrumentos']:
                    by_num[num].add(city)
    require(len(registered) == summary['instrumentos'] and len(seen) == summary['cadastros'], 'Totais nacionais divergentes')
    return source, convenio_hash, by_num

@contextmanager
def csv_source(name, local=None):
    """Apenas arquivos oficiais ou ZIP local fornecido para reprodução."""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'fonte.zip'
        h = hashlib.sha256(); size = 0; last_modified = None
        if local is None:
            stream = urlopen(Request(URL + name + '.zip', headers={'User-Agent': 'ForaDaPauta-validacao-dados-publicos/1.0'}), timeout=120)
        else:
            stream = Path(local).open('rb')
        with stream as response, path.open('wb') as dest:
            if local is None:
                require(response.url.startswith(URL), 'Redirecionamento inesperado')
                last_modified = response.headers.get('Last-Modified')
            while block := response.read(1024 * 1024):
                size += len(block)
                require(size <= 80_000_000, 'Limite de download excedido')
                h.update(block); dest.write(block)
        with zipfile.ZipFile(path) as archive:
            entries = [i for i in archive.infolist() if i.filename.lower().endswith('.csv')]
            require(len(entries) == 1 and entries[0].file_size <= 400_000_000, 'Estrutura ZIP inesperada')
            with archive.open(entries[0]) as raw:
                try:
                    codecs.getincrementaldecoder('utf-8')().decode(raw.peek(8192), final=False)
                    encoding = 'utf-8-sig'
                except UnicodeDecodeError:
                    encoding = 'latin-1'
                reader = csv.DictReader(io.TextIOWrapper(raw, encoding=encoding, newline=''), delimiter=';')
                yield {'url': URL + name + '.zip', 'sha256': h.hexdigest(), 'bytes': size, 'lastModified': last_modified}, reader

def match_proposals(rows, eligible):
    """Exige correspondência 1:1 em todo o cadastro, inclusive fora do recorte."""
    by_number, by_proposal = defaultdict(list), defaultdict(list)
    for row in rows:
        num, prop = code(row.get('NR_CONVENIO')), code(row.get('ID_PROPOSTA'))
        if num: by_number[num].append(prop)
        if prop: by_proposal[prop].append(num)
    result = {}
    for n in eligible:
        props = by_number[n]
        if len(props) == 1 and props[0] and by_proposal[props[0]] == [n]:
            result[props[0]] = n
    return result

def normalized(row):
    try:
        total, done, pct = (Decimal(row[k].replace(',', '.')) for k in FIELDS)
        if not all(v.is_finite() for v in (total, done, pct)):
            return None
        if not (0 < total and 0 <= done <= total and 0 <= pct <= 100): return None
        if abs(done / total * 100 - pct) > Decimal('0.01'): return None
        cents = [v * 100 for v in (total, done)]
        if any(v != v.to_integral_value() or v >= 2**53 for v in cents): return None
        return {'total': int(cents[0]), 'realizado': int(cents[1]), 'percentual': float(pct)}
    except (KeyError, InvalidOperation, AttributeError, ValueError, OverflowError):
        return None

def match_measurements(rows, proposals):
    seen, validated, bad = Counter(), {}, set()
    reverse = {n:p for p,n in proposals.items()}
    for r in rows:
        p = code(r.get('ID_PROPOSTA'))
        explicit = [code(r.get(k)) for k in ('NR_CONVENIO', 'NUMERO_CONVENIO') if str(r.get(k) or '').strip()]
        n = proposals.get(p)
        for v in explicit:
            if v in reverse and v != n: bad.add(v)
        if n is None: continue
        seen[n] += 1
        result = normalized(r)
        if any(v != n for v in explicit) or result is None: bad.add(n)
        else: validated[n] = result
    bad.update(n for n, cnt in seen.items() if cnt != 1)
    return {n:v for n,v in validated.items() if n not in bad}, bad

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--raiz', type=Path, default=ROOT)
    parser.add_argument('--convenios-zip', type=Path)
    parser.add_argument('--medicoes-zip', type=Path)
    parser.add_argument('--saida', type=Path, default=Path('medicoes-nacionais/candidato.json'))
    args = parser.parse_args()
    cgu, expected, eligible = read_index(args.raiz)
    with csv_source(CONVENIOS, args.convenios_zip) as (source, rows):
        require(source['sha256'] == expected, 'O cadastro Transferegov mudou; atualizar o rastreamento nacional no mesmo instantâneo antes de integrar.')
        require({'NR_CONVENIO', 'ID_PROPOSTA'} <= set(rows.fieldnames or []), 'Colunas de cadastro ausentes')
        mapping = match_proposals(rows, eligible)
    with csv_source(MEDICOES, args.medicoes_zip) as (measurement_source, rows):
        require({'ID_PROPOSTA', *FIELDS} <= set(rows.fieldnames or []), 'Colunas de medição ausentes')
        validated, bad = match_measurements(rows, mapping)
    payload = {'coletadoEm': datetime.now(timezone.utc).isoformat(), 'fonteCGU': cgu, 'fonteConvenios': source, 'fonteMedicoes': measurement_source,
               'cobertura': {'instrumentosElegiveis': len(eligible), 'vinculosPropostaUnivocos': len(mapping), 'instrumentosComMedicao': len(validated), 'medicoesInconsistentes': len(bad), 'municipiosComMedicao': len({c for n in validated for c in eligible[n]})},
               'instrumentos': {n: {'medicao': validated[n]} for n in sorted(validated)},
               'criterio': 'Medição declarada para o instrumento inteiro, não comprovação de entrega ou atribuição do valor a uma emenda. Ausência de medição não significa execução zero.'}
    require(not args.saida.resolve().is_relative_to((args.raiz / 'public').resolve()), 'Saída de validação não pode estar na pasta pública')
    args.saida.parent.mkdir(parents=True, exist_ok=True)
    tmp = args.saida.with_suffix('.tmp')
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    tmp.replace(args.saida)
    print(json.dumps(payload['cobertura'], ensure_ascii=False))

if __name__ == '__main__':
    main()
