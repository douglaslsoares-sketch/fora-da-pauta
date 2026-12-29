const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const menu = fs.readFileSync("components/MenuPrincipal.tsx", "utf8");
const rodape = fs.readFileSync("components/RodapeEcossistema.tsx", "utf8");
const home = fs.readFileSync("components/HomeAcessoTelegram.tsx", "utf8");
const publicacoes = fs.readFileSync("app/edicoes/page.tsx", "utf8");
const admin = fs.readFileSync("app/admin/page.tsx", "utf8");

test("menu de lançamento não oferece recados ainda em validação", () => {
  assert.doesNotMatch(menu, /\/mandar-recado/);
  assert.doesNotMatch(menu, /\/meus-recados/);
});
test("menu apresenta a definição institucional e as três iniciativas", () => {
  assert.match(menu, /Iniciativa de comunicação que busca contribuir para a construção de uma convivência social mais positiva\./);
  assert.match(menu, /nome: "Políticos", href: "\/politicos"/);
  assert.match(menu, /nome: "Editoriais", href: "\/editoriais"/);
  assert.match(menu, /nome: "Mentiras!", href: "\/mentira"/);
});
test("recursos adicionais e participação permanecem no rodapé", () => {
  assert.doesNotMatch(menu, /nome: "Espaço de fala"/);
  assert.match(menu, /<RodapeEcossistema base=""/);
  assert.match(rodape, /\/espaco-de-escuta\?origem=/);
  assert.match(rodape, /Manifeste-se/);
  assert.match(rodape, /https:\/\/wa\.me\/\?text=/);
  assert.match(rodape, /QR Code/);
});
test("publicações não apresentam botão desabilitado quando estão vazias", () => {
  assert.doesNotMatch(menu, /principalDesabilitado/);
  assert.match(publicacoes, /Novas análises em preparação/);
});
test("lançamento mantém a chamada pública ao canal e o acesso administrativo separado", () => {
  assert.match(home, /whatsapp\.com\/channel\//);
  assert.match(menu, /<CanalAvisos/);
  assert.match(fs.readFileSync("components/CanalAvisos.tsx", "utf8"), /whatsapp\.com\/channel\//);
  assert.match(admin, /AdminLogin/);
});
