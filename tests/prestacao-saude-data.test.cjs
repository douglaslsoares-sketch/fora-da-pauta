const {test}=require("node:test"),a=require("node:assert/strict");
const x=require("../data/politicos/execucao-saude-londrina-2026.json");
const y=require("../data/politicos/execucao-saude-londrina.json");
const p=require("../data/politicos/prestacao-contas-londrina.json");
const sum=rows=>rows.reduce((n,r)=>n+r.centavos,0);
test("2026: pagamentos e saldos reconciliados, sem identificadores bancários",()=>{
 a.equal(x.cnpj,y.cnpj);a.equal(x.cnes,y.cnes);a.equal(x.exercicio,2026);
 a.equal(x.pagamentos.length,165);a.equal(new Set(x.pagamentos.map(p=>p.pagamento)).size,165);
 a.equal(sum(x.pagamentos),11979774785);
 a.equal(x.primeiroPagamento,"2026-01-06");a.equal(x.ultimoPagamento,"2026-12-30");
 a.equal(x.totais.restos.empenhadoOuInscrito,y.totais.orcamento.saldoAPagar+y.totais.restos.saldoAPagar);
 for(const v of x.pagamentos){a.deepEqual(Object.keys(v).sort(),["pagamento","data","centavos","empenho","anoEmpenho","secao","categoria"].sort());a.match(v.data,/^2026-\d\d-\d\d$/);a.ok(Number.isSafeInteger(v.centavos)&&v.centavos>0);}
 for(const [k,t] of Object.entries(x.totais)){
  const list=x.pagamentos.filter(p=>p.secao===k);
  a.equal(list.length,t.pagamentos);a.equal(sum(list),t.pagoLiquidoDeEstornos);a.equal(t.estornoPagamento,0);
  a.equal(t.empenhadoOuInscrito+t.estornoEmpenhoOuCancelamento,t.despesaLiquidaDeEstornos);
  a.equal(t.despesaLiquidaDeEstornos-t.liquidacaoLiquidaDeEstornos,t.saldoALiquidar);
  a.equal(t.despesaLiquidaDeEstornos-t.pagoLiquidoDeEstornos,t.saldoAPagar);
 }
 a.match(x.fonte.fms.sha256,/^[0-9a-f]{64}$/);
});
test("Nove propostas do RAG cruzadas com 11 pagamentos sem duplicidade",()=>{
 a.equal(p.propostas.length,9);a.equal(new Set(p.propostas.map(p=>p.id)).size,9);a.equal(sum(p.propostas),590001300);
 const p25=[];const p26=[];
 for(const v of p.propostas){
  const a25=y.vinculos.filter(r=>r.proposta===v.id),a26=x.vinculos.filter(r=>r.proposta===v.id).flatMap(r=>r.pagamentos);
  a.equal(sum(a25)+sum(a26),v.centavos,v.id);
  p25.push(...a25);p26.push(...a26);
  if(v.federalVerificado){a.equal(v.portaria,"7.599/2025");a.equal(a25[0].emenda,v.emenda);}
 }
 a.equal(p25.length,7);a.equal(p26.length,4);a.equal(sum(p25),485000000);a.equal(sum(p26),105001300);
 a.equal(new Set(p25.map(p=>p.pagamento)).size,p25.length);a.equal(new Set(p26.map(p=>p.pagamento)).size,p26.length);
 a.equal(sum(p.propostas.filter(p=>p.federalVerificado)),410000000);
 const v=x.vinculos.find(p=>p.proposta==="63000.645259/2025-00");a.equal(v.empenho,y.parcelaSemRegistro.empenho);a.equal(v.anoEmpenho,2025);a.equal(sum(v.pagamentos),75000000);
 a.deepEqual(v.pagamentos.map(p=>[p.data,p.centavos]),[["2026-01-23",24552047],["2026-02-04",50447953]]);
 a.equal(p.propostas.find(p=>p.id==="3600067-7212-202500").depositoRag,"2026-09-16");
 for(const q of x.vinculos){a.equal(sum(q.liquidacoes),q.valorCentavos);for(const r of q.pagamentos){const v=x.pagamentos.find(p=>p.pagamento===r.pagamento);a.ok(v);a.equal(v.data,r.data);a.equal(v.centavos,r.centavos);a.equal(v.empenho,q.empenho);a.equal(v.anoEmpenho,q.anoEmpenho);}}
});
test("Evidências assistenciais: pagamentos existentes, escopos distintos e divergência RAG",()=>{
 const e=require("../data/politicos/evidencias-assistenciais-londrina.json"),r=require("../data/politicos/resultados-assistenciais-londrina.json");
 a.equal(e.fonteSha256,x.fonte.fms.sha256);a.equal(e.cnes,x.cnes);
 const ids=new Set();for(const [group,bs] of Object.entries(e.grupos)){for(const b of bs){
  a.ok(!ids.has(b.empenho));ids.add(b.empenho);
  for(const p of b.pagamentos){const original=x.pagamentos.find(v=>v.pagamento===p.numero);a.ok(original);a.equal(original.empenho,b.empenho);a.equal(original.anoEmpenho,2026);a.equal(original.data,p.data);a.equal(original.centavos,p.centavos);}
 }}
 const pg=bs=>sum(bs.flatMap(b=>b.pagamentos));
 a.equal(pg(e.grupos.leitos18),36645856);a.equal(pg(e.grupos.leitos30),12122327);a.equal(pg(e.grupos.pediatria),9720000);
 a.equal(e.grupos.pediatria.flatMap(b=>b.pagamentos).length,6);
 a.equal(e.grupos.litotripsia.length,10);a.equal(e.grupos.litotripsia.filter(b=>b.classificacao==="específico").length,2);a.equal(pg(e.grupos.litotripsia.filter(b=>b.classificacao==="específico")),0);
 a.equal(e.grupos.litotripsia.filter(b=>b.classificacao==="misto").length,8);
 a.equal(sum(r.ragLitotripsia.meses),22996400);a.equal(r.ragLitotripsia.totalPublicado,19315600);a.equal(sum(r.ragLitotripsia.meses)-r.ragLitotripsia.totalPublicado,3680800);
 a.equal(r.ragLitotripsia.meses.reduce((n,m)=>n+m.pacientes,0),326);a.equal(r.ragLitotripsia.pacientesPublicados,326);
 a.equal(r.relatos.length,3);
});
