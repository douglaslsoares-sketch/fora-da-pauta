const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const rodape = read("components/RodapeEcossistema.tsx");

test("AJA inicia recolhido e controla as ações do rodapé", () => {
  assert.match(rodape, /\[aberto, setAberto\] = useState\(false\)/);
  assert.match(rodape, /aria-expanded=\{aberto\} aria-controls=\{acoesId\}/);
  assert.match(rodape, /setAberto\(anterior => !anterior\)/);
  assert.match(rodape, /<nav id=\{acoesId\} hidden=\{!aberto\}/);
  assert.match(rodape, />\s*AJA\s*<svg/);
  assert.match(rodape, /evento\.key === "Escape"/);
});

test("ações mantêm compartilhamento e QR Code contextuais, manifestação e apoio", () => {
  const acoes = rodape.slice(rodape.indexOf("<nav id="), rodape.indexOf("</nav>"));
  assert.match(acoes, /<BotaoCompartilharWhatsApp mensagem=\{url\}/);
  assert.match(acoes, /setQr\(true\)/);
  assert.match(acoes, /\/espaco-de-escuta\?origem=.*encodeURIComponent\(path\)/);
  assert.match(acoes, /base\+"\/loja":"\/loja"/);
  assert.match(rodape, /setUrl\("https:\/\/foradapauta\.org"\+window\.location\.pathname\)/);
  assert.match(rodape, /apresentacao\?"\/qr\/fora-da-pauta\.svg"/);
  assert.match(rodape, /encodeURIComponent\(url\)/);
  assert.match(rodape, /antesDeCompartilhar=\{editorial\?/);
});

test("instalação usa o manifesto principal e não o de um módulo", () => {
  assert.match(rodape, /<InstalarAplicativo compacto comAvisos \/>/);
  assert.match(rodape, /window\.location\.assign\("\/\?acao=instalar#menu"\)/);
  assert.match(read("components/InstalarAplicativo.tsx"), /beforeinstallprompt/);
  assert.equal(JSON.parse(read("public/manifest.webmanifest")).id, "/");
});
