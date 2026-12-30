const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const source = readFileSync(join(__dirname,"../app/politicos/dinheiro-publico/brasil/ConsultaTerritorio.tsx"),"utf8");
const cidade = source.slice(source.indexOf("{cidade&&<section"),source.indexOf("Cobertura, metodologia e fontes"));
const emendas = source.slice(source.indexOf("function DetalhesNacionais"),source.indexOf("export function ConsultaTerritorio"));
const caminho = source.slice(source.indexOf("function Caminho"),source.indexOf("function DetalhesNacionais"));

test("resultado municipal destaca pagamentos sem somar restos a pagar", () => {
  assert.ok(cidade.includes("Pago pela União"));
  assert.ok(cidade.includes("real(cidade[9])"));
  assert.ok(cidade.includes("real(cidade[10])"));
  assert.ok(cidade.indexOf("Pago pela União") < cidade.indexOf("Ver orçamento e critérios deste município"));
  assert.ok(cidade.includes("labels.slice(0,2)"));
  assert.ok(cidade.includes("Não comprova ausência") || cidade.includes("não comprova ausência"));
  assert.ok(cidade.includes("não verificadas automaticamente"));
  assert.ok(cidade.includes("não some os municípios"));
});

test("emendas mostram pagamentos das linhas selecionadas e mantêm os demais dados", () => {
  assert.ok(emendas.includes("real(somar(rs,2))"));
  assert.ok(emendas.includes("real(somar(rs,3))"));
  assert.ok(emendas.includes("rs.some(r=>r.valores[i]===null)?null"));
  assert.ok(emendas.includes("Finalidade informada"));
  assert.ok(emendas.includes("Ver empenhado e liquidado"));
  assert.ok(emendas.includes("apenas às linhas filtradas"));
  assert.ok(emendas.includes("Carregar mais emendas"));
});

test("caminho financeiro permite abrir vínculos e conserva as ressalvas", () => {
  for (const texto of ["Recebedores identificados", "Convênios e pagamentos", "Parcerias registradas", "Aplicação e entrega", "não verificadas automaticamente", "Valores do instrumento inteiro", "documentos fiscais não provam entrega", "Não comprova ausência de transferência"]) {
    assert.ok(caminho.includes(texto),texto);
  }
  assert.ok(caminho.includes("inst.pagamentos.fiscais"));
  assert.ok(caminho.includes("inst.saldo"));
  assert.ok(caminho.includes("r.favorecido"));
});
