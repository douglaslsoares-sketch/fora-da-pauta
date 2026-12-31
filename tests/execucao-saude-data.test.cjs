const {test}=require("node:test"),a=require("node:assert/strict");
const x=require("../data/politicos/execucao-saude-londrina.json");
const sum=p=>p.reduce((n,v)=>n+v.centavos,0);
test("Extrato reconciliado, sem campos pessoais ou bancários",()=>{
 a.equal(x.cnpj,"78.614.971/0001-19");a.equal(x.exercicio,2025);
 a.equal(x.pagamentos.length,147);a.equal(new Set(x.pagamentos.map(p=>p.pagamento)).size,147);
 a.equal(sum(x.pagamentos),19000223564);
 for(const p of x.pagamentos){
  a.deepEqual(Object.keys(p).sort(),["anoEmpenho","categoria","centavos","data","empenho","pagamento","secao"].sort());
  a.match(p.data,/^2025-\d\d-\d\d$/);a.ok(Number.isSafeInteger(p.centavos)&&p.centavos>0);
 }
 for(const [k,t] of Object.entries(x.totais)){
  const list=x.pagamentos.filter(p=>p.secao===k);
  a.equal(list.length,t.pagamentos);a.equal(sum(list),t.pagoLiquidoDeEstornos);
  a.equal(t.despesaLiquidaDeEstornos,t.empenhadoOuInscrito+t.estornoEmpenhoOuCancelamento);
  a.equal(t.despesaLiquidaDeEstornos-t.liquidacaoLiquidaDeEstornos,t.saldoALiquidar);
  a.equal(t.despesaLiquidaDeEstornos-t.pagoLiquidoDeEstornos,t.saldoAPagar);
 }
 a.equal(x.fonte.fms.sha256.length,64);a.equal(x.fonte.ams.sha256.length,64);
});
test("Piso e aditivos rastreados sem somar transferência duas vezes",()=>{
 const piso=x.pagamentos.filter(p=>p.categoria==="piso da enfermagem");
 a.equal(piso.length,16);a.equal(sum(piso),1563479125);a.equal(sum(piso),x.piso.centavos);
 a.equal(x.vinculos.length,8);
 const ad14=x.vinculos.filter(p=>p.documento==="aditivo14");
 a.equal(ad14.length,6);a.equal(sum(ad14),410000000);
 a.ok(ad14.every(p=>p.data==="2025-12-16"));
 for(const v of x.vinculos){const p=x.pagamentos.find(p=>p.pagamento===v.pagamento);
  a.ok(p);a.equal(p.centavos,v.centavos);a.equal(p.empenho,v.empenho);a.equal(p.data,v.data);a.ok(x.documentos.some(d=>d.id===v.documento));}
 a.ok(!x.pagamentos.some(p=>p.empenho===x.parcelaSemRegistro.empenho&&p.anoEmpenho===2025));
 a.equal(x.parcelaSemRegistro.centavos,75000000);a.equal(x.documentos.length,7);
});
