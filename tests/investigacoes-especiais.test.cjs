const test=require('node:test');
const assert=require('node:assert/strict');
const {casos}=require('../data/politicos/investigacoes-especiais.json');
const siglas=new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));
test('fichas têm identificação, cobertura e fontes rastreáveis',()=>{
  assert.equal(new Set(casos.map(c=>c.slug)).size,casos.length);
  assert.ok(casos.length>=5);
  for(const c of casos){
    assert.match(c.slug,/^[a-z0-9-]+$/);
    assert.ok(c.ufs.length && c.ufs.every(uf=>siglas.has(uf)));
    assert.ok(c.apurar.length && c.fatos.length && c.suspeitas.length);
    const ids=new Set(c.fontes.map(f=>f.id));
    assert.equal(ids.size,c.fontes.length);
    for(const f of c.fontes){
      assert.equal(new URL(f.url).protocol,'https:');
      assert.match(f.data,/^\d{4}-\d{2}-\d{2}$/);
    }
    for(const e of [c.origem,...c.fatos,...c.suspeitas,...c.trilha,...c.valores]){
      assert.ok(e.fontes.length && e.fontes.every(id=>ids.has(id)),c.slug);
    }
    for(const v of c.valores){
      assert.ok(Number.isFinite(v.valor)&&v.valor>0);
      assert.ok(v.tipo && v.qualificacao);
      assert.doesNotMatch(v.tipo,/recuperado|ressarcido/i);
    }
  }
});
test('Londrina: valores distintos; repasses independentes; lacuna documentada',()=>{
  const c=casos.find(c=>c.slug==='santa-casa-londrina');
  assert.equal(c.valores.length,2);
  assert.equal(c.valores[0].valor,16800000);
  assert.equal(c.valores[1].valor,16866734.77);
  assert.match(c.valores[1].qualificacao,/não valor já recuperado/);
  assert.match(c.valores[0].tipo,/mais de/);
  assert.match(c.origem.texto,/Não foi divulgado como emenda parlamentar/);
  assert.ok(c.trilha.length && c.apurar.some(t=>t.includes('Não há documentação examinada')));
  assert.match(c.origem.texto,/valor integral creditado.*ainda não foram identificados/);
  assert.ok(c.fatos.some(e=>e.fontes.includes('ans-tunep')));
  assert.ok(c.fatos.some(e=>e.fontes.includes('pml-cnpj')));
  assert.ok(c.apurar.some(q=>q.includes('ordem bancária')));
  assert.ok(c.apurar.some(q=>q.includes('ainda não protocolada')));
  assert.ok(c.fontes.some(f=>f.id==='sic-ms'));
  assert.equal(casos.find(c=>c.slug==='corrente-reversa-aragarcas').valores.length,0);
  assert.deepEqual(casos.find(c=>c.slug==='lago-turvo-rodovias').ufs,['MG','PA']);
});
