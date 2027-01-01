const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const vm=require("node:vm");
function carregarEscala(){
 const src=fs.readFileSync("lib/visualizacao/escalas.ts","utf8");
 const out=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const exp={};vm.runInNewContext(out,{exports:exp});return exp.escalaBarras;
}
test("barras usam escala comum, zero conhecido e ausência distinta",()=>{
 const escala=carregarEscala()([100,50,0,null]);
 assert.equal(escala.zero,0);assert.equal(escala.barra(100).width,100);
 assert.equal(escala.barra(50).width,50);assert.equal(escala.barra(0).width,0);
 assert.equal(escala.barra(null),null);assert.equal(escala.barra(NaN),null);
});
test("negativos se desenham à esquerda de zero",()=>{
 const escala=carregarEscala()([-50,150]);
 assert.equal(escala.zero,25);assert.equal(escala.barra(-50).left,0);
 assert.equal(escala.barra(-50).width,25);assert.equal(escala.barra(150).left,25);
 assert.equal(escala.barra(150).width,75);
});
test("todos zero, todos ausentes e percentual com referência de 100",()=>{
 const criar=carregarEscala();
 assert.equal(criar([0,0]).barra(0).width,0);
 assert.equal(criar([null]).barra(null),null);
 assert.ok(Math.abs(criar([41.6,39.5,100]).barra(41.6).width-41.6)<1e-9);
});
test("ilustrações WebP locais e leves",()=>{
 for(const nome of ["variedade-proteinas","mercado-financeiro","meios-informacao","recursos-saude"]){
  const b=fs.readFileSync("public/imagens/publicacoes/"+nome+".webp");
  assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.toString("ascii",8,12),"WEBP");
  assert.ok(b.length<150000);
 }
});
test("o conteúdo textual individual continua disponível e os gráficos usam a fonte já selecionada",()=>{
 for(const p of ["app/politicos/dinheiro-publico/saude/ConsultaSaude.tsx","app/politicos/dinheiro-publico/saude/producao/ConsultaProducao.tsx","app/politicos/dinheiro-publico/saude/contratos/page.tsx","app/politicos/dinheiro-publico/saude/contratos/prestacao-de-contas/page.tsx","app/politicos/dinheiro-publico/brasil/ConsultaTerritorio.tsx"]){
  const s=fs.readFileSync(p,"utf8");assert.match(s,/<GraficoValores/);assert.match(s,/PublicacaoAudioButton/);
 }
 const c=fs.readFileSync("components/GraficoValores.tsx","utf8");
 assert.match(c,/<dt /);assert.match(c,/<dd /);assert.match(c,/aria-hidden="true"/);
});
