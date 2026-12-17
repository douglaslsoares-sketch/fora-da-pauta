// Executar após compilar os três módulos para um diretório CommonJS temporário.
// node --test scripts/testes-pesquisa-publica.cjs
const {test}=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
const dir=process.env.FDP_TEST_BUILD;
if (!dir) throw new Error("Defina FDP_TEST_BUILD com o diretório absoluto dos módulos compilados.");
const {lerRssPiloto,consultarFontePiloto,FONTE_PILOTO}=require(path.join(dir,"rss-piloto.js"));
const {localizarPublicacoes}=require(path.join(dir,"localizar-publicacoes.js"));
const pessoas=[{id:"1",nomeCompleto:"José Exemplo da Silva",nomePublico:"José Exemplo"},{id:"2",nomeCompleto:"Ana Exemplo",nomePublico:"Ana"}];
const item=(title,link,desc="")=>`<item><title>${title}</title><link>${link}</link><description>${desc}</description><pubDate>Thu, 17 Dec 2026 12:00:00 GMT</pubDate></item>`;
const rss=(...items)=>`<rss version="2.0"><channel>${items.join("")}</channel></rss>`;
const xml=rss(item("JOSE EXEMPLO &amp; debate","https://example.org/1?utm_source=x"),item("José Exemplo","https://example.org/1#top"),item("Ana participa","https://example.org/2"),item("Outro assunto","https://example.org/3","<![CDATA[<p>Ana Exemplo</p>]]>"));
test("RSS: leitura, entidades, CDATA e data",()=>{const p=lerRssPiloto(xml);assert.equal(p.length,4);assert.equal(p[0].titulo,"JOSE EXEMPLO & debate");assert.equal(p[0].publicadaEm,"2026-12-17T12:00:00.000Z");assert.equal(p[3].texto,"Ana Exemplo")});
test("nomes, deduplicação, prenome isolado e revisão obrigatória",()=>{const p=localizarPublicacoes(pessoas,lerRssPiloto(xml),"2026-12-17");assert.equal(p.length,2);assert.equal(p[0].descoberta.fonteUrl,"https://example.org/1");assert.equal(p[1].descoberta.pessoaId,"2");assert.ok(p.every(x=>x.estado==="aguardando-revisao"&&x.verificacoes.length===7))});
test("homônimos não são confirmados",()=>{const p=localizarPublicacoes([pessoas[0],{...pessoas[0],id:"3"}],lerRssPiloto(xml),"2026-12-17");assert.equal(p.length,2);assert.ok(p.every(x=>x.estado==="aguardando-revisao"))});
test("não aceita URL javascript ou credenciais",()=>{assert.equal(localizarPublicacoes(pessoas,[{titulo:"José Exemplo",url:"javascript:alert(1)"},{titulo:"José Exemplo",url:"https://u:p@example.org"}],"2026-12-17").length,0)});
test("rejeita DTD e HTML",()=>{assert.throws(()=>lerRssPiloto("<!DOCTYPE rss>"+xml));assert.throws(()=>lerRssPiloto("<html>Erro</html>"))});
test("rejeita arquivo excessivo",()=>{assert.throws(()=>lerRssPiloto(rss("a".repeat(1000001))))});
test("coleta simulada do início ao fim",async()=>{const p=await consultarFontePiloto(pessoas,async(url,opts)=>{assert.equal(url,FONTE_PILOTO);assert.equal(opts.redirect,"error");return new Response(xml)});assert.equal(p.length,2)});
test("falha HTTP não significa ausência de fatos",async()=>{await assert.rejects(consultarFontePiloto(pessoas,async()=>new Response("Erro",{status:503})))});

test("base de 20 mil pessoas, aliases e limites de palavras",()=>{
  const base=Array.from({length:20000},(_,i)=>({id:String(i),nomeCompleto:"Pessoa Cadastro "+i,nomePublico:"Nome "+i}));
  const p=localizarPublicacoes(base,[{titulo:"Pessoa Cadastro 12345 e Nome 12345",url:"https://example.org/a"},{titulo:"Pessoa Cadastro 123456",url:"https://example.org/b"}],"2026-12-17");
  assert.equal(p.length,1);assert.equal(p[0].descoberta.pessoaId,"12345");
});
test("RSS só aceita fontes cadastradas",async()=>{
  const {consultarRss}=require(path.join(dir,"rss-piloto.js"));
  await assert.rejects(consultarRss("https://example.org",async()=>{throw Error("não chamar")}),/Fonte não cadastrada/);
});
