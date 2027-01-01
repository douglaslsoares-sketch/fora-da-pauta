const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");

test("menu exibe iniciativa Políticos e apenas um link textual discreto para os demais conteúdos",()=>{
 const menu=read("components/MenuPrincipal.tsx");
 assert.match(menu,/href="\/politicos"/);
 assert.match(menu,/Fiscalize seus representantes e o uso do dinheiro público\./);
 assert.equal((menu.match(/href="\/demais-conteudos"/g)||[]).length,1);
 assert.match(menu,/href="\/demais-conteudos"[^>]*>Dê mais conteúdos<\/Link>/);
 assert.doesNotMatch(menu,/href="\/(editoriais|mentira|por-que-estamos-aqui)"/);
 const abertura=menu.slice(0,menu.indexOf('<section id="menu"'));
 assert.doesNotMatch(abertura,/Dê mais conteúdos/);
});

test("página secundária reúne apresentação e editoriais sem repetir ações do AJA",()=>{
 const pagina=read("app/demais-conteudos/page.tsx");
 assert.match(pagina,/nome: "Conhecer o Fora da Pauta", href: "\/por-que-estamos-aqui"/);
 assert.match(pagina,/nome: "Editoriais", href: "\/editoriais"/);
 assert.match(pagina,/nome: "Mentiras!", href: "\/mentira"/);
 assert.match(pagina,/<RodapeEcossistema base=""/);
 assert.match(pagina,/href="\/#menu"/);
 assert.doesNotMatch(pagina,/InstalarAplicativo|Quero apoiar|CanalAvisos|canal do WhatsApp/);
 assert.match(read("components/SiteChromeRouter.tsx"),/hasInternalHeader = \[[^\]]*"\/demais-conteudos"/);
});
