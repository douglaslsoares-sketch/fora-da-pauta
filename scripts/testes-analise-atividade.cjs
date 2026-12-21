// Node 24+; testes de regras, leitura e limites sem rede ou banco real.
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{pathToFileURL}=require("node:url");
test("atividade: evidência, menções, contexto de grupo, fontes e segurança",async()=>{
 const pasta=fs.mkdtempSync(path.join(os.tmpdir(),"fdp-evidencia-"));
 try {
  fs.writeFileSync(path.join(pasta,"package.json"),'{"type":"module"}');
  for(const nome of ["evidencia-atividade","rss-piloto","localizar-publicacoes","pesquisa-publica","fontes-estaduais","coleta-estadual"]){
    const fonte=fs.readFileSync(path.join(__dirname,"..","lib","eleicoes",nome+".ts"),"utf8").replace(/"\.\/([a-z-]+)"/g,'"./$1.js"');
    fs.writeFileSync(path.join(pasta,nome+".js"),stripTypeScriptTypes(fonte,{mode:"transform"}));
  }
  const m=await import(pathToFileURL(path.join(pasta,"evidencia-atividade.js")));
  const longa="A deputada estadual Ana Modelo (PT) viabilizou um investimento de R$ 150 mil para a associação dos agricultores familiares do distrito de Nova Esperança, em Campo Verde, incluindo a contrapartida da entidade, para adquirir duas máquinas agrícolas.";
  const projeto="Ana Modelo apresentou um projeto de lei.";
  const conjunto=m.analisarAtividade([longa,projeto+" O projeto foi vetado pelo governador.",projeto,"José Exemplo afirmou que Ana Modelo participou.","Ela entregou o relatório.","Ana Modelo apresentou uma emenda?"],["Ana Modelo"]);
  assert.equal(conjunto.atividades.length,2);
  assert.match(conjunto.sugestao,/duas máquinas agrícolas\.$/);
  assert.match(conjunto.evidencia,/\[…\]$/);
  assert.equal(conjunto.atividades[1].contexto,"O projeto foi vetado pelo governador.");
  assert.doesNotMatch(conjunto.atividades[1].sugestao,/vetado/);
  assert.equal(m.analisarAtividade(["Ana Modelo viabilizou um investimento em."],["Ana Modelo"]).sugestao??null,null);
  const perfil=m.analisarAtividade([
    "Temas marcaram o mandato da deputada distrital Ana Modelo (AB).",
    "Ana Modelo apresentou a proposta de transporte. A ideia era ampliar o acesso.",
    "O projeto foi vetado pelo governador. Posteriormente, o Executivo apresentou uma versão que foi aprovada.",
    "Entre as iniciativas de destaque do mandato na área social estão o Programa Exemplo e as medidas de prevenção.",
    "O Programa Exemplo, de autoria da parlamentar, foi sancionado.",
    "Duas leis sancionadas marcam a atuação de Ana Modelo nessa área.",
    "A primeira trata da formação profissional.","A segunda trata da educação.",
    "Ana Modelo propôs também a ampliação do transporte.",
    "Durante a Legislatura, Ana Modelo entrou com uma representação junto ao Tribunal de Contas.",
    "Ana Modelo também anunciou a inspeção das obras."
  ],["Ana Modelo"],"Balanço do mandato de Ana Modelo");
  assert.equal(perfil.atividades.length,8);
  assert.equal(perfil.atividades.filter(x=>x.indireta&&!x.sugestao).length,4);
  assert.match(perfil.atividades[0].contexto,/vetado.*Executivo.*aprovada/);
  assert.doesNotMatch(perfil.sugestao,/aprovada/);
  assert.match(perfil.atividades[1].atividade,/proposta/);
  assert.match(perfil.atividades[2].atividade,/representação/);
  assert.match(perfil.atividades[3].atividade,/anúncio/);
  const investigar=texto=>m.analisarAtividade([texto],["Ana Modelo"]).atividades;
  assert.equal(investigar("Ana Modelo fiscalizou a obra. A deputada solicitou informações.")[1].indireta,true);
  assert.equal(investigar("Ana Modelo apresentou o projeto. O projeto, de sua autoria, foi aprovado.")[1].sugestao,null);
  assert.equal(investigar("Ana Modelo visitou a escola com José Exemplo. O deputado anunciou uma medida.").length,1);
  assert.equal(investigar("Ana Modelo visitou a escola. O deputado José Exemplo anunciou uma medida. O parlamentar pediu informações.").length,1);
  assert.equal(investigar("Ana Modelo visitou a escola. A parlamentar não apresentou o projeto.").length,1);
  const htmlLinks=`<span>Publicado em 19/12/2026 08h00</span>
    <p>Ações marcaram o mandato da deputada distrital Ana Modelo (AB).</p>
    <p>Entre as iniciativas de destaque do mandato estão o <a href="/a">Programa Exemplo</a> e as medidas de conscientização.</p>
    <p>O <a href="/a">Programa Exemplo</a>, de autoria da parlamentar, foi sancionado como a <a href="/b">Lei 100</a>.</p>
    <p><a href="/c">Duas leis sancionadas marcam a atuação de Ana Modelo nessa área</a>. A primeira trata da formação.</p>
    <p>A segunda trata da educação.</p><strong>Mais notícias sobre</strong>`;
  const extraidos=m.extrairParagrafos(htmlLinks,"Câmara Legislativa — DF");
  const revisao=m.analisarAtividade(extraidos,["Ana Modelo"],"Ações do mandato de Ana Modelo");
  assert.equal(revisao.atividades.length,4);
  assert.match(revisao.atividades[0].contexto,/Programa Exemplo,.*Lei 100\./);
  assert.equal(revisao.atividades.filter(x=>x.atividade.includes("lei sancionada")).length,2);
  const casos=[
    ["BA","Editoria: Notícia","Reportagem:"],
    ["TO","18/12/2026 11h18 - Publicado há 2 dias","Galeria"],
    ["DF","Publicado em 19/12/2026 08h00","Mais notícias sobre"],
    ["RN","15/12/2026","Acesso Rápido"],
    ["RR","Postado em 17/12/2026","Texto:"]
  ];
  const corpoTeste="<p>Ana Modelo apresentou um projeto.</p>";
  for(const [uf,inicio,fim] of casos){
    const origem=uf==="DF"?"Câmara Legislativa — DF":"Assembleia Legislativa — "+uf;
    const pagina='<p>Outra chamada</p><span>'+inicio+'</span><figure><p>Legenda</p></figure><p>Foto: Exemplo</p>'+corpoTeste+'<strong>'+fim+'</strong><p>Relacionado</p>';
    assert.deepEqual(m.extrairParagrafos(pagina,origem),["Ana Modelo apresentou um projeto."],uf);
    assert.deepEqual(m.extrairParagrafos(pagina+pagina,origem),[]);
    assert.deepEqual(m.extrairParagrafos(pagina.replace(fim,""),origem),[]);
    assert.deepEqual(m.extrairParagrafos(pagina.replace(corpoTeste,"<b>Notícias relacionadas</b>"+corpoTeste),origem),[]);
    assert.deepEqual(m.extrairParagrafos("<article>"+pagina.replace(corpoTeste,"<b>Notícias relacionadas</b>"+corpoTeste)+"</article>",origem),[]);
    if(uf!=="DF"&&uf!=="TO")continue;
    const base=uf==="DF"?"https://www.cl.df.gov.br/-/exemplo":"https://www.al.to.leg.br/noticia/123/exemplo";
    const rota=uf==="DF"?"/w/exemplo":"/noticia/gabinete/ana/123/exemplo";
    let chamadas=0,sinal;
    const lida=await m.obterConteudoArtigo(base,origem,async(u,o)=>{
      chamadas++;
      if(chamadas===1){
        assert.equal(o.redirect,"manual");sinal=o.signal;
        return new Response(null,{status:302,headers:{location:rota}});
      }
      assert.equal(u,new URL(rota,base).href);
      assert.equal(o.redirect,"error");assert.equal(o.signal,sinal);
      return new Response(pagina,{headers:{"Content-Type":"text/html;charset=utf-8"}});
    });
    assert.deepEqual(lida.paragrafos,["Ana Modelo apresentou um projeto."],uf+" "+lida.diagnostico);
    assert.equal(chamadas,2);
    for(const location of ["https://externo.example"+rota,rota+"-outra",rota+"?link=x",base,base.replace("https:","http:"),rota+"#x",...(uf==="TO"?[rota.replace("123","456")]:[])]){
      let n=0;
      const rejeitada=await m.obterConteudoArtigo(base,origem,async()=>{n++;return new Response(null,{status:301,headers:{location}});});
      assert.equal(n,1);assert.match(rejeitada.diagnostico,/Redirecionamento/);
    }
  }
  const nomes=["José Exemplo","José Exemplo da Silva"];
  const analise=frase=>m.analisarAtividade([frase],nomes);
  assert.equal(analise("O deputado José Exemplo apresentou um projeto de lei.").estado,"possivel-atividade");
  assert.match(analise("José Exemplo votou contra a proposta.").atividade,/votação/);
  assert.equal(analise("José Exemplo não apresentou um projeto.").estado,"somente-mencao");
  assert.equal(analise("A deputada citou José Exemplo ao apresentar um projeto.").estado,"somente-mencao");
  assert.equal(analise("O repórter perguntou se José Exemplo participou do ato.").estado,"somente-mencao");
  assert.equal(analise("José Exemplo participou de um ato?").estado,"somente-mencao");
  assert.equal(analise("José ExemploX apresentou um projeto.").estado,"texto-indisponivel");
  // Padrões reproduzidos com nomes de teste: função, cargo, partido e verbo.
  const pedido=analise("Durante a votação, o relator da matéria na Câmara, deputado José Exemplo (MDB-GO), pediu a rejeição das alterações aprovadas.");
  assert.match(pedido.atividade,/pedido/);
  assert.match(pedido.evidencia,/José Exemplo.*pediu a rejeição/);
  assert.equal(pedido.sugestao,"Segundo a reportagem, José Exemplo pediu a rejeição das alterações aprovadas.");
  const declaracao=analise("O relator do Orçamento, senador José Exemplo (MDB-AM), disse que foram incluídas despesas no texto.");
  assert.match(declaracao.atividade,/declaração/);
  assert.match(declaracao.evidencia,/José Exemplo.*disse que/);
  assert.equal(declaracao.sugestao,"Segundo a reportagem, José Exemplo disse que foram incluídas despesas no texto.");
  assert.equal(analise("José Exemplo disse que Ana Modelo votou contra a proposta.").sugestao,"Segundo a reportagem, José Exemplo disse que Ana Modelo votou contra a proposta.");
  assert.equal(analise("José Exemplo pediu a rejeição das alterações").sugestao,null);
  assert.equal(analise("José Exemplo declarou: “A proposta precisa mudar”.").sugestao,null);
  assert.equal(analise("José Exemplo pediu "+("detalhes adicionais ".repeat(15))+"sobre a proposta.").sugestao,null);
  assert.match(analise("Na Câmara, deputado José Exemplo (PT-PR) solicitou informações.").atividade,/pedido/);
  assert.match(analise("Nesta quarta-feira (16), durante a audiência pública, José Exemplo pediu melhorias.").atividade,/pedido/);
  assert.match(analise("Durante a discussão da proposta, José Exemplo apresentou uma emenda.").atividade,/iniciativa/);
  assert.match(analise("No plenário, José Exemplo votou contra a proposta.").atividade,/votação/);
  assert.match(analise("Durante uma manifestação pública, José Exemplo criticou o projeto.").atividade,/posição/);
  assert.match(analise("Em entrevista, José Exemplo declarou: “A proposta precisa mudar”.").atividade,/declaração/);
  assert.match(analise("O ativista José Exemplo organizou um debate público.").atividade,/organização/);
  assert.match(analise("José Exemplo se reuniu com representantes da comunidade.").atividade,/reunião/);
  assert.match(analise("José Exemplo (PT/PR) criticou o projeto.").atividade,/posição/);
  assert.match(analise("José Exemplo disse que outra pessoa votou contra o projeto.").atividade,/declaração/);
  for(const frase of [
    "O relator do projeto, deputado José Exemplo (PT-PR), não pediu a rejeição.",
    "A relatora Ana Modelo, ao mencionar José Exemplo (PT-PR), pediu a rejeição.",
    "Segundo José Exemplo, a deputada Ana Modelo pediu a rejeição.",
    "Durante a votação, segundo Ana Modelo, José Exemplo pediu a rejeição.",
    "Durante a votação, José Exemplo foi mencionado pela deputada Ana Modelo, que pediu a rejeição.",
    "José Exemplo e Ana Modelo foram citados; a relatora pediu a rejeição.",
    "José Exemplo (PT-PR) teria pedido a rejeição.",
    "José Exemplo foi criticado por Ana Modelo.",
    "José Exemplo pediu a rejeição?",
    "“José Exemplo pediu a rejeição”, afirmou Ana Modelo.",
    "Ana Modelo afirmou: “A proposta mudou. José Exemplo pediu a rejeição”.",
    "Ana Modelo afirmou: “A proposta mudou. José Exemplo disse que mudaria”."

  ]) assert.equal(analise(frase).estado,"somente-mencao",frase);
  const grupo=analise("Durante o dia, autoridades estiveram na comunidade para prestar homenagens ao líder. Entre elas, a deputada Ana Modelo e o deputado José Exemplo.");
  assert.match(grupo.atividade,/homenagem/);
  assert.match(grupo.evidencia,/José Exemplo/);
  assert.equal(grupo.sugestao,"A reportagem inclui José Exemplo entre as autoridades presentes na homenagem ao líder.");
  assert.equal(analise("Durante o dia, autoridades estiveram na comunidade para prestar homenagens ao líder. Entre elas, pessoas protestaram contra José Exemplo.").sugestao,null);
  assert.equal(analise("Autoridades discutiram propostas. Entre elas, José Exemplo.").estado,"somente-mencao");
  assert.equal(m.analisarAtividade([],nomes).estado,"texto-indisponivel");
  const audio="https://www12.senado.leg.br/noticias/audios/2026/12/plano-nacional-de-cultura-2026-2036-e-sancionado";
  const agencia="Agência Senado — Últimas notícias";
  const fraseAudio="O presidente da República, Luiz Inácio Lula da Silva, sancionou a Lei 15.584.";
  const audioHtml='<p>Chamada.</p><span>Equipe | 18/12/2026, 16h43</span><p>'+fraseAudio+'</p><b>Opções:</b> <a>Download</a><p>Mais notícias.</p>';
  const ouvir=async h=>m.obterParagrafosArtigo(audio,agencia,async()=>new Response(h,{headers:{"Content-Type":"text/html"}}));
  assert.deepEqual(await ouvir(audioHtml),[fraseAudio]);
  assert.deepEqual(await ouvir(audioHtml+audioHtml),[]);
  assert.deepEqual(await ouvir(audioHtml.replace("Opções:","")),[]);
  assert.equal(m.urlArtigoPermitida(audio.replace("/12/","/13/"),agencia),null);
  assert.equal(m.urlArtigoPermitida(audio+".mp3",agencia),null);
  assert.match(m.analisarAtividade([fraseAudio],["Luiz Inácio Lula da Silva","Lula"]).atividade,/sanção/);
  const pessoa=["Airton Ramon Alves da Silva Lima","Ramon Lima"];
  const parcial=m.analisarAtividade(["Ramon Lima Ribeiro apresentou um projeto."],pessoa);
  assert.equal(parcial.estado,"somente-mencao");
  assert.match(parcial.diagnostico,/parcial/);
  assert.equal(m.analisarAtividade(["Ramon Lima Ribeiro escreveu o estudo.","Ramon Lima apresentou um projeto."],pessoa).estado,"possivel-atividade");
  const antigo="https://agenciabrasil.ebc.com.br/meio-ambiente/noticia/2026-12/transposicao-do-velho-chico-agiu-como-seguro-durante-seca-diz-estudo";
  assert.equal(m.urlArtigoPermitida(antigo,"Agência Brasil — Últimas notícias"),antigo.replace("agiu-como-seguro","protegeu-cidades"));
  const fonte="Agência Brasil — Política",url="https://agenciabrasil.ebc.com.br/politica/noticia/2026-12/exemplo";
  assert.equal(m.urlArtigoPermitida(url,fonte),url);
  assert.equal(m.urlArtigoPermitida("https://agenciabrasil.ebc.com.br/redirect?url=https://example.org",fonte),null);
  assert.equal(m.urlArtigoPermitida("https://external.example/politica/noticia/2026-12/exemplo",fonte),null);
  assert.equal(m.urlArtigoPermitida(url,"não cadastrada"),null);
  const html='<html><nav><p>José Exemplo inventou um fato</p></nav><article><p>José Exemplo apresentou uma emenda.</p><script>Fake</script><p>Texto &amp; exemplo</p></article></html>';
  assert.deepEqual(m.extrairParagrafos(html),["José Exemplo apresentou uma emenda.","Texto & exemplo"]);
  assert.deepEqual(m.extrairParagrafos("<main><p>José Exemplo afirmou algo</p></main>"),[]);
  // Estrutura verificada no site da Agência Brasil: DIV conteudo-noticia,
  // múltiplas DIVs aninhadas, parágrafos internos e notícias relacionadas fora.
  const ebc='<main><div id="node-123"><div class="conteudo-noticia"><div class="imagem"><div>Legenda</div></div><p>Durante o dia, autoridades estiveram na comunidade para prestar homenagens ao líder. Entre elas, a deputada Ana Modelo e José Exemplo.</p><div class="foto"><div>Crédito</div></div><p>Outro parágrafo da matéria.</p></div><div class="relacionadas"><p>José Exemplo afirmou algo não relacionado.</p></div></div></main>';
  const leitura=await m.obterConteudoArtigo(url,fonte,async()=>new Response(ebc,{headers:{"content-type":"text/html"}}));
  assert.equal(leitura.diagnostico,null);assert.equal(leitura.paragrafos.length,2);
  assert.match(m.analisarAtividade(leitura.paragrafos,nomes).atividade,/homenagem/);
  assert.deepEqual(m.extrairParagrafos(ebc,"Agência Senado — Últimas notícias"),[]);
  const fonteAL="Assembleia Legislativa — AL",fonteSenado="Agência Senado — Últimas notícias",fonteCamara="Agência Câmara — Últimas notícias";
  const fora='<p>Nome em notícia relacionada.</p>';
  const corpo='<p>José Exemplo participou de reunião.</p><div><p>Outro trecho editorial.</p></div>';
  const al='<div id="content-core"><div id="parent-fieldname-image">Legenda</div><div id="parent-fieldname-text" class="plain">'+corpo+'</div></div>'+fora;
  assert.deepEqual(m.extrairParagrafos(al,fonteAL),["José Exemplo participou de reunião.","Outro trecho editorial."]);
  assert.deepEqual(m.extrairParagrafos(al.replace('content-core','outro'),fonteAL),[]);
  assert.deepEqual(m.extrairParagrafos(al.replace('parent-fieldname-text','outro'),fonteAL),[]);
  assert.deepEqual(m.extrairParagrafos(al+al,fonteAL),[]);
  const ro="Assembleia Legislativa — RO";
  const claudia=["Cláudia Regina Abreu","Cláudia de Jesus"];
  const noticiaRO=(texto,credito)=>'<p>Outra matéria.</p><div>Compartilhar:</div><div>Legenda (Foto: Fulano)</div><div>'+texto+'</div><div>'+credito+' Assessoria parlamentar</div><p>Rodapé.</p>';
  const investimento=m.extrairParagrafos(noticiaRO("A deputada estadual Cl&aacute;udia de Jesus (PT) viabilizou um investimento de R$ 150 mil.","Texto:"),ro);
  assert.deepEqual(investimento,["A deputada estadual Cláudia de Jesus (PT) viabilizou um investimento de R$ 150 mil."]);
  assert.match(m.analisarAtividade(investimento,claudia).atividade,/investimento/);
  const entrega=m.extrairParagrafos(noticiaRO("A deputada estadual Cláudia de Jesus (PT) entregou um trator agrícola à associação.","Texto e Foto:"),ro);
  assert.match(m.analisarAtividade(entrega,claudia).atividade,/equipamento/);
  assert.equal(m.analisarAtividade(["Cláudia de Jesus não entregou um trator."],claudia).estado,"somente-mencao");
  for(const [texto,nomesBusca] of [
    ["Com o [deputado federal André] Janones vamos discutir o tema.",["André Luis Gaspar Janones","André Janones"]],
    ["O presidente [Luiz Inácio] Lula [da Silva] pudesse governar.",["Luiz Inácio Lula da Silva","Lula"]],
    ["[André] Janones apresentou um projeto.",["André Janones"]]
  ]){
    const item=m.analisarAtividade([texto],nomesBusca);
    assert.equal(item.estado,"somente-mencao");assert.match(item.evidencia,/\[/);assert.equal(item.atividade,null);
  }
  const fonteBA="Assembleia Legislativa — BA";
  const alba='<p>Chamada</p><span class="fe-text-size-span"><div><span>Ana Modelo</span> apresentou um projeto.</div><div><br></div><div>Outro trecho.</div><div>Reportagem: José Exemplo</div><div>Edição: Equipe</div></span><p>Outra notícia</p>';
  assert.deepEqual(m.extrairParagrafos(alba,fonteBA),["Ana Modelo apresentou um projeto.","Outro trecho."]);
  assert.deepEqual(m.extrairParagrafos(alba+alba,fonteBA),[]);
  assert.deepEqual(m.extrairParagrafos(alba.replace("Outro trecho.","Leia também"),fonteBA),[]);
  assert.deepEqual(m.extrairParagrafos(alba.replace("Reportagem:","").replace("Edição:",""),fonteBA),[]);
  assert.deepEqual(m.extrairParagrafos(alba.replace("</span><p>Outra","<p>Outra"),fonteBA),[]);
  const fontePI="Assembleia Legislativa — PI",fonteSC="Assembleia Legislativa — SC";
  assert.deepEqual(m.extrairParagrafos(al,fontePI),["José Exemplo participou de reunião.","Outro trecho editorial."]);
  assert.deepEqual(m.extrairParagrafos(al.replace('parent-fieldname-text','outro'),fontePI),[]);
  const sc='<main><div class="lab-single-body mx-auto px-4 mt-5 lab-blog-content"><div class="resumo">'+fora+'</div><div class="blog-content mt-5">'+corpo+'</div>'+fora+'</div><div class="relacionadas">'+fora+'</div></main>';
  assert.deepEqual(m.extrairParagrafos(sc,fonteSC),["José Exemplo participou de reunião.","Outro trecho editorial."]);
  assert.deepEqual(m.extrairParagrafos(sc.replace('lab-single-body','outro'),fonteSC),[]);
  assert.deepEqual(m.extrairParagrafos(sc.replace('blog-content mt-5','outro'),fonteSC),[]);
  assert.deepEqual(m.extrairParagrafos(sc+sc,fonteSC),[]);
  const galeria='<div class="lab-single-body lab-blog-gallery"><p>Foto</p></div>';
  assert.deepEqual(m.extrairParagrafos(galeria+sc+galeria,fonteSC),m.extrairParagrafos(sc,fonteSC));
  assert.deepEqual(m.extrairParagrafos(galeria+sc+sc,fonteSC),[]);
  const senado='<div id="materia"><p>Legenda de imagem.</p><div id="textoMateria">'+corpo+'<p class="text-muted">Agência Senado (Reprodução autorizada mediante citação da Agência Senado)</p></div>'+fora+'</div>';
  assert.deepEqual(m.extrairParagrafos(senado,fonteSenado),["José Exemplo participou de reunião.","Outro trecho editorial."]);
  assert.deepEqual(m.extrairParagrafos(senado+senado,fonteSenado),[]);
  const assinatura='<header><span>Da Agência Câmara</span> - <time>17/12/2026 - 23:18</time></header>';
  const credito='<div>A reprodução das notícias é autorizada desde que contenha a assinatura “Agência Câmara”.</div>';
  const camara='<main>'+fora+assinatura+'<figure><p>Nome na legenda.</p></figure>'+corpo+credito+fora+'</main>';
  assert.deepEqual(m.extrairParagrafos(camara,fonteCamara),["José Exemplo participou de reunião.","Outro trecho editorial."]);
  for(const invalida of [camara.replace(assinatura,''),camara.replace(credito,''),camara.replace(credito,credito+credito),camara.replace(credito,'<h2>Veja também</h2>'+credito),credito+assinatura+corpo])assert.deepEqual(m.extrairParagrafos(invalida,fonteCamara),[]);
  // Estrutura observada na amostra real fornecida pelo mantenedor: o footer
  // fica fora da section, há articles auxiliares e figuras dentro do corpo.
  // Conteúdo desta fixture é sintético, sem incorporar a matéria original.
  const camaraAtual='<main><div class="noticias-conteiner ds-portal-content"><article class="materia" id="content-noticia"><section class="materia__identificacao">'+assinatura+'</section><aside><article>'+fora+'</article></aside><div class="materia__container-colunas"><section class="materia__corpo"><figure><figcaption><p>Nome na legenda.</p></figcaption></figure>'+corpo+'</section><footer class="materia__disclaimer">'+credito+'</footer></div></article><aside>'+fora+'</aside><article>'+fora+'</article></div></main>';
  assert.deepEqual(m.extrairParagrafos(camaraAtual,fonteCamara),["José Exemplo participou de reunião.","Outro trecho editorial."]);
  assert.deepEqual(m.extrairParagrafos(camaraAtual.replace('content-noticia','outro'),fonteCamara),[]);
  assert.deepEqual(m.extrairParagrafos(camaraAtual.replace('materia__corpo','outro'),fonteCamara),[]);
  assert.deepEqual(m.extrairParagrafos(camaraAtual+camaraAtual,fonteCamara),[]);
  assert.deepEqual(m.extrairParagrafos('<article>'+fora+'</article>',fonteCamara),[]);
  assert.deepEqual(m.extrairParagrafos(camara,fonteSenado),[]);
  assert.match((await m.obterConteudoArtigo(url,fonte,async()=>new Response("<main>sem corpo</main>",{headers:{"content-type":"text/html"}}))).diagnostico,/estrutura editorial/);
  assert.match((await m.obterConteudoArtigo(url,fonte,async()=>new Response("Erro",{status:403}))).diagnostico,/HTTP 403/);
  assert.deepEqual(await m.obterParagrafosArtigo(url,fonte,async(_,opts)=>{assert.equal(opts.redirect,"error");return new Response(html,{headers:{"content-type":"text/html"}})}),m.extrairParagrafos(html));
  assert.deepEqual(await m.obterParagrafosArtigo(url,fonte,async()=>new Response("x".repeat(1500001),{headers:{"content-type":"text/html"}})),[]);
 }finally{fs.rmSync(pasta,{recursive:true,force:true});}
});

test("análise em lote, separação da triagem, repetição e consulta persistida simuladas",async()=>{
 const pasta=fs.mkdtempSync(path.join(os.tmpdir(),"fdp-analise-db-"));
 const env=process.env.VERCEL_ENV,fetchAnterior=global.fetch;
 try{
  fs.writeFileSync(path.join(pasta,"package.json"),'{"type":"module"}');
  for(const nome of ["analise-referencias","evidencia-atividade","rss-piloto","localizar-publicacoes","pesquisa-publica","fontes-estaduais","coleta-estadual"]){
    const fonte=fs.readFileSync(path.join(__dirname,"..","lib","eleicoes",nome+".ts"),"utf8").replace('import "server-only";','').replace(/@\/lib\/eleicoes\//g,"./").replace(/@\/lib\/interesses\/db/g,"./db").replace(/"\.\/([a-z-]+)"/g,'"./$1.js"');
    fs.writeFileSync(path.join(pasta,nome+".js"),stripTypeScriptTypes(fonte,{mode:"transform"}));
  }
  fs.writeFileSync(path.join(pasta,"acompanhamento-politico.js"),'export const candidaturasPorId=new Map([["1",{nomeCompleto:"José Exemplo da Silva",nomeUrna:"José Exemplo"}],["2",{nomeCompleto:"Ana Modelo",nomeUrna:"Ana Modelo"}]]);');
  const chave1="a".repeat(64),chave2="b".repeat(64);
  fs.writeFileSync(path.join(pasta,"db.js"),'export const resultados=new Map();export const refs='+JSON.stringify([{chave:chave1,candidatura_id:"1",fonte:"Agência Brasil — Política",fonte_url:"https://agenciabrasil.ebc.com.br/politica/noticia/2026-12/exemplo"},{chave:chave2,candidatura_id:"2",fonte:"Agência Brasil — Política",fonte_url:"https://agenciabrasil.ebc.com.br/politica/noticia/2026-12/exemplo"}])+';export async function sql(strings,...v){const q=strings.join("?");if(q.includes("pg_try_advisory"))return [{adquirida:true}];if(q.startsWith("SELECT to_regclass"))return [{existe:true}];if(q.startsWith("CREATE")||q.startsWith("ALTER"))return [];if(q.startsWith("SELECT r.chave")){if(q.includes("r.chave=?"))return refs.filter(r=>r.chave===v[0]);if(!q.includes("ORDER BY (a.chave IS NULL) DESC"))throw Error("Referências inéditas precisam vir primeiro");const corrigida=r=>resultados.get(r.chave)?.estado==="texto-indisponivel"&&((resultados.get(r.chave)?.versao<6&&["Agência Senado — Últimas notícias","Assembleia Legislativa — AL"].includes(r.fonte))||(resultados.get(r.chave)?.versao<7&&["Assembleia Legislativa — PI","Assembleia Legislativa — SC"].includes(r.fonte))||(resultados.get(r.chave)?.versao<8&&r.fonte==="Agência Câmara — Últimas notícias")||(resultados.get(r.chave)?.versao<9&&["Câmara Legislativa — DF","Assembleia Legislativa — TO","Assembleia Legislativa — RN","Assembleia Legislativa — RR"].includes(r.fonte))||(resultados.get(r.chave)?.versao<10&&["Assembleia Legislativa — BA","Assembleia Legislativa — SC"].includes(r.fonte)));const atualizar=r=>resultados.get(r.chave)?.versao<v[0]&&["possivel-atividade","somente-mencao"].includes(resultados.get(r.chave)?.estado);return refs.filter(r=>!resultados.has(r.chave)||resultados.get(r.chave).versao<5||atualizar(r)||corrigida(r)||(resultados.get(r.chave).estado==="texto-indisponivel"&&v[1]===true)).sort((a,b)=>Number(!resultados.has(b.chave))-Number(!resultados.has(a.chave))||Number(atualizar(b))-Number(atualizar(a))||Number(resultados.get(b.chave)?.estado==="possivel-atividade")-Number(resultados.get(a.chave)?.estado==="possivel-atividade")||Number(corrigida(b))-Number(corrigida(a))).slice(0,v[3]);}if(q.startsWith("INSERT INTO public.politicos_analise_referencia")){for(const r of JSON.parse(v[1])){const anterior=resultados.get(r.chave);resultados.set(r.chave,r.estado==="texto-indisponivel"&&anterior?.estado==="possivel-atividade"?{...anterior,versao:v[0],diagnostico:"Fonte indisponível na atualização; análise anterior preservada."}:{...r,apuracoes:anterior?.apuracoes,versao:v[0]});}return [];}if(q.startsWith("UPDATE public.politicos_analise_referencia")){const a=resultados.get(v[1]);if(!a?.atividades?.some(x=>x.id===JSON.parse(v[2])[0].id))return [];a.apuracoes={...a.apuracoes,...JSON.parse(v[0])};return [{chave:v[1]}];}if(q.startsWith("SELECT chave,estado"))return JSON.parse(v[0]).map(k=>resultados.get(k)).filter(Boolean);throw Error("SQL inesperado");} sql.begin=async fn=>fn(sql);');
  process.env.VERCEL_ENV="production";let requisicoes=0;
  global.fetch=async()=>{requisicoes++;return new Response("<article><p>José Exemplo apresentou um projeto. A proposta mencionou Ana Modelo.</p></article>",{headers:{"Content-Type":"text/html"}});};
  const m=await import(pathToFileURL(path.join(pasta,"analise-referencias.js")));
  const db=await import(pathToFileURL(path.join(pasta,"db.js")));
  db.resultados.set(chave1,{chave:chave1,estado:"texto-indisponivel",versao:1});
  db.resultados.set(chave2,{chave:chave2,estado:"somente-mencao",versao:3});
  const r=await m.analisarReferenciasPoliticas();assert.equal(r.analisadas,2);assert.equal(r.possiveis,1);assert.equal(requisicoes,1);
  const a=await m.consultarAnalisesReferencias([chave1,chave2]);assert.equal(a[chave1].atividades.length,1);assert.equal(a[chave1].estado,"possivel-atividade");assert.equal(a[chave1].sugestao,"Segundo a reportagem, José Exemplo apresentou um projeto.");assert.equal(a[chave2].estado,"somente-mencao");
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);assert.equal(requisicoes,1);
  db.resultados.set(chave1,{chave:chave1,estado:"possivel-atividade",versao:4});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,1);
  assert.equal((await m.analisarReferenciasPoliticas(chave1)).analisadas,1);
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:5});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  assert.equal((await m.analisarReferenciasPoliticas(undefined,true)).analisadas,1);
  // A versão 7 preserva as retentativas pendentes da versão 6.
  db.resultados.set(chave1,{chave:chave1,estado:"texto-indisponivel",versao:5});
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:5});
  const refAnterior={...db.refs[1]};
  db.refs[1].fonte="Assembleia Legislativa — AL";db.refs[1].fonte_url="https://www.al.al.leg.br/comunicacao/noticias/exemplo";
  global.fetch=async()=>new Response('<div id="content-core"><div id="parent-fieldname-text"><p>Ana Modelo apresentou um projeto.</p></div></div>',{headers:{"Content-Type":"text/html"}});
  assert.equal((await m.analisarReferenciasPoliticas(undefined,false,1)).analisadas,1);
  assert.equal(db.resultados.get(chave2).estado,"possivel-atividade");
  assert.equal(db.resultados.get(chave2).versao,12);
  assert.equal(db.resultados.get(chave1).versao,5);
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  // A versão 6 de AL não ganha nova tentativa automática, enquanto PI/SC ganham.
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:6});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  db.refs[1].fonte="Assembleia Legislativa — PI";db.refs[1].fonte_url="https://www.al.pi.leg.br/comunicacao/noticias/exemplo";
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,1);
  assert.equal(db.resultados.get(chave2).estado,"possivel-atividade");
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:6});
  db.refs[1].fonte="Assembleia Legislativa — SC";db.refs[1].fonte_url="https://www.alesc.sc.gov.br/agencia/noticia/exemplo/";
  global.fetch=async()=>new Response('<div class="lab-single-body"><div class="blog-content"><p>Ana Modelo apresentou um projeto.</p></div></div>',{headers:{"Content-Type":"text/html"}});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,1);
  assert.equal(db.resultados.get(chave2).estado,"possivel-atividade");
  assert.equal(db.resultados.get(chave1).versao,5);
  // A versão 9 de SC reabre uma vez. A versão 9 de TO fica intacta.
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:9});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,1);
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  db.refs[1].fonte="Assembleia Legislativa — TO";
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:9});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  db.refs[1].fonte="Agência Câmara — Últimas notícias";
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:7});
  db.refs[1].fonte="Agência Câmara — Últimas notícias";db.refs[1].fonte_url="https://www.camara.leg.br/noticias/12345-exemplo";
  global.fetch=async()=>new Response('<article id="content-noticia"><section class="materia__corpo"><p>Ana Modelo apresentou um projeto.</p></section></article>',{headers:{"Content-Type":"text/html"}});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,1);
  assert.equal(db.resultados.get(chave2).estado,"possivel-atividade");
  assert.equal(db.resultados.get(chave2).versao,12);
  assert.equal(db.resultados.get(chave1).versao,5);
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  db.resultados.set(chave2,{chave:chave2,estado:"texto-indisponivel",versao:8});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  db.refs[1].fonte="Assembleia Legislativa — BA";
  db.refs[1].fonte_url="https://www.al.ba.gov.br/midia-center/noticias/123";
  global.fetch=async()=>new Response('<span>Editoria: Notícia</span><p>Ana Modelo apresentou um projeto.</p><b>Reportagem:</b>',{headers:{"Content-Type":"text/html;charset=utf-8"}});
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,1);
  assert.equal(db.resultados.get(chave2).estado,"possivel-atividade");
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  Object.assign(db.refs[1],refAnterior);
  global.fetch=async()=>new Response("<article><p>José Exemplo apresentou um projeto. A proposta mencionou Ana Modelo.</p></article>",{headers:{"Content-Type":"text/html"}});
  // Em um lote de uma referência, uma tentativa anterior não bloqueia a inédita.
  db.resultados.set(chave1,{chave:chave1,estado:"texto-indisponivel",versao:5});
  db.resultados.delete(chave2);
  assert.equal((await m.analisarReferenciasPoliticas(undefined,true,1)).analisadas,1);
  assert.equal(db.resultados.get(chave2).estado,"somente-mencao");
  assert.equal(db.resultados.get(chave1).estado,"texto-indisponivel");
  await m.analisarReferenciasPoliticas(chave1);
  db.resultados.get(chave1).versao=10;
  db.resultados.get(chave2).versao=10;
  global.fetch=async()=>new Response("<article><p>José Exemplo apresentou um projeto. José Exemplo entregou uma ambulância. A proposta mencionou Ana Modelo.</p></article>",{headers:{"Content-Type":"text/html"}});
  assert.equal((await m.analisarReferenciasPoliticas(undefined,false,1)).analisadas,1);
  assert.equal(db.resultados.get(chave1).atividades.length,2);
  const [um,dois]=db.resultados.get(chave1).atividades;
  const apurar=(id,estado,notas)=>m.salvarApuracaoIndividual({chave:chave1,id,estado,notas});
  assert.equal(await apurar(um.id,"publicada",""),"invalida");
  assert.equal(await apurar("0".repeat(64),"pendente",""),"desatualizada");
  assert.equal(await apurar(um.id,"conferida","Verificado"),"salva");
  assert.equal(await apurar(dois.id,"em-apuracao","Ver data"),"salva");
  global.fetch=async()=>new Response("<article><p>José Exemplo entregou uma ambulância. José Exemplo apresentou um projeto. A proposta mencionou Ana Modelo.</p></article>",{headers:{"Content-Type":"text/html"}});
  await m.analisarReferenciasPoliticas(chave1);
  const lidas=(await m.consultarAnalisesReferencias([chave1]))[chave1].atividades;
  assert.equal(lidas[0].apuracao.notas,"Ver data");
  assert.equal(lidas[1].apuracao.estado,"conferida");
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,1);
  assert.equal((await m.analisarReferenciasPoliticas()).analisadas,0);
  global.fetch=async()=>new Response("Erro",{status:503});
  const anterior=db.resultados.get(chave1).sugestao;
  await m.analisarReferenciasPoliticas(chave1);
  assert.equal(db.resultados.get(chave1).estado,"possivel-atividade");assert.equal(db.resultados.get(chave1).sugestao,anterior);
  await assert.rejects(m.analisarReferenciasPoliticas("inválida"));
  process.env.VERCEL_ENV="preview";await assert.rejects(m.analisarReferenciasPoliticas());
 }finally{if(env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=env;global.fetch=fetchAnterior;fs.rmSync(pasta,{recursive:true,force:true});}
});

