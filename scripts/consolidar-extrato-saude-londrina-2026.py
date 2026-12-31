#!/usr/bin/env python3
"""Recorte auditável de extrato contábil municipal de 2026. Nunca publica o CSV bruto."""
import argparse,csv,collections,datetime,decimal,hashlib,io,json,re
from pathlib import Path
FMS_SHA="47cb7a7e67a2e0bb548fb2d469deb1f0c692a40c0f367aff914bbe08f7fba511"
SOURCE="https://portal-prefeitura-londrina.equiplano.cloud/relatorio/prestacao-contas/instrucao-normativa-tce/extrato-movimentacao-por-fornecedor"
RAG="https://saude.londrina.pr.gov.br/images/relatorio_gestao/RAG_2025_final.pdf"
CNPJ="78.614.971/0001-19"
NOME="IRMANDADE DA SANTA CASA DE LONDRINA"
def req(x,msg):
 if not x:raise ValueError(msg)
def money(s):
 req(re.fullmatch(r"(?:\(?\d{1,3}(?:\.\d{3})*|\(?\d+),\d{2}\)?",s) is not None and s.startswith("(")==s.endswith(")"),"formato monetário inesperado")
 return int(decimal.Decimal(s.replace(".","").replace(",",".").replace("(","-").replace(")",""))*100)
def iso(s):return datetime.datetime.strptime(s,"%d/%m/%Y").date().isoformat()
def read(p,sha):
 raw=p.read_bytes();req(hashlib.sha256(raw).hexdigest()==sha,"snapshot mudou: revalidar")
 return [[v.strip() for v in row if v.strip()] for row in csv.reader(io.StringIO(raw.decode("cp1252"),newline=""),delimiter=";",strict=True)],{"sha256":sha,"bytes":len(raw)}
