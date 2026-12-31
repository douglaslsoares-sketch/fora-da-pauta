const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("modelos públicos textuais oferecem escuta e apontam para conteúdo delimitado",()=>{
  for(const p of [
   "app/politicos/investigacoes/[slug]/page.tsx",
   "app/politicos/dinheiro-publico/page.tsx",
   "app/politicos/historico/[id]/page.tsx",
   "app/historico/[id]/page.tsx",
   "app/politicos/sobre/page.tsx",
   "app/conheca-seu-candidato/[id]/page.tsx",
   "app/conheca-seu-candidato/[id]/proposicoes/page.tsx",
   "app/conheca-seu-candidato/[id]/votacoes/page.tsx",
   "app/eleicoes-2026/candidatos/[candidaturaId]/page.tsx",
   "app/editoriais/[slug]/page.tsx",
   "app/edicoes/[id]/page.tsx",
   "components/ContrapontoTexto.tsx",
   "app/por-que-estamos-aqui/page.tsx",
   "app/o-dia-do-presidente/page.tsx",
   "app/entregas-do-governo/page.tsx",
  ]){
    const s=read(p); assert.match(s,/data-publicacao-texto/,p);
    assert.match(s,/PublicacaoAudioButton|AudioGravadoPublicacao|EditorialLeitura|ArtigoAudioPlayer/,p);
    assert.doesNotMatch(s,/data-editorial-root/,p+" não deve gerar áudio ao visitar");
  }
  assert.match(read("components/EditorialLeitura.tsx"),/PublicacaoAudioButton/);
  assert.match(read("components/ArtigoAudioPlayer.tsx"),/PublicacaoAudioButton/);
  assert.match(read("components/PublicacaoAudio.tsx"),/fdp:audio-start/);
  assert.match(read("components/PublicacaoAudio.tsx"),/onClick=\{iniciar\}/);
  assert.match(read("components/PublicacaoAudio.tsx"),/preload="none"/);
  assert.match(read("components/EditorialAudioSystem.tsx"),/caches\.open\("fdp-audio-v4"\)/);
});
test("preservação das qualificações e exclusão de controles",()=>{
 const s=read("app/politicos/investigacoes/[slug]/page.tsx");
 assert.match(s,/data-leitura-expandir/);
 assert.match(s,/v\.qualificacao/);
 assert.match(s,/caso\.suspeitas/);
 assert.match(s,/não equivalem à condenação/);
 assert.match(read("app/politicos/historico/[id]/page.tsx"),/data-editorial-ignore className="mt-3"/);
});

test("rastreamento narra o texto e a legenda, sem ler filtros e resultados interativos",()=>{
 const s=read("app/politicos/dinheiro-publico/page.tsx");
 assert.match(s,/id="texto-rastreamento" data-publicacao-texto/);
 assert.match(s,/PublicacaoAudioButton rootId="texto-rastreamento"/);
 assert.match(s,/<div data-editorial-ignore><ConsultaEmendas\s*\/><\/div>/);
 assert.match(s,/<p>Dos registros do orçamento aos serviços e obras que chegam à população/);
});
