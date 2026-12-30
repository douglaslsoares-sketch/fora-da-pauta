const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const raiz = join(__dirname, "../app/politicos/dinheiro-publico/brasil");
const pagina = readFileSync(join(raiz, "page.tsx"), "utf8");
const consulta = readFileSync(join(raiz, "ConsultaTerritorio.tsx"), "utf8");
const entrada = consulta.slice(consulta.indexOf("export function ConsultaTerritorio"));

test("a consulta precede as estatísticas e o escopo complementar", () => {
  assert.ok(pagina.includes("Para onde está indo o nosso dinheiro?"));
  assert.ok(pagina.indexOf("<ConsultaTerritorio/>") < pagina.indexOf("Outros recursos públicos"));
  assert.ok(entrada.indexOf("Buscar município<input") < entrada.indexOf('aria-label="Cobertura nacional"'));
  assert.ok(entrada.indexOf("Município<select") < entrada.indexOf("Acesso rápido a municípios"));
  assert.ok(entrada.indexOf("{cidade&&<section") < entrada.indexOf("Cobertura, metodologia e fontes"));
});

test("estatísticas, metodologia e limites permanecem acessíveis", () => {
  const detalhes = entrada.slice(entrada.indexOf("Cobertura, metodologia e fontes"));
  for (const campo of ["resumo.municipios", "resumo.municipiosComRegistros", "resumo.codigosUnicos", "rastreamento.instrumentos", "rastreamento.cadastros", "rastreamento.recebimentos", "rastreamento.movimentos", "exclusoes.semMunicipioIBGECorrespondente", "SHA-256 CGU"]) {
    assert.ok(detalhes.includes(campo), campo);
  }
  assert.ok(entrada.includes("Pagamento federal não comprova aplicação ou entrega"));
  assert.ok(entrada.includes("Acessar a fiscalização aprofundada de Londrina"));
  assert.ok(detalhes.includes("O parlamentar que indica o recurso não é necessariamente quem recebe ou executa"));
});
