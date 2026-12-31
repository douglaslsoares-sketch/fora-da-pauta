#!/usr/bin/env python3
"""Recorte auditável de extrato contábil municipal de 2025. Nunca publica o CSV bruto."""
import argparse,csv,collections,datetime,decimal,hashlib,io,json,re
from pathlib import Path
FMS_SHA="2bb823b7c4ea908b7403e53750a002b139cd5a138df52e3755b5d89bfde5b82b"
AMS_SHA="f194d9ae0f146d210cd00ae50b797b9512efa49226c0cb239c5bf83e36fa9897"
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
 ap=argparse.ArgumentParser();ap.add_argument("fms",type=Path);ap.add_argument("ams",type=Path);ap.add_argument("saida",type=Path);a=ap.parse_args()
 rows,fmeta=read(a.fms,FMS_SHA);ar,ameta=read(a.ams,AMS_SHA)
 req(rows[0]==["FUNDO MUNICIPAL DE SAÚDE DE LONDRINA - PR"] and rows[2]==["Exercicio: 2025"] and rows[5]==["6528-5 "+NOME,CNPJ],"identificação incompatível")
 req(ar[0]==["AUTARQUIA MUNICIPAL DE SAÚDE - AMS - PR"] and ar[2]==["Exercicio: 2025"] and len(ar)==5 and ar[-1][0].startswith("Conjunto de informações em tempo real"),"recorte AMS inesperado")
 req(rows[-1]==["Conjunto de informações em tempo real, atualizado até 31/12/2026 04:01"],"data divergente")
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
   req((yr==2025 if sec=="orcamento" else yr<2025),"exercício do empenho divergente")
   reg("empenhado",str(yr)+":"+label,money(r[-1]))
   b={"sec":sec,"empenho":label,"anoEmpenho":yr,"dataEmpenho":dt,"valor":money(r[-1]),"pagamentos":[],"liquidacoes":[],"texto":[],"linha":i};blocks.append(b);continue
  if b is None:continue
  b["texto"].extend(r)
  for k,pat in [("liquidado",r"Liquidação:\s*(\d+)"),("pago",r"Pagamento:\s*(\d+)"),("estornoEmpenho",r"Estorno de empenho\s*(\d+)"),("estornoLiquidacao",r"Estorno de liquidação\s*(\d+)"),("estornoPagamento",r"Estorno de pagamento\s*(\d+)")]:
   match=re.fullmatch(pat,label)
   if match:
    dt=iso(r[1]);v=money(r[-1]);req(dt.startswith("2025-"),"operação fora do exercício")
    reg(k,match[1],v)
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
 # O relatório registra 'Pago' e 'Retido' em colunas distintas. Não inferir valor líquido bancário.
 # Vínculos das seis emendas: proposta textual no histórico + extrato do 14º aditivo.
 links={"012945":("3600067-7216-202500","18670003",50000000),"012946":("3600067-7140-202500","39860004",150000000),"012947":("3600067-1460-202500","40890007",30000000),"012948":("3600067-1540-202500","30840008",30000000),"012949":("3600067-6901-202500","43130003",100000000),"012950":("3600067-7212-202500","20380009",50000000)}
 journal=lambda n,page,suffix="Assinado":f"https://portal.londrina.pr.gov.br/images/stories/jornalOficial/Jornal-{n}-{suffix}.pdf#page={page}"
 docs=[
 {"id":"contrato","titulo":"Contrato SMGP-0001/2024","assinatura":"2024-02-27","centavos":37475737860,"tipo":"valor inicial para 60 meses","sei":"19.008.225160/2023-12","resumo":"Prestação de assistência hospitalar e ambulatorial de média e alta complexidade no SUS. Valor inicial plurianual, não pagamento.","fonte":journal(5127,4,"Assinado-pdf"),"local":"Jornal Oficial 5127, p. 4"},
 {"id":"aditivo6","titulo":"6º aditivo","assinatura":"2025-02-03","centavos":50000000,"tipo":"acréscimo previsto","sei":"60.002345/2025-50","resumo":"Emenda 30840003, proposta 36000.595894/2024-00, para medicamentos, soros e materiais médico-hospitalares. Exige prestação de contas após aplicação.","fonte":journal(5406,7),"local":"Jornal Oficial 5406, p. 7"},
 {"id":"aditivo7","titulo":"7º aditivo","assinatura":"2025-04-01","centavos":45000000,"tipo":"remanejamento, não acréscimo","sei":"60.009279/2025-49","resumo":"Redistribuição da programação da alta para a média complexidade.","fonte":journal(5455,48),"local":"Jornal Oficial 5455, p. 48"},
 {"id":"apost4","titulo":"4º apostilamento","assinatura":"2025-06-18","centavos":153724521,"tipo":"reajuste previsto","sei":"60.019075/2025-16","resumo":"Revisão de remuneração conforme Portaria GM/MS 6.464/2024; condicionada ao depósito federal, com prestação de contas.","fonte":journal(5515,12),"local":"Jornal Oficial 5515, p. 12"},
 {"id":"aditivo11","titulo":"11º aditivo","assinatura":"2025-09-01","centavos":230000000,"tipo":"acréscimo previsto","sei":"60.021816/2025-29","resumo":"R$ 1,5 milhão do InvestSUS (proposta 63000.645259/2025-00), metade para insumos e metade para cirurgias de agosto/2025 a janeiro/2026; R$ 800 mil de apoio estadual à cirurgia cardíaca infantil.","fonte":journal(5571,9),"local":"Jornal Oficial 5571, p. 9"},
 {"id":"aditivo14","titulo":"14º aditivo","assinatura":"2025-12-05","centavos":410000000,"tipo":"acréscimo previsto","sei":"60.028529/2025-40","resumo":"Seis propostas de incremento de custeio para materiais de consumo, conforme Portaria GM/MS 7.599/2025. A aplicação está sujeita a prestação de contas.","fonte":journal(5648,13),"local":"Jornal Oficial 5648, p. 13"},
 {"id":"aditivo15","titulo":"15º aditivo","assinatura":"2026-01-16","centavos":None,"tipo":"prorrogação documentada","sei":"60.001035/2026-07","resumo":"Extrato prevê extensão da execução de 01/02/2026 a 31/01/2027, com vigência até 31/07/2027. Não informa, neste item, pagamento.","fonte":journal(5677,18),"local":"Jornal Oficial 5677, p. 18"}]
 pay=[];matched=[];nursing=0;pending=None
 for b in blocks:
  txt="\n".join(b["texto"]);category="outras despesas";e=b["empenho"]
  if re.search(r"piso salarial dos profissionais da enfermagem|piso nacional (da|de) enfermagem|piso salarial da enfermagem",txt,re.I):category="piso da enfermagem"
  if b["sec"]=="orcamento" and e in links:
   prop,em,v=links[e];req(prop in txt and em in txt and "14º TERMO ADITIVO" in txt and b["valor"]==v and len(b["pagamentos"])==1 and b["pagamentos"][0]["data"]=="2025-12-16" and b["pagamentos"][0]["centavos"]==v,"vínculo 14º aditivo não confirmado");category="14º aditivo"
   matched.append({"empenho":e,"proposta":prop,"emenda":em,"centavos":v,"pagamento":b["pagamentos"][0]["pagamento"],"data":b["pagamentos"][0]["data"],"documento":"aditivo14"})
  if b["sec"]=="orcamento" and e=="001083":
   req("EMENDA 3084003" in txt and "3.626 DE 29/04/2024" in txt and len(b["pagamentos"])==1 and b["pagamentos"][0]["centavos"]==50000000 and b["pagamentos"][0]["data"]=="2025-02-06","vínculo de fevereiro não confirmado")
   category="6º aditivo";matched.append({"empenho":e,"proposta":"36000.595894/2024-00","emenda":"30840003","centavos":50000000,"pagamento":b["pagamentos"][0]["pagamento"],"data":"2025-02-06","documento":"aditivo6","ressalva":"Vínculo por valor, data, Portaria 3.626/2024, RAG 2025 e 6º aditivo. O histórico do empenho imprime 3084003, sem um zero, e menciona o 5º termo; o extrato do 6º aditivo e o RAG identificam a proposta e emenda completas."})
  if b["sec"]=="orcamento" and e in ("009392","009393"):
   req("63000.645259/2025-00" in txt and "11º TERMO ADITIVO" in txt and b["valor"]==75000000,"programa não confirmado")
   category="11º aditivo"
   if e=="009392":
    req(len(b["pagamentos"])==1 and b["pagamentos"][0]["centavos"]==75000000 and b["pagamentos"][0]["data"]=="2025-09-11","parcela programa não confirmada")
    matched.append({"empenho":e,"proposta":"63000.645259/2025-00","centavos":75000000,"pagamento":b["pagamentos"][0]["pagamento"],"data":"2025-09-11","documento":"aditivo11"})
   else:
    req(not b["pagamentos"] and not b["liquidacoes"],"parcela agora tem operação")
    pending={"empenho":e,"dataEmpenho":b["dataEmpenho"],"centavos":75000000,"proposta":"63000.645259/2025-00","documento":"aditivo11"}
  for p in b["pagamentos"]:
   pay.append({**p,"empenho":e,"anoEmpenho":b["anoEmpenho"],"secao":b["sec"],"categoria":category})
   if category=="piso da enfermagem":nursing+=p["centavos"]
 req(nursing==1563479125 and sum(p["categoria"]=="piso da enfermagem" for p in pay)==16,"piso diverge do RAG")
 req(len(matched)==8 and sum(x["centavos"] for x in matched if x["documento"]=="aditivo14")==410000000 and pending is not None,"vínculos incompletos")
 req(len(pay)==147 and len({p["pagamento"] for p in pay})==147 and sum(p["centavos"] for p in pay)==sum(t["pago"] for t in totals.values()),"pagamentos divergentes")
 result={"schema":1,"municipio":"Londrina","ibge":"4113700","uf":"PR","cnes":"2580055","cnpj":CNPJ,"entidade":"Irmandade da Santa Casa de Londrina (ISCAL)","exercicio":2025,"consultaEm":"2026-12-31T04:01:00-03:00","fonte":{"url":SOURCE,"rotulo":"Portal da Transparência de Londrina — Extrato Movimentação por Fornecedor","fms":fmeta,"ams":ameta,"filtros":"Exercício 2025; fornecedor 6528-5; CNPJ 78.614.971/0001-19; FMS e AMS consultados separadamente; saldos zerados incluídos; página inicial 1."},"totais":totals,"pagamentos":sorted(pay,key=lambda p:(p["data"],p["pagamento"])),"piso":{"centavos":nursing,"registros":16,"rag":RAG+"#page=223","ressalva":"Soma de históricos de empenho que identificam complementação do piso salarial da enfermagem. Coincide com RAG 2025, página impressa 223. Não prova pagamento individual de profissionais."},"vinculos":sorted(matched,key=lambda p:(p["data"],p["pagamento"])),"parcelaSemRegistro":pending,"documentos":docs,"rag":RAG,"observacaoAMS":"Relatório da AMS retornou apenas cabeçalho e data de atualização, sem linhas. Não é prova de ausência de pagamentos por outras entidades, períodos ou filtros."}
 a.saida.parent.mkdir(parents=True,exist_ok=True);a.saida.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
 print(json.dumps({"totais":totals,"piso":nursing,"pagamentos":len(pay),"vinculos":len(matched),"pendente":pending},ensure_ascii=False))
if __name__=="__main__":main()
