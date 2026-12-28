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
