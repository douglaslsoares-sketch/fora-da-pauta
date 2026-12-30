const assert = require("node:assert/strict");
const { test } = require("node:test");
const { fonteVotacaoCamara, pertenceACamara, normalizarContextoVotacaoCamara } = require("../lib/eleicoes/contexto-votacao-camara.ts");

const id = "2119881-463";
test("a consulta só admite identificadores e fontes exatas da Câmara", () => {
  assert.equal(fonteVotacaoCamara(id), "https://dadosabertos.camara.leg.br/api/v2/votacoes/" + id);
  assert.equal(fonteVotacaoCamara("../admin"), null);
  assert.equal(fonteVotacaoCamara("https://outro.example"), null);
  assert.equal(pertenceACamara(id, "https://outro.example/votacoes/" + id), false);
  assert.equal(pertenceACamara(id, fonteVotacaoCamara(id)), true);
});

test("preserva distinção entre objetos possíveis e matérias afetadas", () => {
  const payload = { dados: { id, descricao: "Mantido o texto.", ultimaAberturaVotacao: { descricao: "Abertura registrada." }, objetosPossiveis: [{ id: 10, siglaTipo: "REQ", numero: 12, ano: 2026, ementa: "Ementa de teste" }, { id: 10, siglaTipo: "REQ", numero: 12, ano: 2026 }], proposicoesAfetadas: [{ id: 20, siglaTipo: "PL", numero: 20, ano: 2026 }] } };
  const c = normalizarContextoVotacaoCamara(id, payload);
  assert.equal(c.possiveisObjetos.length, 1);
  assert.equal(c.possiveisObjetos[0].identificacao, "REQ 12/2026");
  assert.equal(c.materiasAfetadas[0].identificacao, "PL 20/2026");
  assert.equal(c.materiasAfetadas[0].ementa, null);
  assert.equal(c.abertura, "Abertura registrada.");
  assert.equal(normalizarContextoVotacaoCamara(id, { dados: { id: "999-1" } }), null);
});

test("não inventa contexto quando os campos estão vazios", () => {
  const c = normalizarContextoVotacaoCamara(id, { dados: { id } });
  assert.equal(c.abertura, null);
  assert.equal(c.possiveisObjetos.length, 0);
  assert.equal(c.materiasAfetadas.length, 0);
});
