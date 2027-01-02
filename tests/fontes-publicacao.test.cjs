const { test } = require("node:test");
const assert = require("node:assert/strict");
const { trechosFonte } = require("../lib/fontesPublicacao.ts");

test("preserva título e fonte e cria hyperlink verificável", () => {
  const texto = "CGU — Transparência: https://www.gov.br/cgu/";
  assert.deepEqual(trechosFonte(texto), [
    { texto: "CGU — Transparência: " },
    { texto: "https://www.gov.br/cgu/", href: "https://www.gov.br/cgu/" },
  ]);
});

test("preserva múltiplas fontes, pontuação, parâmetros e parênteses", () => {
  const fonte = "Fonte (https://example.org/artigo_(2026)), alternativa https://example.org/consulta?a=1&b=2#resultados.";
  const partes = trechosFonte(fonte);
  assert.equal(partes.map(p => p.texto).join(""), fonte);
  assert.deepEqual(partes.filter(p => p.href).map(p => p.href), ["https://example.org/artigo_(2026)", "https://example.org/consulta?a=1&b=2#resultados"]);
});

test("mantém texto sem URLs e não cria links com credenciais", () => {
  for (const fonte of ["Documento impresso.", "javascript:alert(1)", "https://usuario:segredo@example.org/"]) {
    assert.deepEqual(trechosFonte(fonte), [{ texto: fonte }]);
  }
});

test("editorial usa hiperlinks acessíveis sem modificar o conteúdo", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const pagina = fs.readFileSync(path.join(__dirname, "../app/editoriais/[slug]/page.tsx"), "utf8");
  assert.match(pagina, /trechosFonte\(s\)/);
  assert.match(pagina, /href=\{trecho.href\}/);
  assert.match(pagina, /rel="noopener noreferrer"/);
});
