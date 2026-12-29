const {test} = require('node:test');
const assert = require('node:assert/strict');
const cgu = require('../data/eleicoes/gerado/emendas-londrina.json');
const execucao = require('../data/eleicoes/gerado/execucao-convenios-londrina.json');
const resultados = require('../data/eleicoes/gerado/resultados-convenios-londrina.json');
const docs = require('../data/eleicoes/gerado/evidencias-documentais-londrina.json');

test('fontes e vínculos exatos coincidem com a base CGU e execução', () => {
  assert.equal(resultados.fonteCGU, cgu.fonte.sha256);
  assert.equal(resultados.fonteCGU, execucao.fonteCGU);
  assert.deepEqual(new Set(resultados.instrumentos.map(x => x.numero)), new Set(cgu.convenios.map(x => x.numero)));
  assert.deepEqual(new Set(resultados.instrumentos.map(x => x.numero)), new Set(execucao.instrumentos.map(x => x.numero)));
  assert.equal(new Set(resultados.instrumentos.map(x => x.idProposta)).size, resultados.instrumentos.length);
});
test('medições têm total positivo e percentual conciliado, não presumindo zero', () => {
  const medidos = resultados.instrumentos.filter(x => x.medicao);
  assert.equal(medidos.length, 1);
  for(const x of medidos) {
    const m = x.medicao;
    assert(m.total > 0 && m.realizado >= 0 && m.realizado <= m.total);
    assert(Math.abs(m.realizado/m.total*100-m.percentual)<=0.01000001);
  }
  assert.equal(medidos[0].numero, '899405');
});
test('documentos públicos distintos de medição e ausência de evidência', () => {
  const documentados = resultados.instrumentos.filter(x => x.evidencia);
  assert.equal(documentados.length, docs.length);
  for(const x of documentados) {
    assert.deepEqual(x.evidencia, docs.find(d => d.numero === x.numero));
    assert(x.evidencia.documentos.every(d => d.url.startsWith('https://') && /^\d{4}-\d{2}-\d{2}$/.test(d.data)));
  }
  const classificados = resultados.instrumentos.filter(x=>x.medicao||x.evidencia);
  assert.equal(classificados.length, 4);
  const codigos = new Set(cgu.convenios.filter(x=>classificados.some(i=>i.numero===x.numero)).map(x=>x.codigo));
  assert.equal(codigos.size, 3);
  const sem = resultados.instrumentos.filter(x=>!x.medicao&&!x.evidencia);
  assert.equal(sem.length, 10);
});
