"""Confere o dicionário e o formato da base nacional antes de publicar qualquer agregado."""
from pathlib import Path
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlsplit
import csv, hashlib, io, json, os, tempfile, zipfile
from pypdf import PdfReader
HOST="s3.sa-east-1.amazonaws.com"
BASE="https://"+HOST+"/ckan.saude.gov.br/saes/drac/"
URL=BASE+"SIH_Pprocedimento_Hosp/csv/sih_procedimentos_hospitalares_sus_2025_csv.zip"
DICT=BASE+"pdf/SIH_prod_procedimentos_hospitalares_SUS.pdf"
class Redirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        u=urlsplit(newurl)
        if u.scheme!="https" or u.hostname!=HOST or not u.path.startswith("/ckan.saude.gov.br/"):raise ValueError("fonte fora da origem oficial")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def download(url,path,limit):
    sha=hashlib.sha256();n=0
    with build_opener(Redirect()).open(Request(url,headers={"User-Agent":"ForaDaPauta-dados-publicos/1.0","Accept-Encoding":"identity"}),timeout=90) as r, open(path,"wb") as w:
        size=r.headers.get("Content-Length")
        if size and int(size)>limit:raise ValueError("arquivo acima do limite")
        while b:=r.read(1024*1024):
            n+=len(b)
            if n>limit:raise ValueError("limite excedido")
            w.write(b);sha.update(b)
        if size and n!=int(size):raise ValueError("download truncado")
        meta={"url":url,"urlFinal":r.geturl(),"bytes":n,"sha256":sha.hexdigest(),"lastModified":r.headers.get("Last-Modified")}
    return meta
def main():
    with tempfile.TemporaryDirectory() as td:
        d=Path(td)/"dictionary.pdf"; z=Path(td)/"sih.zip"
        dm=download(DICT,d,5_000_000);print("SIH_DICIONARIO="+json.dumps(dm),flush=True)
        print("SIH_DICIONARIO_TEXTO="+"\n".join(p.extract_text() or "" for p in PdfReader(d).pages)[:18000],flush=True)
        zm=download(URL,z,650_000_000);print("SIH_FONTE="+json.dumps(zm),flush=True)
        with zipfile.ZipFile(z) as ar:
            infos=[i for i in ar.infolist() if not i.is_dir()]
            print("SIH_ARQUIVOS="+json.dumps([{"nome":i.filename,"bytes":i.file_size,"comprimido":i.compress_size} for i in infos]),flush=True)
            for info in infos[:8]:
                if not info.filename.lower().endswith(".csv"):continue
                if info.file_size>8_000_000_000:raise ValueError("CSV acima do limite")
                with ar.open(info) as f:
                    raw=f.read(65536)
                    try: s=raw.decode("utf-8-sig")
                    except UnicodeDecodeError: s=raw.decode("latin-1")
                    lines=s.splitlines()
                    dialect=csv.Sniffer().sniff("\n".join(lines[:8]),delimiters=";,|\t")
                    rows=list(csv.reader(lines[:4],dialect))
                    # Base publicada de produção agregada; não imprimir possíveis colunas de identificação individual.
                    print("SIH_CABECALHO="+json.dumps({"nome":info.filename,"delimitador":dialect.delimiter,"campos":rows[0]},ensure_ascii=False),flush=True)
                    allowed=[j for j,x in enumerate(rows[0]) if any(k in x.upper() for k in ("CNES","MUNIC","COMPET","ANO","MES","MÊS","VALOR","QTD","QUANT","UF","FINANC","PROCED","COMPLEX","NATUREZA","HOSPITAL","ESTAB","AIH")) and not any(k in x.upper() for k in ("PACIENTE","CPF","CNS","NASC","NOME_MAE","ENDERE","NUM_AIH"))]
                    print("SIH_AMOSTRA="+json.dumps([{rows[0][j]:r[j] for j in allowed if j<len(r)} for r in rows[1:]],ensure_ascii=False),flush=True)
if __name__=="__main__":main()
