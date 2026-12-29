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
test("menu distingue a iniciativa central e os conteúdos de educação cidadã", () => {
  assert.match(menu, /<header[^>]*>[\s\S]*?Enquanto a mídia busca audiência, nós buscamos entender\.<\/p>[\s\S]*?<\/header>/);
  const iniciativa = menu.slice(menu.indexOf('aria-label="Iniciativa principal"'), menu.indexOf('aria-label="Conteúdos educativos"'));
  const educacao = menu.slice(menu.indexOf("const educacao ="), menu.indexOf("export function MenuPrincipal"));
  assert.doesNotMatch(menu, /Nossa iniciativa|É na política que são tomadas decisões/);
  assert.match(iniciativa, /href="\/politicos"/);
  assert.match(iniciativa, /Fiscalize seus representantes e o uso do dinheiro público\./);
  assert.doesNotMatch(iniciativa, /Editoriais|Mentiras!/);
  assert.doesNotMatch(educacao, /Políticos/);
  assert.doesNotMatch(menu, /<h2[^>]*>Educação cidadã contínua<\/h2>/i);
  assert.match(iniciativa, /text-xl font-bold text-\[#F4C64D\]/);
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
test("menu prioriza instalação e o canal próprio de avisos, sem convite ao WhatsApp", () => {
  assert.match(home, /whatsapp\.com\/channel\//);
  assert.match(menu, /<CanalAvisos modo="instalacao"/);
  assert.doesNotMatch(fs.readFileSync("components/CanalAvisos.tsx", "utf8"), /whatsapp\.com\/channel\//);
  assert.match(menu, /<InstalarAplicativo[^>]*comAvisos[\s\S]*<CanalAvisos/);
  assert.match(admin, /AdminLogin/);
});

test("QR Code do menu apresenta o endereço inicial sem hash e usa imagem local", () => {
  assert.match(rodape, /apresentacao=base===""&&path==="\/"/);
  assert.match(rodape, /apresentacao\?"\/qr\/fora-da-pauta\.svg"/);
  assert.match(rodape, /apresentacao\?"https:\/\/foradapauta\.org\/":url/);
  assert.match(rodape, /QR Code da apresentação/);
  assert.ok(fs.existsSync("public/qr/fora-da-pauta.svg"));
});

test("link institucional permanece antes da instalação e dos avisos", () => {
  const link = menu.indexOf('href="/por-que-estamos-aqui"');
  assert.ok(link > menu.indexOf('aria-label="Conteúdos educativos"'));
  assert.ok(link < menu.indexOf("<InstalarAplicativo"));
  assert.ok(link < menu.indexOf("<CanalAvisos"));
  assert.equal(menu.match(/href="\/por-que-estamos-aqui"/g).length, 1);
});

test("mensagem sobre compreender a realidade aparece no menu, não na abertura", () => {
  const abertura = menu.slice(menu.indexOf('aria-labelledby="titulo-acolhimento"'), menu.indexOf('<section id="menu"'));
  assert.doesNotMatch(abertura, /Educação cidadã contínua|Enquanto a mídia busca audiência/i);
  assert.match(abertura, /Se a pauta é vender, estamos fora dela\./);
  assert.match(abertura, /href="#menu"[^>]*>\s*Entrar\s*<\/a>/);
  assert.doesNotMatch(abertura, /Nosso propósito|Nosso compromisso|Conhecer é importante|Entender é fundamental|Agir é necessário|É necessário agir/);
  assert.match(menu, /<header[^>]*>[\s\S]*?Enquanto a mídia busca audiência, nós buscamos entender\.<\/p>/);
});

test("o menu público oferece convite associado à instalação e cancelamento discreto de inscrições ativas", () => {
  const fonte = fs.readFileSync("components/CanalAvisos.tsx", "utf8");
  const adminAvisos = fs.readFileSync("app/admin/notificacoes/page.tsx", "utf8");
  assert.match(fonte, /if\(modo==="instalacao"\)return previa\?null:<>/);
  assert.match(fonte, /estado==="ativo"&&<div[\s\S]*?alterar\("desativar"\)[\s\S]*?Desativar avisos/);
  assert.match(fonte, /getRegistration\("\/"\)/);
  assert.match(fonte, /else void verificarInscricaoExistente\(\)/);
  assert.match(fonte, /modo==="administracao"\|\|\(instalado\(\)&&!jaDecidiu\(\)\)/);
  assert.match(fonte, /addEventListener\("appinstalled",aposInstalar\)/);
  assert.match(fonte, /!jaDecidiu\(\)\)setConvite\(true\)/);
  assert.match(fonte, /function fecharConvite\(\)\{registrarDecisao\(\)/);
  assert.match(fonte, /Sim, quero receber/);
  assert.match(fonte, /Não, obrigado/);
  assert.doesNotMatch(menu, /Configurar avisos|Preferências de avisos/);
  assert.match(adminAvisos, /<CanalAvisos modo="administracao"/);
});
