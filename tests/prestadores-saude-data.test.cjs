const test=require("node:test"),assert=require("node:assert/strict");
const base=require("../data/politicos/prestadores-saude.json");
const porId=id=>base.grupos.find(g=>g.id===id);
test("20 identificadores CNES distintos e 39 registros de fonte primária",()=>{
  assert.equal(base.municipio.ibge,"4113700");
  const ids=new Set(base.prestadores.map(p=>p.cnes));
  assert.equal(ids.size,20);assert.equal(base.prestadores.length,20);
  assert.ok([...ids].every(c=>/^\d{7}$/.test(c)));
  assert.equal(base.grupos.reduce((n,g)=>n+g.registros.length,0),39);
  assert.equal(new Set(base.grupos.map(g=>g.id)).size,6);
  for(const g of base.grupos){
    assert.match(g.fonte.url,/^https:\/\/(saude\.londrina\.pr\.gov\.br|blog\.londrina\.pr\.gov\.br)\//);
    assert.ok(g.fonte.local&&g.descricao);
    const chaves=new Set(g.registros.map(r=>r.cnes+":"+(r.proposta||"")));
    assert.equal(chaves.size,g.registros.length);
    for(const r of g.registros){
      assert.ok(ids.has(r.cnes)&&Number.isSafeInteger(r.centavos)&&r.centavos>0);
      if(r.componentes)assert.equal(r.componentes.reduce((n,c)=>n+c.centavos,0),r.centavos);
      if(r.repasse)assert.equal(g.etapa,"repassado");
      if(r.dataAnuncio)assert.equal(g.etapa,"anunciado");
      if(g.etapa==="municipio")assert.ok(r.deposito&&!r.repasse);
      if(r.deposito&&!r.deposito.startsWith(String(g.ano))&&g.etapa==="municipio")assert.ok(r.ressalva);
    }
    if(g.totalQuadroCentavos!==undefined)assert.equal(g.registros.reduce((n,r)=>n+r.centavos,0),g.totalQuadroCentavos);
  }
});
test("reconciliação com os totais publicados dos quadros, sem total geral",()=>{
  assert.equal(porId("auxilio-2023").totalQuadroCentavos,1699804630);
  assert.equal(porId("piso-2025").totalQuadroCentavos,3211452773);
  assert.equal(porId("destinacoes-2025").totalQuadroCentavos,590001300);
  assert.equal(porId("pactuacao-2025").totalQuadroCentavos,2041620600);
  assert.ok(!Object.hasOwn(base,"total"));
  const d=porId("destinacoes-2025").registros;
  assert.equal(d.filter(r=>r.emenda).reduce((n,r)=>n+r.centavos,0),440001300);
  assert.equal(d.filter(r=>r.tipo==="Programa federal").reduce((n,r)=>n+r.centavos,0),150000000);
});
test("trilhas ISCAL distintas e repasse explicitamente datado",()=>{
  assert.equal(porId("piso-2025").registros.find(r=>r.cnes==="2580055").centavos,1563479125);
  assert.equal(porId("auxilio-2023").registros.find(r=>r.cnes==="2580055").centavos,493402087);
  const e=porId("emenda-2024-2025").registros[0];
  assert.equal(e.proposta,"36000.595894/2024-00");assert.equal(e.centavos,50000000);
  assert.equal(e.deposito,"2024-12-16");assert.equal(e.repasse,"2025-02-06");
  const anuncio=porId("antecipacao-2026");assert.equal(anuncio.etapa,"anunciado");assert.equal(anuncio.registros[0].centavos,150000000);assert.ok(!anuncio.registros[0].repasse);
  const p=porId("pactuacao-2025");assert.equal(p.etapa,"pactuado");assert.equal(p.registros.find(r=>r.cnes==="2580055").centavos,720000000);
  assert.ok(porId("destinacoes-2025").registros.find(r=>r.deposito==="2026-09-16").ressalva);
});
