const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {respostaConhecida,normalizarPergunta,validarContato,origemPergunte,perguntaSobreResponsabilidade} = require("../lib/pergunte-modelo.ts");
test("FAQ reconhece apenas perguntas ou variantes confirmadas", () => {
  assert.equal(normalizarPergunta(" O QUE É EMPENHO? "), "o que e empenho");
  assert.equal(respostaConhecida("O que é empenho?").fonte, "/politicos/dinheiro-publico");
  assert.equal(respostaConhecida("O que significa pago em Londrina?"), null);
  assert.equal(respostaConhecida("Quem desviou a emenda?"), null);
});
test("Contato opcional e validação", () => {
  assert.deepEqual(validarContato("nenhum",""),{canal:null,contato:null});
  assert.deepEqual(validarContato("email"," pessoa@example.com "),{canal:"email",contato:"pessoa@example.com"});
  assert.equal(validarContato("email","x@y.com\nbcc:a@example.com"),null);
  assert.deepEqual(validarContato("whatsapp","+55 (43) 99999-9999"),{canal:"whatsapp",contato:"5543999999999"});
  assert.equal(validarContato("whatsapp","(43) 99999-9999"),null);
  assert.equal(validarContato("nenhum","pessoa@example.com"),null);
});
test("origem não permite redirecionamento externo ou link privado", () => {
  assert.equal(origemPergunte("//example.com"),"/");
  assert.equal(origemPergunte("/pergunta/token"),"/");
  assert.equal(origemPergunte("/politicos/dinheiro-publico/brasil"),"/politicos/dinheiro-publico/brasil");
});
test("Pergunte fica somente no AJA e preserva as demais opções",()=>{
  const footer = fs.readFileSync("components/RodapeEcossistema.tsx","utf8");
  const menu = footer.slice(footer.indexOf("<nav id="),footer.indexOf("</nav>"));
  assert.match(menu,/\/pergunte\?origem=/);
  assert.match(menu,/Manifeste-se/);
  assert.match(footer,/hidden=\{!aberto\}/);
});
test("contatos separados e publicação privada protegida no servidor",()=>{
  const api = fs.readFileSync("app/api/pergunte/route.ts","utf8");
  const admin = fs.readFileSync("app/api/admin/perguntas/responder/route.ts","utf8");
  assert.match(api,/dados\.consentimento !== true/);
  assert.match(api,/is_public IS TRUE/);
  assert.match(api,/INSERT INTO public\.pergunte_retornos/);
  assert.match(admin,/rows\[0\]\.is_aja && publishPublicly/);
  assert.match(fs.readFileSync("app/api/admin/perguntas/retorno/route.ts","utf8"),/contato = NULL/);
});

test("identidade de quem conduz o projeto não é divulgada", () => {
  for(const pergunta of [
    "Quem é o responsável pelo Fora da Pauta?",
    "Quem criou o Fora da Pauta?",
    "Quem está por trás do foradapauta.org?",
    "Qual o nome do fundador do Fora da Pauta?",
    "Quem administra este site?",
    "Quem é o dono?",
    "Fulano é o criador do Fora da Pauta?",
    "Qual é a identidade do responsável?"
  ]) {
    const resposta = respostaConhecida(pergunta);
    assert.ok(resposta, pergunta);
    assert.match(resposta.resposta,/não divulgamos a identidade pessoal/);
    assert.equal(resposta.fonte,"/espaco-de-escuta");
  }
  assert.equal(perguntaSobreResponsabilidade("Quem é responsável pela execução de uma emenda?"),false);
  assert.equal(perguntaSobreResponsabilidade("Qual o nome da série do Fora da Pauta?"),false);
  assert.equal(perguntaSobreResponsabilidade("Quem financia o Fora da Pauta?"),false);
  assert.equal(respostaConhecida("O que é o Fora da Pauta?").fonte,"/por-que-estamos-aqui");
});
