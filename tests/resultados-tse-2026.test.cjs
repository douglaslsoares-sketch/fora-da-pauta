const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { associarResultadosEleitorais, rotuloResultado2026, venceuEleicao2026 } = require("../lib/eleicoes/resultado-tse-2026.ts");
const dados = JSON.parse(readFileSync(path.join(__dirname,"../data/eleicoes/gerado/resultados-2026-compactos.json"),"utf8"));
const eleitos = JSON.parse(readFileSync(path.join(__dirname,"../data/eleicoes/gerado/eleitos-2026.json"),"utf8"));
test("retrato auditado: todos os resultados associados, sem duplicidade e sem conflitos", () => {
  const ids = dados.grupos.flatMap(g=>g.ids);
  assert.equal(ids.length, 19484);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(dados.idsEmRevisao.length,169);
  assert.ok(dados.idsEmRevisao.every(id=>!ids.includes(id)));
  assert.equal(eleitos.length,1654);
  assert.equal(new Set(eleitos.map(p=>p.id)).size,eleitos.length);
  const contagem = Object.fromEntries(Object.keys(dados.auditoria.vagasSegundoTse).map(c=>[c,eleitos.filter(e=>e.cargo===c).length]));
  assert.deepEqual(contagem,dados.auditoria.vagasSegundoTse);
});
test("resultados oficiais dos exemplos e revisão de identidade", () => {
  const ids = ["280002542548","280002551544","160002540833","160002532855",dados.idsEmRevisao[0],"123456789"];
  const base = ids.map(id=>({id,eleicao:2026}));
  const r = associarResultadosEleitorais(base,dados,dados.baseGitBlobSha);
  assert.equal(rotuloResultado2026(r[0]),"Eleição de 2026: vitória confirmada");
  assert.equal(r[0].resultadoEleitoral.turno,2);
  assert.equal(rotuloResultado2026(r[1]),"Não se elegeu em 2026");
  assert.equal(venceuEleicao2026(r[2]),true);
  assert.equal(rotuloResultado2026(r[3]),"Suplente em 2026");
  assert.equal(rotuloResultado2026(r[4]),"Resultado em revisão de identidade");
  assert.equal(rotuloResultado2026(r[5]),"Resultado de 2026 ainda não confirmado");
});
test("base alterada não recebe confirmação por ID antigo", () => {
  const [p] = associarResultadosEleitorais([{id:"280002542548",eleicao:2026,resultadoEleitoral:{turno:2,codigoTse:"1",situacaoTse:"ELEITO"}}],dados,"sha-invalido");
  assert.equal(p.resultadoEleitoral,undefined);
  assert.equal(venceuEleicao2026(p),false);
});
test("não confunde suplência ou voto insuficiente com vitória", () => {
  assert.equal(venceuEleicao2026({eleicao:2026,resultadoEleitoral:{codigoTse:"4",situacaoTse:"NÃO ELEITO"}}),false);
  assert.equal(venceuEleicao2026({eleicao:2026,resultadoEleitoral:{codigoTse:"1",situacaoTse:"NÃO ELEITO"}}),false);
});
const { reconciliarCadastro } = require("../lib/eleicoes/resultado-tse-2026.ts");
const revisao = JSON.parse(readFileSync(path.join(__dirname,"../data/eleicoes/gerado/reconciliacao-2026.json"),"utf8"));
// Conservar os campos anteriores a cada correção. O retrato completo contém
// todos os IDs associados e em revisão, sem depender de links históricos.
const baseRecon = [
  ...dados.grupos.flatMap(g => g.ids.map(id => ({id,eleicao:2026}))),
  ...dados.idsEmRevisao.map(id => {
    const c = revisao.correcoes.find(x=>x.id===id);
    return {id,eleicao:2026,...Object.fromEntries(Object.entries(c?.campos??{}).map(([k,v])=>[k,v.baseVigente]))};
  }),
];
test("reconciliação completa: 412 novas fichas, 76 correções e todos os eleitos", () => {
  assert.equal(revisao.correcoes.length,76);
  assert.equal(revisao.novas.length,412);
  const r = reconciliarCadastro(baseRecon,dados,dados.baseGitBlobSha,revisao);
  assert.equal(r.length,20065);
  assert.equal(r.filter(p=>p.resultadoEleitoralEmRevisao).length,93);
  const vencedores = r.filter(venceuEleicao2026).map(p=>p.id).sort();
  assert.deepEqual(vencedores,eleitos.map(p=>p.id).sort());
  for (const c of revisao.correcoes) {
    const p = r.find(p=>p.id===c.id);
    for(const [k,v] of Object.entries(c.campos)) assert.equal(p[k],v.fonteTse);
  }
  assert.equal(r.find(p=>p.id==="150002553920").situacao,"nao-informada");
});
test("ZIP diferente não aplica correções nem insere fichas", () => {
  const r=reconciliarCadastro(baseRecon,dados,dados.baseGitBlobSha,{...revisao,sha256Zip:"incompativel"});
  assert.equal(r.length,baseRecon.length);
  assert.equal(r.filter(p=>p.resultadoEleitoralEmRevisao).length,169);
});
test("divergência do valor anterior ou nova ficha duplicada impede associação", () => {
  const base = baseRecon.map(p=>p.id===revisao.correcoes[0].id ? {...p,numero:-999,nomeCompleto:"DIVERGENTE"} : p);
  assert.throws(()=>reconciliarCadastro(base,dados,dados.baseGitBlobSha,revisao));
  const copia=structuredClone(revisao);
  copia.novas[0].id=baseRecon[0].id;
  assert.throws(()=>reconciliarCadastro(baseRecon,dados,dados.baseGitBlobSha,copia));
});
