const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const read = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

test("a entrada prioriza a busca por nome e preserva cobertura e serviços", () => {
  const fonte = read("app/politicos/page.tsx");
  const busca = fonte.indexOf("<AcompanhamentoSite modo=\"escolher\"");
  const filtros = fonte.indexOf('href="/politicos/pesquisar"');
  const cobertura = fonte.indexOf('href="/politicos/cobertura"');
  const dinheiro = fonte.indexOf('href="/politicos/dinheiro-publico/brasil"');
  assert.ok(busca >= 0 && busca < filtros && filtros < cobertura && cobertura < dinheiro);
  assert.match(fonte, /cobertura parcial de históricos e canais oficiais/);
  assert.match(fonte, /href="\/politicos\/acompanhados"/);
  assert.match(fonte, /href="\/politicos\/avaliar"/);
});

test("o filtro retorna ao mesmo perfil e não confunde candidatura com eleição", () => {
  const pagina = read("app/politicos/pesquisar/page.tsx");
  const seletor = read("components/CandidateSelector.tsx");
  assert.match(seletor, /resultBasePath === "\/politicos" \? `\/politicos\?perfil=\$\{encodeURIComponent\(candidate\.id\)\}`/);
  assert.match(seletor, /resultBasePath === "\/politicos" \? "Candidatura a "/);
  assert.match(seletor, /resultBasePath === "\/politicos" && candidate\.situacaoEleitoral/);
  assert.match(pagina, /resultBasePath="\/politicos"/);
  assert.match(pagina, /não apenas pessoas eleitas/);
});
