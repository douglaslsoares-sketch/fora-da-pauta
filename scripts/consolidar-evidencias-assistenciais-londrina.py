#!/usr/bin/env python3
"""Recorte dos históricos contábeis para confronto com as três metas assistenciais.
Não publica históricos integrais nem dados bancários. Valores em centavos."""
import argparse, collections, importlib.util, json, re
from pathlib import Path
spec=importlib.util.spec_from_file_location("base",Path(__file__).with_name("consolidar-extrato-saude-londrina-2026.py"))
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
def main():
 p=argparse.ArgumentParser();p.add_argument("csv",type=Path);p.add_argument("saida",type=Path);a=p.parse_args()
 rows,meta=base.read(a.csv,base.FMS_SHA)
 base.req(rows[0]==["FUNDO MUNICIPAL DE SAÚDE DE LONDRINA - PR"] and rows[2]==["Exercicio: 2026"] and rows[5]==["6528-5 "+base.NOME,base.CNPJ],"extrato incompatível")
 blocks=[];b=None
 for r in rows:
  if not r:continue
  if r[0]=="Restos a Pagar":break
  if r[0].startswith("Resumo"):b=None;continue
  if re.fullmatch(r"\d{6}",r[0]) and len(r)>=6 and any(re.fullmatch(r"\d{2}/\d{2}/\d{4}",v) for v in r):
   b={"empenho":r[0],"dataEmpenho":next(base.iso(v) for v in r if re.fullmatch(r"\d{2}/\d{2}/\d{4}",v)),"centavosEmpenhados":base.money(r[-1]),"pagamentos":[],"liquidacoes":[],"estornos":[],"texto":[]};blocks.append(b);continue
  if b is None:continue
  for k,pattern in [("pagamentos",r"Pagamento:\s*(\d+)"),("liquidacoes",r"Liquidação:\s*(\d+)"),("estornos",r"Estorno de empenho\s*(\d+)")]:
   m=re.fullmatch(pattern,r[0])
   if m:b[k].append({"numero":m[1],"data":base.iso(r[1]),"centavos":base.money(r[-1])})
  b["texto"].extend(r)
 result={k:[] for k in ["litotripsia","leitos18","leitos30","pediatria"]}
 for b in blocks:
  t="\n".join(b.pop("texto"))
  comp=re.search(r"COMPETÊNCIA:\s*([A-ZÇ]+/2026)",t,re.I)
  b["competencia"]=comp[1] if comp else None
  kinds=[]
  if re.search("Mutirão de Cirurgia de Litotripsia",t,re.I):kinds.append("litotripsia")
  if re.search("novos leitos de enfermaria",t,re.I):
   if re.search(r"previsão 18 leitos/6 meses",t,re.I):kinds.append("leitos18")
   elif re.search(r"30 novos leitos de enfermaria",t,re.I):kinds.append("leitos30")
   else:raise ValueError("histórico de leitos não classificado")
  if re.search("Realização de Consultas Pediátricas",t,re.I):kinds.append("pediatria")
  base.req(len(kinds)<=1,"classificação ambígua")
  if kinds:
   if kinds[0]=="litotripsia":
    if b["centavosEmpenhados"]==6983200:
     b["classificacao"]="específico"
     base.req(not b["pagamentos"],"pagamento específico inesperado")
    else:
     base.req(b["centavosEmpenhados"]==452984346 and "R$ 69.832,00" in t,"empenho misto inesperado")
     b["classificacao"]="misto"
   else:b["classificacao"]="histórico específico"
   result[kinds[0]].append(b)
 # Estornos e liquidações são preservados; mínimo de interpretação no recorte.
 expected={"litotripsia":["003343","003344","003983","004708","006154","007273","008278","009554","010309","011860"],"leitos18":["007727","008276","009552","010307","011858","012929"],"leitos30":["007956"],"pediatria":["007351","009131","009605","011827","012770"]}
 for k,v in expected.items():base.req([b["empenho"] for b in result[k]]==v,"empenhos divergentes para "+k)
 a.saida.write_text(json.dumps({"schema":1,"fonteSha256":meta["sha256"],"cnes":"2580055","grupos":result},ensure_ascii=False,indent=2)+"\n")
if __name__=="__main__":main()
