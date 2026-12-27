// Executar: node scripts/testar-identidade-180.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const source = fs.readFileSync("lib/eleicoes/links-confirmados.ts","utf8");
const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exportsObj = {};
vm.runInNewContext(js,{exports:exportsObj,require:(id)=>id==="./fontes-politicos"?{plataformas:["Instagram"],endereco:(u,rede)=>rede==="Instagram"&&u.startsWith("https://www.instagram.com/")?u:null}:{}});
const verificar=exportsObj.identidadeNoConteudo;
const r={nome:"Pessoa Exemplo",civil:"Pessoa Civil Exemplo",uf:"PR",casa:"Câmara",url:"https://example.org",pessoal:true};
const m='<meta property="og:site_name" content="Pessoa Exemplo">';
const h="<h2>Pessoa Exemplo</h2>", p="<p>Deputada Federal PR</p>";
const casos=[
["legado","<h1>Pessoa Exemplo</h1>"+p,true],
["alternativo",m+h+p,true],
["sem metadado",h+p,false],
["UF divergente",m+h+"<p>Deputada Federal SP</p>",false],
["comentário","<!--"+m+"-->"+h+p,false],
["sem cargo",m+h,false],
["nome diferente",m+"<h2>Outra Pessoa</h2>"+p,false],
["notícia",m+"<article>"+h+p+"</article>",false],
["template",m+"<template>"+h+p+"</template>",false],
["nome civil divergente no metadado",m+"<h2>Pessoa Civil Exemplo</h2>"+p,false]
];
for(const [nome,html,esperado] of casos){assert.equal(verificar(html,r),esperado,nome);console.log("OK",nome);}

const mandato='<h2>Conheça a Deputada Federal Pessoa Exemplo (PARTIDO/PR) e o seu mandato</h2>';
for(const [nome,html,esperado] of [["mandato",mandato,true],["mandato UF divergente",mandato.replace("/PR","/SP"),false],["mandato em notícia","<article>"+mandato+"</article>",false]]){assert.equal(verificar(html,r),esperado,nome);console.log("OK",nome);}

const pessoal='<a href="https://www.instagram.com/pessoal/">Perfil</a>';
const terceiro='<a href="https://www.instagram.com/terceiro/">Outro</a>';
for(const [nome,html,esperado] of [["pessoal",pessoal,1],["artigo",pessoal+"<article>"+terceiro+"</article>",1],["lateral",pessoal+"<aside>"+terceiro+"</aside>",1],["rodapé","<footer>"+pessoal+"</footer>",1],["comentário",pessoal+"<!--"+terceiro+"-->",1],["somente notícia","<article>"+terceiro+"</article>",0]]){assert.equal(exportsObj.extrair(html,true).length,esperado,nome);console.log("OK extração",nome);}
