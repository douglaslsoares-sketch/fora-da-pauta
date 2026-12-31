"""Sonda a estrutura dos arquivos oficiais FNS, sem publicar dados ou salvar originais."""
import hashlib, json, io, re
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlsplit
from openpyxl import load_workbook
URLS={
    2025:"https://portalfns.saude.gov.br/wp-content/uploads/2026/01/REPASSE-FAF-COM-POPULACAO-2025.xlsx",
    2026:"https://portalfns.saude.gov.br/idg_download/repasse-faf-com-populacao-2026-acumulado-ate-julho/"
}
HOST="portalfns.saude.gov.br"
class Redirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        u=urlsplit(newurl)
        if u.scheme!="https" or u.hostname!=HOST or u.username or u.password: raise ValueError("redirecionamento fora da fonte")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def coletar(url):
    with build_opener(Redirect()).open(Request(url,headers={"User-Agent":"ForaDaPauta-dados-publicos/1.0","Accept-Encoding":"identity"}),timeout=60) as r:
        raw=r.read(35_000_001)
        if not 0<len(raw)<=35_000_000 or not raw.startswith(b"PK"):raise ValueError("resposta não XLSX ou tamanho inesperado")
        return raw,{"url":url,"urlFinal":r.geturl(),"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest(),"lastModified":r.headers.get("Last-Modified")}
def main():
    for ano,url in URLS.items():
        raw,meta=coletar(url)
        print("FNS_FONTE="+json.dumps({**meta,"ano":ano},ensure_ascii=False))
        wb=load_workbook(io.BytesIO(raw),read_only=True,data_only=True,keep_links=False)
        for sh in wb:
            print("FNS_ABA="+json.dumps({"nome":sh.title,"linhas":sh.max_row,"colunas":sh.max_column},ensure_ascii=False))
            header=next(sh.iter_rows(min_row=1,max_row=1,values_only=True))
            print("FNS_CABECALHO="+json.dumps(list(header),ensure_ascii=False))
        wb.close()
if __name__=="__main__":main()
