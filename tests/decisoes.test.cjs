const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("Decisões abre diretamente, preserva links antigos e AJA",()=>{
 const menu=read("components/MenuPrincipal.tsx");
 assert.match(menu,/id="menu"/);
 assert.match(menu,/>Decisões<\/h1>/);
 assert.match(menu,/Quem decide\? O que decide\? Como isso afeta sua vida\?/);
 assert.match(menu,/href="\/politicos"[^>]*>Entrar<\/Link>/);
 assert.match(menu,/href="\/demais-conteudos"[^>]*>Demais conteúdos<\/Link>/);
 assert.match(menu,/<RodapeEcossistema base=""/);
 assert.doesNotMatch(menu,/fdp-abertura-gate|fdp-acolhimento|:has\(#menu:target\)|href="#menu"/);
});
test("Seus representantes consulta por nome ou voz, sem filtros visíveis",()=>{
 const pagina=read("app/politicos/page.tsx");
 assert.match(pagina,/>Seus representantes<\/h1>/);
 assert.match(pagina,/<AcompanhamentoSite modo="escolher" voltarPara="\/politicos" incorporado/);
 assert.doesNotMatch(pagina,/Buscar por estado|<select|type="radio"|\/politicos\/pesquisar/);
 const busca=read("components/CandidateFollowLiveSearch.tsx");
 assert.match(busca,/Digite ou fale/);
 assert.match(busca,/<PesquisaPorVoz onTexto=\{digitar\} compacto/);
 assert.match(busca,/parametrosRepresentantes\(termo, pagina\)/);
});
test("as consultas secundárias e a apresentação institucional permanecem acessíveis",()=>{
 const demais=read("app/demais-conteudos/page.tsx");
 for(const link of ["/editoriais","/mentira","/por-que-estamos-aqui","/politicos/dinheiro-publico/brasil","/politicos/investigacoes","/politicos/acompanhados","/politicos/municipais","/politicos/cobertura","/politicos/avaliar"]) assert.ok(demais.includes(link),link);
 assert.match(read("app/por-que-estamos-aqui/page.tsx"),/Se a pauta é manipular, estamos fora dela/);
});
test("o compartilhamento de perfil mantém o identificador da ficha",()=>{
 const rodape=read("components/RodapeEcossistema.tsx");
 assert.match(rodape,/get\("perfil"\)/);
 assert.match(rodape,/encodeURIComponent\(perfil\)/);
 assert.match(rodape,/mensagem=\{url\}/);
});
