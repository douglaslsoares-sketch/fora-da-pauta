const {test}=require('node:test');
const assert=require('node:assert/strict');
const f=require('../data/eleicoes/gerado/fluxo-financeiro-convenios-londrina.json');
const raw=require('../data/eleicoes/gerado/sondagem-fluxo-financeiro-londrina.json');
const ob=require('../data/eleicoes/gerado/sondagem-obtv-londrina.json');
const cgu=require('../data/eleicoes/gerado/emendas-londrina.json');
const exec=require('../data/eleicoes/gerado/execucao-convenios-londrina.json');
const conv=f.instrumentos;
const todos=conv.flatMap(i=>i.pagamentos.movimentos.map(m=>({...m,numero:i.numero})));
const soma=rs=>rs.reduce((s,x)=>s+x.valor,0);
test('14 convênios vinculados aos instrumentos exatos e às mesmas fontes',()=>{
  assert.equal(conv.length,14);
  assert.equal(f.fonteCGU,cgu.fonte.sha256);
  assert.equal(f.fonteCGU,exec.fonteCGU);
  assert.equal(f.fonteConvenios.sha256,raw.fonteConvenios.sha256);
  assert.equal(f.fontePagamentos.fonte.sha256,raw.pagamentos.fonte.sha256);
  assert.equal(f.fonteOBTV.sha256,ob.fonte.sha256);
  assert.equal(ob.fontePagamentos,f.fontePagamentos.fonte.sha256);
  assert.deepEqual(new Set(conv.map(i=>i.numero)),new Set(exec.instrumentos.map(i=>i.numero)));
  assert(conv.every(i=>i.saldoConta===null||Number.isSafeInteger(i.saldoConta)));
  assert.equal(conv.filter(i=>i.saldoConta>0).length,1);
});
test('movimentos únicos e referências fiscais separados das transferências intermediárias',()=>{
  assert.equal(todos.length,115);
  assert.equal(new Set(todos.map(m=>m.numero+':'+m.movimento)).size,115);
  assert(todos.every(m=>Number.isSafeInteger(m.valor)));
  assert.equal(todos.filter(m=>m.tipoDocumento==='OBTV PARA O CONVENENTE').length,8);
  assert.equal(todos.filter(m=>m.tipoDocumento==='NOTA FISCAL').length,106);
  for(const i of conv){
    const p=i.pagamentos;
    assert.equal(p.registros,p.movimentos.length);
    assert.equal(p.somaRegistros,soma(p.movimentos));
    assert.equal(p.registros,p.fiscais.registros+p.intermediarios.registros+p.outros.registros);
    assert.equal(p.somaRegistros,(p.fiscais.valor??0)+(p.intermediarios.valor??0)+(p.outros.valor??0));
    assert.equal(p.conflitantes,0);
    assert.equal(p.semMovimento,0);
  }
});
test('8 discriminações coincidem numericamente; não são adicionadas aos movimentos de origem',()=>{
  const pais=todos.filter(m=>m.tipoDocumento==='OBTV PARA O CONVENENTE');
  assert.equal(pais.reduce((s,p)=>s+p.discriminacao.registros.length,0),41);
  assert.equal(soma(pais),404886370);
  for(const m of pais){
    assert(m.discriminacao.fonteValidada&&m.discriminacao.coincide);
    assert.equal(m.discriminacao.linhasIguais,0);
    assert.equal(m.valor,soma(m.discriminacao.registros));
    assert.equal(m.valor,m.discriminacao.somaLinhas);
  }
  assert.equal(soma(todos),1527619327);
  assert.equal(conv.reduce((s,x)=>s+x.pagamentos.somaRegistros,0),soma(todos));
});
test('CER III: confirma valores oficiais e preserva campos não informados',()=>{
  const i=conv.find(i=>i.numero==='839253');
  assert.equal(i.repassePrevisto,524113400);
  assert.equal(i.desembolsado,293975206);
  assert.equal(i.saldoConta,70051613);
  assert.equal(i.pagamentos.somaRegistros,234596646);
  assert.equal(i.contrapartidaIngressada,null);
  assert.equal(i.rendimentos,null);
  assert.equal(i.pagamentos.ultimo,'2024-01-23');
  assert.equal(i.pagamentos.registros,16);
});