def main():
 ap=argparse.ArgumentParser();ap.add_argument("fms",type=Path);ap.add_argument("saida",type=Path);a=ap.parse_args()
 rows,fmeta=read(a.fms,FMS_SHA)
 req(rows[0]==["FUNDO MUNICIPAL DE SAÚDE DE LONDRINA - PR"] and rows[2]==["Exercicio: 2026"] and rows[5]==["6528-5 "+NOME,CNPJ],"identificação incompatível")
 req(rows[-1]==["Conjunto de informações em tempo real, atualizado até 31/12/2026 05:13"],"data divergente")
 # Somente dados contábeis públicos, identificadores de documento, datas, montantes.
 sec="orcamento";b=None;blocks=[];sums=collections.defaultdict(collections.Counter);seen=collections.defaultdict(set);resume={}
 def reg(k,id,val):
  req(id not in seen[(sec,k)],"identificador repetido")
  seen[(sec,k)].add(id);sums[sec][k]+=val;sums[sec]["n_"+k]+=1
 for i,r in enumerate(rows,1):
  if not r:continue
  label=r[0]
  if label=="Restos a Pagar":sec="restos";b=None;continue
  if label.startswith("Resumo"):
   b=None;continue
  if label in ("Empenhado:","Inscrição:","Liquidado:","Pago:","Retido:","Cancelamento:","Total da despesa:"):
   req(len(r)%2==0,"subtotal irregular")
   for k,v in zip(r[::2],r[1::2]):resume[("geral" if label=="Total da despesa:" else sec,k)]=money(v)
   continue
  if re.fullmatch(r"\d{6}",label) and len(r)>=6 and any(re.fullmatch(r"\d{2}/\d{2}/\d{4}",v) for v in r):
   dt=next(iso(v) for v in r if re.fullmatch(r"\d{2}/\d{2}/\d{4}",v));yr=int(dt[:4])
   req((yr==2026 if sec=="orcamento" else yr<2026),"exercício do empenho divergente")
   reg("empenhado",str(yr)+":"+label,money(r[-1]))
   b={"sec":sec,"empenho":label,"anoEmpenho":yr,"dataEmpenho":dt,"valor":money(r[-1]),"pagamentos":[],"liquidacoes":[],"texto":[],"linha":i};blocks.append(b);continue
  if b is None:continue
  b["texto"].extend(r)
  for k,pat in [("liquidado",r"Liquidação:\s*(\d+)"),("pago",r"Pagamento:\s*(\d+)"),("estornoEmpenho",r"Estorno de empenho\s*(\d+)"),("estornoLiquidacao",r"Estorno de liquidação\s*(\d+)"),("estornoPagamento",r"Estorno de pagamento\s*(\d+)")]:
   match=re.fullmatch(pat,label)
   if match:
    dt=iso(r[1]);v=money(r[-1]);req(dt.startswith("2026-") or (sec=="restos" and k=="liquidado" and dt.startswith("2025-")),"operação fora do exercício")
    reg(k,dt[:4]+":"+match[1],v)
    if k=="pago":b["pagamentos"].append({"pagamento":match[1],"data":dt,"centavos":v})
    if k=="liquidado":b["liquidacoes"].append({"liquidacao":match[1],"data":dt,"centavos":v})
    break
  if label=="Retenção:":sums[sec]["retencao"]+=money(r[-1]);sums[sec]["n_retencao"]+=1
 totals={}
 for sec in ("orcamento","restos"):
  s=sums[sec];rr=lambda key:resume[(sec,key)]
  checks={"empenhado":"Empenhado:" if sec=="orcamento" else "Inscrição:","liquidado":"Liquidado:","pago":"Pago:","estornoEmpenho":"Estorno de empenho:" if sec=="orcamento" else "Cancelamento:","estornoLiquidacao":"Estorno de liquidação:","estornoPagamento":"Estorno de pagamento:","retencao":"Retido:"}
  for k,key in checks.items():req(s[k]==rr(key),"subtotal divergente: "+sec+"/"+k)
  net=s["empenhado"]+s["estornoEmpenho"];liq=s["liquidado"]+s["estornoLiquidacao"];paid=s["pago"]+s["estornoPagamento"]
  req(net-liq==rr("Saldo a liquidar:") and net-paid==rr("Saldo a pagar:"),"saldos divergentes")
  totals[sec]={"empenhadoOuInscrito":s["empenhado"],"estornoEmpenhoOuCancelamento":s["estornoEmpenho"],"despesaLiquidaDeEstornos":net,"liquidado":s["liquidado"],"estornoLiquidacao":s["estornoLiquidacao"],"liquidacaoLiquidaDeEstornos":liq,"pago":s["pago"],"estornoPagamento":s["estornoPagamento"],"pagoLiquidoDeEstornos":paid,"retidoInformado":s["retencao"],"saldoALiquidar":rr("Saldo a liquidar:"),"saldoAPagar":rr("Saldo a pagar:"),"emPrevisao":rr("Em previsão:"),"empenhos":s["n_empenhado"],"liquidacoes":s["n_liquidado"],"pagamentos":s["n_pago"]}
 for k,r in [("despesaLiquidaDeEstornos","Total da despesa:"),("saldoALiquidar","Saldo a liquidar:"),("saldoAPagar","Saldo a pagar:")]:req(sum(t[k] for t in totals.values())==resume[("geral",r)],"resumo geral divergente")
 # Vínculos por proposta, ano e número de empenho; os dois pagamentos restantes
 # da proposta 63000.645259/2025-00 são restos a pagar do empenho original.
 targets={
 (2025,"009393"):("63000.645259/2025-00",75000000,"11º aditivo — parcela para cirurgias",["000196","001068"]),
 (2026,"001010"):("3600071-7949-202500",10000000,"Emendas complementares para cirurgias",["001070"]),
 (2026,"001011"):("3600070-4813-202500",20001300,"Emendas complementares para cirurgias",["001071"])
 }
 pay=[];matched=[]
 for b in blocks:
  txt="\n".join(b["texto"]);category="outras despesas";k=(b["anoEmpenho"],b["empenho"])
  if re.search(r"piso salarial dos profissionais da enfermagem|piso nacional (da|de) enfermagem|piso salarial da enfermagem",txt,re.I):category="piso da enfermagem"
  if k in targets:
   prop,val,category,ids=targets[k]
   req(prop in txt and b["valor"]==val and sum(p["centavos"] for p in b["pagamentos"])==val and [p["pagamento"] for p in b["pagamentos"]]==ids,"vínculo incompatível")
   req("11º TERMO ADITIVO" in txt,"aditivo incompatível")
   if k[0]==2026:req("9393/2025" in txt,"empenho complementar não identificado")
   matched.append({"proposta":prop,"valorCentavos":val,"empenho":b["empenho"],"anoEmpenho":b["anoEmpenho"],"secao":b["sec"],"categoria":category,"pagamentos":b["pagamentos"],"liquidacoes":b["liquidacoes"]})
  for p in b["pagamentos"]:pay.append({**p,"empenho":b["empenho"],"anoEmpenho":b["anoEmpenho"],"secao":b["sec"],"categoria":category})
 req(len(matched)==3,"vínculos incompletos")
 req(len({p["pagamento"] for p in pay})==len(pay) and sum(p["centavos"] for p in pay)==sum(t["pago"] for t in totals.values()),"pagamentos divergentes")
 req(sum(t["estornoPagamento"] for t in totals.values())==0,"rever estornos")
 pay.sort(key=lambda p:(p["data"],p["pagamento"]))
 result={"schema":1,"municipio":"Londrina","ibge":"4113700","uf":"PR","cnes":"2580055","cnpj":CNPJ,"exercicio":2026,"consultaEm":"2026-12-31T05:13:00-03:00","fonte":{"url":SOURCE,"fms":fmeta,"filtros":"Exercício 2026; fornecedor 6528-5; CNPJ 78.614.971/0001-19; Fundo Municipal de Saúde; saldos zerados incluídos; página inicial 1."},"totais":totals,"pagamentos":pay,"vinculos":matched,"primeiroPagamento":pay[0]["data"],"ultimoPagamento":pay[-1]["data"]}
 a.saida.parent.mkdir(parents=True,exist_ok=True);a.saida.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
 print(json.dumps({"totais":totals,"pagamentos":len(pay),"vinculos":matched,"primeiroPagamento":pay[0]["data"],"ultimoPagamento":pay[-1]["data"]},ensure_ascii=False))
if __name__=="__main__":main()
