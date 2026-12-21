// Node 24+: node --test scripts/testes-coleta-publica.cjs
// Exercita a rotina real com RSS e PostgreSQL simulados; não usa o banco de produção.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {stripTypeScriptTypes}=require("node:module");

test("coleta: parâmetros SQL, persistência, deduplicação, leitura e diagnóstico",async()=>{
  const pasta=fs.mkdtempSync(path.join(os.tmpdir(),"fdp-coleta-"));
  const envAnterior=process.env.VERCEL_ENV;
  const fetchAnterior=global.fetch;
  try {
    fs.writeFileSync(path.join(pasta,"package.json"),'{"type":"module"}');
    const raiz=path.join(__dirname,"..","lib","eleicoes");
    for(const nome of ["coleta-publica","localizar-publicacoes","pesquisa-publica","rss-piloto","evidencia-atividade","acervo-senado","acervo-parana","fontes-estaduais","coleta-estadual"]){
      let fonte=fs.readFileSync(path.join(raiz,nome+".ts"),"utf8");
      fonte=fonte.replace('import "server-only";','')
        .replace(/@\/lib\/eleicoes\//g,"./")
        .replace(/@\/lib\/interesses\/db/g,"./db")
        .replace(/"\.\/([a-z-]+)"/g,'"./$1.js"');
      fs.writeFileSync(path.join(pasta,nome+".js"),stripTypeScriptTypes(fonte,{mode:"transform"}));
    }
    fs.writeFileSync(path.join(pasta,"acompanhamento-politico.js"),
      'export const candidaturasPorId=new Map([["1",{id:"1",nomeCompleto:"José Exemplo da Silva",nomeUrna:"José Exemplo"}]]);export const idsEleitosEm2026=new Set(["1"]);');
    fs.writeFileSync(path.join(pasta,"db.js"),`
      import assert from "node:assert/strict";
      export const referencias=new Map(),historico=[],triagem=new Map(),analises=new Map(),diagnosticos=new Map(),publicadas=new Set(),leituras=new Map(),materias=new Map(),tentadas=new Set();
      import { FONTES_ESTADUAIS } from "./fontes-estaduais.js";
      const estaduais=new Map(FONTES_ESTADUAIS.map(f=>[f.uf,{uf:f.uf,recente:true,tentativa:1}]));
      export function liberarEstados(ufs){for(const uf of ufs)estaduais.delete(uf);}
      export let falhar=false,progresso=null;
      let sequencia=0;
      const senado="Agência Senado — Últimas notícias",parana="Agência Estadual de Notícias — Governo do Paraná";
      const progressos=new Map([[senado+"2022/10",{fonte:senado,periodo:"2022/10",paginas:3}],[senado+"2018/10",{fonte:senado,periodo:"2018/10",paginas:3}],[parana+"2022/10",{fonte:parana,periodo:"2022/10",paginas:1}]]);
      export function habilitarParana(){progressos.delete(parana+"2022/10");}
      export function liberarAcervo(){for(const p of progressos.values())p.recente=false;}
      export function habilitarHistorico(){progressos.delete(senado+"2022/10");progressos.delete(senado+"2018/10");}
      export function falharGravacao(){falhar=true;}
      export async function sql(strings,...valores){
        const query=strings.join("?");
        if(query.includes("pg_try_advisory"))return [{adquirida:true}];
        if(query.startsWith("CREATE")||query.startsWith("ALTER TABLE public.politicos_fontes_estaduais_progresso"))return [];
        if(query.startsWith("SELECT uf,tentada_em"))return [...estaduais.values()];
        if(query.startsWith("INSERT INTO public.politicos_fontes_estaduais_progresso")){
          const [uf,tentada_em,consultada_em,diagnostico_lista]=valores;
          estaduais.set(uf,{uf,tentada_em,diagnostico_lista,consultada_em:consultada_em??estaduais.get(uf)?.consultada_em,recente:true,tentativa:++sequencia});
          return [];
        }
        if(query.startsWith("SELECT periodo,paginas,"))return [...progressos.values()];
        if(query.startsWith("INSERT INTO public.politicos_acervo_progresso")){
          const fonte=valores[0],periodo=valores[1],chave=fonte+periodo;
          const p={fonte,periodo,paginas:valores[2],recente:true,tentativa:++sequencia,ultima_assinatura:valores[3]??progressos.get(chave)?.ultima_assinatura};
          progressos.set(chave,p);if(fonte===senado&&periodo==="2026/11")progresso=p;return [];
        }
        if(query.startsWith("INSERT INTO public.politicos_fila_materias")){
          for(const m of JSON.parse(valores[0]))if(!materias.has(m.url))materias.set(m.url,m);
          return [];
        }
        if(query.startsWith("SELECT q.url,")){
          const atuais=new Set(JSON.parse(valores[0]));
          return [...materias.values()].filter(m=>!atuais.has(m.url)&&!leituras.get(m.url)&&!tentadas.has(m.url)).slice(0,valores[1]);
        }
        if(query.startsWith("SELECT q.fonte,")){
          const totais={};for(const m of materias.values())if(!leituras.get(m.url))totais[m.fonte]=(totais[m.fonte]||0)+1;
          return Object.entries(totais).map(([fonte,total])=>({fonte,total}));
        }
        if(query.startsWith("SELECT url,"))return JSON.parse(valores[0]).filter(u=>leituras.has(u)).map(url=>({url,lida:leituras.get(url),recente:tentadas.has(url)}));
        if(query.startsWith("INSERT INTO public.politicos_leituras_materias")){for(const r of JSON.parse(valores[0])){leituras.set(r.url,r.lida||leituras.get(r.url)===true);tentadas.add(r.url);}return [];}
        if(query.startsWith("INSERT INTO public.politicos_referencias_pesquisa")){
          assert.match(query,/jsonb_to_recordset\\(\\?::text::jsonb\\)/);
          const registros=JSON.parse(valores[0]);assert.ok(Array.isArray(registros));
          if(falhar)throw Object.assign(new Error("valor privado"),{code:"22023"});
          const novas=[];
          for(const r of registros){if(!referencias.has(r.chave)){referencias.set(r.chave,r);novas.push(r);}}
          return novas;
        }
        if(query.startsWith("INSERT INTO public.politicos_coleta_execucoes")){
          assert.match(query,/\\?::text::jsonb/);
          const fontes=JSON.parse(valores[4]);assert.ok(Array.isArray(fontes));
          historico.push({concluida_em:valores[1],pessoas:valores[2],eleitos:valores[3],fontes,novas:valores[5]});
          return [];
        }
        if(query.startsWith("SELECT concluida_em"))return historico.slice(-1);
        if(query.includes("AS publicada"))return [{publicada:publicadas.size>0}];
        if(query.startsWith("SELECT chave FROM public.politicos_publicacoes_atividade"))return publicadas.has(valores[0])?[{chave:valores[0]}]:[];
        if(query.startsWith("SELECT to_regclass"))return [{existe:true,analise:analises.size>0}];
        const linhas=[...referencias.values()].map(r=>({...r,situacao:"aguardando-revisao",...triagem.get(r.chave)}));
        if(query.startsWith("SELECT r.fonte,NULLIF")) {
          assert.match(query,/a.estado='texto-indisponivel'/);assert.ok(!query.includes("LIMIT"));
          const grupos=new Map();for(const r of linhas.filter(r=>r.situacao===valores[0]&&analises.get(r.chave)==="texto-indisponivel")){
            const motivo=diagnosticos.get(r.chave)?.trim()||null,indice=JSON.stringify([r.fonte,motivo]);
            const grupo=grupos.get(indice)??{fonte:r.fonte,motivo,total:0,exemplos:[]};grupo.total++;
            grupo.exemplos.push({id:r.candidatura_id,titulo:r.titulo,url:r.fonte_url});grupos.set(indice,grupo);
          }return [...grupos.values()].sort((a,b)=>b.total-a.total);
        }
        if(query.includes("GROUP BY COALESCE(a.estado")) {
          const contagens={};for(const r of linhas.filter(r=>r.situacao===valores[0])){const c=analises.get(r.chave)??"nao-analisada";contagens[c]=(contagens[c]||0)+1;}
          return Object.entries(contagens).map(([classificacao,total])=>({classificacao,total}));
        }
        if(query.includes("GROUP BY COALESCE")) {
          const contagens={};for(const r of linhas)contagens[r.situacao]=(contagens[r.situacao]||0)+1;
          return Object.entries(contagens).map(([situacao,total])=>({situacao,total}));
        }
        if(query.startsWith("SELECT r.chave")){
          const filtradas=linhas.filter(r=>r.situacao===valores[0]);
          if(query.includes("CASE WHEN a.estado='possivel-atividade'"))filtradas.sort((a,b)=>Number(analises.get(b.chave)==="possivel-atividade")-Number(analises.get(a.chave)==="possivel-atividade"));
          return filtradas.slice(valores[1],valores[1]+30);
        }
        if(query.startsWith("INSERT INTO public.politicos_triagem_pesquisa")){
          const [situacao,motivo,mandato,ambiente,chave]=valores;
          if(!referencias.has(chave))return [];
          triagem.set(chave,{situacao,motivo,mandato,ambiente});return [{chave}];
        }
        throw new Error("Consulta inesperada");
      }
      sql.begin=async fn=>fn(sql);
    `);
    process.env.VERCEL_ENV="production";
    let requisicoesCorpo=0;
    const urlOriginal="https://agenciabrasil.ebc.com.br/politica/noticia/2026-12/exemplo";
    const rssFixture=titulo=>new Response('<rss version="2.0"><channel><item><title>'+titulo+'</title><link>'+urlOriginal+'</link></item></channel></rss>');
    global.fetch=async url=>{
      if(url===urlOriginal){requisicoesCorpo++;return new Response('<article><p>José Exemplo participou de debate público.</p></article>',{headers:{"content-type":"text/html"}});}
      return rssFixture("Debate público"); // nome aparece apenas no corpo
    };
    const modulo=await import(pathToFileURL(path.join(pasta,"coleta-publica.js")));
    const db=await import(pathToFileURL(path.join(pasta,"db.js")));
    const primeira=await modulo.executarColetaPublica();
    assert.equal(primeira.novas,1);
    assert.equal(primeira.fontes[5].acervo.estado,"erro");
    assert.equal(db.progresso.paginas,0);
    assert.equal(primeira.fontes.length,38);
    assert.equal(primeira.fontes[10].somenteAcervo,true);
    assert.equal(primeira.fontes[0].corposLidos,1);
    assert.equal(primeira.fontes[0].referencias,1);
    assert.equal(primeira.fontes[0].corposNaFila,0);
    assert.equal(db.materias.size,1);
    assert.equal(requisicoesCorpo,1);
    const segunda=await modulo.executarColetaPublica();
    assert.equal(segunda.novas,0);
    assert.equal(segunda.fontes[5].acervo.estado,"aguardando");
    assert.equal(segunda.fontes[0].corposJaLidos,1);
    assert.equal(requisicoesCorpo,1);
    const fila=await modulo.consultarFilaPublica(0);
    assert.equal(fila.total,1);assert.equal(fila.referencias[0].nome,"José Exemplo");
    assert.ok(Array.isArray(fila.ultima.fontes));
    const chave=fila.referencias[0].chave;
    assert.equal(modulo.validarDecisaoTriagem({chave:"invalida",situacao:"selecionada"}),null);
    assert.equal(modulo.validarDecisaoTriagem({chave,situacao:"descartada"}),null);
    assert.equal(modulo.validarDecisaoTriagem({chave,situacao:"selecionada",mandato:"invalido"}),null);
    const salvar=async campos=>modulo.registrarTriagemPublica(modulo.validarDecisaoTriagem({chave,...campos}));
    assert.equal(await salvar({situacao:"selecionada",mandato:"sem-mandato",ambiente:"externo"}),"salva");
    assert.equal((await modulo.consultarFilaPublica(0)).total,0);
    const selecionada=await modulo.consultarFilaPublica(0,"selecionada");
    assert.equal(selecionada.total,1);
    assert.equal(selecionada.referencias[0].mandato,"sem-mandato");
    assert.equal(selecionada.referencias[0].ambiente,"externo");
    db.publicadas.add(chave);
    assert.equal(await salvar({situacao:"descartada",motivo:"homonimo"}),"publicada");
    assert.equal(await salvar({situacao:"aguardando-revisao"}),"publicada");
    db.publicadas.delete(chave);
    assert.equal(await salvar({situacao:"descartada",motivo:"homonimo"}),"salva");
    assert.equal((await modulo.consultarFilaPublica(0,"descartada")).total,1);
    assert.equal(await salvar({situacao:"aguardando-revisao"}),"salva");
    assert.equal((await modulo.consultarFilaPublica(0)).total,1);
    // Prioridade global e totais por situação sem mover a triagem.
    const outro="f".repeat(64);
    db.referencias.set(outro,{...db.referencias.get(chave),chave:outro,eleito_2026:false});
    db.analises.set(chave,"somente-mencao");db.analises.set(outro,"possivel-atividade");
    const ordenada=await modulo.consultarFilaPublica(0);
    assert.equal(ordenada.referencias[0].chave,outro);
    assert.equal(ordenada.resumoAnalise["possivel-atividade"],1);
    assert.equal(ordenada.resumoAnalise["somente-mencao"],1);
    assert.equal(ordenada.total,2);
    assert.equal((await modulo.consultarFilaPublica(0,"selecionada")).total,0);
    // Diagnóstico inclui toda a situação, inclusive referências além da primeira página.
    const extras=[];
    for(let i=0;i<35;i++){
      const k=(i+100).toString(16).padStart(64,"0");extras.push(k);
      db.referencias.set(k,{...db.referencias.get(chave),chave:k,fonte:"Fonte de teste"});
      db.analises.set(k,"texto-indisponivel");
      if(i<32)db.diagnosticos.set(k,"A estrutura editorial da página não foi reconhecida.");
      else if(i<34)db.diagnosticos.set(k,"O nome não foi localizado no corpo da matéria.");
    }
    db.triagem.set(extras[0],{situacao:"selecionada"});
    const diagnosticada=await modulo.consultarFilaPublica(0);
    assert.equal(diagnosticada.referencias.length,30);
    assert.equal(diagnosticada.resumoAnalise["texto-indisponivel"],34);
    assert.equal(diagnosticada.diagnosticosAnalise[0].exemplos.length,12);
    assert.equal(diagnosticada.diagnosticosAnalise[0].exemplos[0].url,null);
    assert.deepEqual(diagnosticada.diagnosticosAnalise.map(({fonte,motivo,total})=>({fonte,motivo,total})),[
      {fonte:"Fonte de teste",motivo:"A estrutura editorial da página não foi reconhecida.",total:31},
      {fonte:"Fonte de teste",motivo:"O nome não foi localizado no corpo da matéria.",total:2},
      {fonte:"Fonte de teste",motivo:null,total:1},
    ]);
    assert.deepEqual((await modulo.consultarFilaPublica(1)).diagnosticosAnalise,diagnosticada.diagnosticosAnalise);
    assert.equal((await modulo.consultarFilaPublica(0,"selecionada")).diagnosticosAnalise[0].total,1);
    const exemplo=db.referencias.get(extras[1]);
    Object.assign(exemplo,{candidatura_id:"1",fonte:"Agência Senado — Últimas notícias",fonte_url:"https://www12.senado.leg.br/noticias/especial/teste"});
    const verExemplo=async()=> (await modulo.consultarFilaPublica(0)).diagnosticosAnalise.find(d=>d.fonte===exemplo.fonte).exemplos[0];
    assert.equal((await verExemplo()).url,exemplo.fonte_url);
    assert.equal((await verExemplo()).nome,"José Exemplo");
    exemplo.fonte_url="https://externo.example/noticia";
    assert.equal((await verExemplo()).url,null);
    for(const k of extras){db.referencias.delete(k);db.triagem.delete(k);db.diagnosticos.delete(k);}
    db.referencias.delete(outro);db.analises.clear();
    const rss=await import(pathToFileURL(path.join(pasta,"rss-piloto.js")));
    assert.equal(rss.urlPublicacaoDaFonte("http://agenciabrasil.ebc.com.br/noticia/exemplo",rss.FONTE_PILOTO),"https://agenciabrasil.ebc.com.br/noticia/exemplo");
    assert.equal(rss.urlPublicacaoDaFonte("https://externo.example/noticia",rss.FONTE_PILOTO),null);
    assert.equal(rss.urlPublicacaoDaFonte("https://agenciabrasil.ebc.com.br:444/noticia",rss.FONTE_PILOTO),null);
    assert.equal(rss.lerRssPiloto('<rss><channel><item><title>Debate</title><link>https://agenciabrasil.ebc.com.br/noticia</link><content:encoded><![CDATA[<p>José Exemplo</p>]]></content:encoded></item></channel></rss>')[0].texto,"José Exemplo");
    const {localizarPublicacoes}=await import(pathToFileURL(path.join(pasta,"localizar-publicacoes.js")));
    const alvos=[
      {id:"a",nomePublico:"Fábio Rodrigues",nomeCompleto:"Fabio Oliveira Rodrigues"},
      {id:"b",nomePublico:"Fabio Rodrigues",nomeCompleto:"Fabio Rodrigues da Silva"},
      {id:"c",nomePublico:"Professor André",nomeCompleto:"André Luiz Costa de Oliveira"},
      {id:"d",nomePublico:"Dr Adriano",nomeCompleto:"Adriano Machado"},
      {id:"e",nomePublico:"Joana D Arc",nomeCompleto:"Joana D Arc Baroni"},
      {id:"f",nomePublico:"Joana D Arc",nomeCompleto:"Joana D Arc Figueiredo de Melo"},
      {id:"g",nomePublico:"Ana Elisa",nomeCompleto:"Ana Elisa Santos Silva"},
      {id:"h",nomePublico:"Dr. Felipe",nomeCompleto:"Felipe Augusto Francisco Borges"}
    ];
    const testar=(titulo,trecho)=>{
      const items=rss.lerRssPiloto('<rss><channel><item><title>'+titulo+'</title><link>https://agenciabrasil.ebc.com.br/noticia</link><description>'+trecho+'</description></item></channel></rss>');
      return localizarPublicacoes(alvos,items,"2026-12-20").map(p=>p.descoberta.pessoaId);
    };
    assert.deepEqual(testar("Economia","<![CDATA[<figure>© Fabio Rodrigues-Pozzebom/Agência Brasil</figure><p>Foto: REUTERS/Adriano Machado</p>]]>"),[]);
    assert.deepEqual(testar("Economia","&lt;figcaption&gt;Adriano Machado&lt;/figcaption&gt;"),[]);
    assert.deepEqual(testar("Economia","<![CDATA[<div>Foto: Adriano Machado</div><p>Fabio Oliveira Rodrigues votou.</p>]]>"),["a"]);
    assert.deepEqual(testar("Economia","Fabio Rodrigues-Pozzebom/Agência Brasil"),[]);
    assert.deepEqual(testar("Professor André Aires recebe alta","Entrevista"),[]);
    assert.deepEqual(testar("Professor André Aires recebe alta","Professor André participou da reunião."),["c"]);
    assert.deepEqual(testar("Professor André Costa falou",""),["c"]);
    assert.deepEqual(testar("Professor André, em reunião",""),["c"]);
    assert.deepEqual(testar("Entrevista com Fabio","Rodrigues foi citado."),[]);
    assert.deepEqual(testar("Economia","Adriano Machado apresentou o projeto."),["d"]);
    assert.deepEqual(testar("Homenagem a Joana D’arc Moraes",""),[]);
    assert.deepEqual(testar("Homenagem a Joana D’Arc Baroni",""),["e"]);
    assert.deepEqual(testar("Joana D’Arc, em sessão",""),["e","f"]);
    const relacionadas='<h3>Relacionadas</h3><ul><li><a href="/outra">Notícia sobre Ana Elisa</a></li><li><a href="/outro">Adriano Machado</a></li></ul>';
    assert.deepEqual(testar("Justiça","<![CDATA[<p>Texto.</p>"+relacionadas+"]]>"),[]);
    assert.deepEqual(testar("Justiça","<![CDATA["+relacionadas+"<p>Adriano Machado apresentou o projeto.</p>]]>"),["d"]);
    assert.deepEqual(testar("Justiça","<![CDATA[<p>Assuntos relacionados a <a>Ana Elisa</a>.</p>]]>"),["g"]);
    assert.deepEqual(testar("Justiça","<![CDATA[<p>Relacionadas</p><p>A deputada <a>Ana Elisa</a> falou.</p>]]>"),["g"]);
    assert.deepEqual(testar("Justiça","&lt;h3&gt;Relacionadas&lt;/h3&gt;&lt;a&gt;Ana Elisa&lt;/a&gt;"),[]);
    assert.deepEqual(testar("Dr. Felipe Sampaio se despede da Alepi",""),[]);
    assert.deepEqual(testar("Dr. Felipe Augusto Francisco Borges fala na Câmara",""),["h"]);
    // Lote distribuído pelas dez fontes, inclusive matérias sem nome no RSS.
    const novasFontes=["geral","justica","educacao","saude"];
    assert.deepEqual(rss.FONTES_AUTOMATICAS.slice(6).map(f=>f.url),
      novasFontes.map(c=>"https://agenciabrasil.ebc.com.br/rss/"+c+"/feed.xml"));
    const feedMap=new Map(rss.FONTES_AUTOMATICAS.map((f,i)=>[f.url,Array.from({length:5},(_,j)=>{
      const host=new URL(f.url).hostname;
      const url=host==="www.camara.leg.br"?"https://"+host+"/noticias/"+(1000+j)+"-debate":
        host==="www12.senado.leg.br"?"https://"+host+"/noticias/materias/2026/12/17/debate-"+j:
        "https://"+host+"/"+(i>=6?novasFontes[i-6]:"politica")+"/noticia/2026-12/fonte-"+i+"-debate-"+j;
      return {url,titulo:j===0&&(i===0||i===7||i===8||i===9)?"José Exemplo debate":"Debate público"};
    })]));
    feedMap.get(rss.FONTES_AUTOMATICAS[5].url).push({url:"https://www12.senado.leg.br/noticias/ausente",titulo:"Outra publicação"});
    const htmlMateria=(url,paragrafo)=>new URL(url).hostname==="www.camara.leg.br"
      ? '<article id="content-noticia"><section class="materia__corpo"><p>'+paragrafo+'</p></section><footer class="materia__disclaimer">Licença editorial</footer></article>'
      : '<article><p>'+paragrafo+'</p></article>';
    let chamadas=[];
    global.fetch=async url=>{
      if(feedMap.has(url))return new Response('<rss version="2.0"><channel>'+feedMap.get(url).map(p=>'<item><title>'+p.titulo+'</title><link>'+p.url+'</link></item>').join("")+'</channel></rss>');
      chamadas.push(url);
      if(url===feedMap.get(rss.FONTES_AUTOMATICAS[0].url)[0].url)return new Response("Fonte temporariamente indisponível",{status:503});
      return new Response(htmlMateria(url,url===feedMap.get(rss.FONTES_AUTOMATICAS[6].url)[0].url
        ?"José Exemplo participou de uma iniciativa comunitária."
        :"Debate público sobre educação."),{headers:{"content-type":"text/html"}});
    };
    const ampliada=await modulo.executarColetaPublica();
    assert.equal(chamadas.length,18);
    assert.equal(ampliada.novas,5); // RSS e corpo, inclusive as quatro novas editorias
    for(const f of ampliada.fontes.slice(6,10)){
      assert.equal(f.referencias,1);
      const r=[...db.referencias.values()].find(r=>r.fonte===f.nome);
      assert.ok(r);
      assert.equal(r.estado,undefined); // somente referência privada, sem inferência de conduta
      assert.ok(!db.triagem.has(r.chave)); // não presume contexto, natureza nem ausência de mandato
    }
    assert.equal(ampliada.fontes[0].corposIndisponiveis,1);
    assert.deepEqual(ampliada.fontes[0].diagnosticosCorpo,{"Consulta à fonte retornou HTTP 503.":1});
    assert.equal(ampliada.fontes[0].corposSemRota,0);
    assert.equal(ampliada.fontes[5].corposSemRota,1);
    assert.deepEqual(ampliada.fontes[1].diagnosticosCorpo,{});
    for(const [i,f] of ampliada.fontes.slice(0,10).entries()){
      assert.equal(f.corposLidos+f.corposIndisponiveis,i<8?2:1);
      assert.equal(f.corposPendentes,i<8?3:4);
    }
    // Hoje os RSS mudaram: as 32 matérias não tentadas saíram dos feeds.
    // Ainda assim deverão ser retomadas sem nova busca manual.
    assert.equal(ampliada.fontes.reduce((s,f)=>s+f.corposNaFila,0),33);
    const faltantes=[...db.materias.keys()].filter(u=>!db.tentadas.has(u));
    assert.equal(faltantes.length,32);
    chamadas=[];
    global.fetch=async url=>{
      if(feedMap.has(url))return new Response('<rss version="2.0"><channel></channel></rss>');
      chamadas.push(url);
      return new Response(htmlMateria(url,url===faltantes[0]?"José Exemplo participou de debate público.":"Debate público sobre educação."),{headers:{"content-type":"text/html"}});
    };
    const proxima=await modulo.executarColetaPublica();
    assert.equal(chamadas.length,18);
    assert.equal(proxima.novas,1);
    assert.equal(proxima.fontes.reduce((s,f)=>s+f.retomadasLidas,0),18);
    assert.equal(proxima.fontes.reduce((s,f)=>s+f.corposNaFila,0),15); // 14 não tentadas e uma falha
    assert.ok(chamadas.every(u=>faltantes.includes(u)));
    const refRetomada=[...db.referencias.values()].find(r=>r.fonte_url===faltantes[0]);
    assert.ok(refRetomada);
    assert.equal(refRetomada.estado,undefined); // inserção privada (sem mudança de triagem)
    chamadas=[];
    const restante=await modulo.executarColetaPublica();
    assert.equal(restante.novas,0);
    assert.equal(chamadas.length,14);
    assert.equal(restante.fontes.reduce((s,f)=>s+f.retomadasLidas,0),14);
    assert.equal(restante.fontes.reduce((s,f)=>s+f.corposNaFila,0),1);
    chamadas=[];
    const repetida=await modulo.executarColetaPublica();
    assert.equal(repetida.novas,0);
    assert.equal(chamadas.length,0);
    // Simula o fim do intervalo de seis horas: apenas a falha antiga retorna.
    const falha=feedMap.get(rss.FONTES_AUTOMATICAS[0].url)[0].url;
    db.tentadas.delete(falha);
    const recuperada=await modulo.executarColetaPublica();
    assert.deepEqual(chamadas,[falha]);
    assert.equal(recuperada.fontes.reduce((s,f)=>s+f.corposNaFila,0),0);
    assert.equal(recuperada.novas,0);
    // Mesmo com muitos pendentes antigos, reservar espaço a ambos os fluxos.
    const fonte=rss.FONTES_AUTOMATICAS[0], host=new URL(fonte.url).hostname;
    for(let j=0;j<8;j++){
      const url="https://"+host+"/politica/noticia/2026-12/antiga-"+j;
      db.materias.set(url,{url,fonte:fonte.nome,fonte_url:url,titulo:"Debate antigo",publicada_em:null});
    }
    const novasNoticias=Array.from({length:18},(_,j)=>"https://"+host+"/politica/noticia/2026-12/recente-"+j);
    chamadas=[];
    global.fetch=async url=>{
      if(feedMap.has(url))return new Response('<rss version="2.0"><channel>'+(url===fonte.url?novasNoticias.map(u=>'<item><title>Debate recente</title><link>'+u+'</link></item>').join(""):"")+'</channel></rss>');
      chamadas.push(url);
      return new Response("<article><p>Educação pública.</p></article>",{headers:{"content-type":"text/html"}});
    };
    const mista=await modulo.executarColetaPublica();
    assert.equal(chamadas.length,18);
    assert.equal(mista.fontes[0].corposLidos,12);
    assert.equal(mista.fontes[0].retomadasLidas,6);
    assert.equal(mista.fontes[0].corposNaFila,8);
    // Descoberta histórica real com lista simulada, incluindo duplicata de
    // imagem, URL de outro período e domínio externo. Somente 20 URLs válidas.
    const acervo=await import(pathToFileURL(path.join(pasta,"acervo-senado.js")));
    const evidencia=await import(pathToFileURL(path.join(pasta,"evidencia-atividade.js")));
    const assinatura='<header><span>Da Agência Senado</span> | <time>20/11/2026, 11h30</time></header>';
    const credito='<div>Agência Senado (<span>Reprodução autorizada mediante citação da Agência Senado</span>)</div>';
    const editorial='<div><p>José Exemplo participou de debate público.</p><div><p>O encontro ocorreu na cidade.</p></div></div>';
    const senadoHtml='<nav><p>Nome do menu.</p></nav><main>'+assinatura+'<figure><figcaption><p>Nome em legenda.</p></figcaption></figure>'+editorial+credito+'<div><p>Notícia relacionada.</p></div></main>';
    assert.deepEqual(evidencia.extrairParagrafos(senadoHtml,acervo.FONTE_ACERVO),["José Exemplo participou de debate público.","O encontro ocorreu na cidade."]);
    assert.deepEqual(evidencia.extrairParagrafos(senadoHtml.replace(credito,""),acervo.FONTE_ACERVO),[]);
    assert.deepEqual(evidencia.extrairParagrafos(senadoHtml.replace(credito,credito+credito),acervo.FONTE_ACERVO),[]);
    assert.deepEqual(evidencia.extrairParagrafos(credito+assinatura+editorial,acervo.FONTE_ACERVO),[]);
    assert.deepEqual(evidencia.extrairParagrafos(assinatura+editorial+"<h2>Veja também</h2>"+credito,acervo.FONTE_ACERVO),[]);
    assert.deepEqual(evidencia.extrairParagrafos(senadoHtml,"Agência Câmara — Últimas notícias"),[]);
    const leituraSenado=await evidencia.obterConteudoArtigo("https://www12.senado.leg.br/noticias/materias/2026/11/20/exemplo",acervo.FONTE_ACERVO,async()=>new Response(senadoHtml,{headers:{"content-type":"text/html"}}));
    assert.equal(leituraSenado.diagnostico,null);
    assert.equal(evidencia.analisarAtividade(leituraSenado.paragrafos,["José Exemplo"]).estado,"possivel-atividade");
    const htmlAcervo=pagina=>'<h1>Matérias - Novembro de 2026</h1><ol>'+Array.from({length:20},(_,i)=>{
      const u="https://www12.senado.leg.br/noticias/materias/2026/11/20/acervo-"+pagina+"-"+i;
      return '<li><a href="'+u+'"><img alt="Capa"></a><a href="'+u+'">'+(i===0?"José Exemplo se manifestou":"Atividade pública "+i)+'</a></li>';
    }).join("")+'</ol><a href="https://externo.example/noticias/materias/2026/11/20/externo">Notícia externa</a><a href="/noticias/materias/2026/12/20/atual">Notícia atual</a>';
    assert.equal(acervo.extrairAcervo(htmlAcervo(1),1).length,20);
    assert.throws(()=>acervo.extrairAcervo("<h1>Matérias - Novembro de 2026</h1>",1));
    assert.throws(()=>acervo.enderecoAcervo(4));
    db.liberarAcervo();
    let urlsAcervo=[],repetirPagina=false;
    global.fetch=async url=>{
      if(url===acervo.enderecoAcervo(1)||url===acervo.enderecoAcervo(2)||url===acervo.enderecoAcervo(3)){
        urlsAcervo.push(url);
        const pagina=url===acervo.enderecoAcervo(1)?1:url===acervo.enderecoAcervo(2)?2:3;
        return new Response(htmlAcervo(repetirPagina?1:pagina),{headers:{"content-type":"text/html"}});
      }
      if(feedMap.has(url))return new Response("<rss><channel></channel></rss>");
      return new Response("<article><p>Atividade pública.</p></article>",{headers:{"content-type":"text/html"}});
    };
    const historica=await modulo.executarColetaPublica();
    assert.equal(historica.fontes[5].acervo.estado,"consultado");
    assert.equal(historica.fontes[5].acervo.paginasConcluidas,1);
    assert.equal(historica.fontes[5].acervo.publicacoes,20);
    assert.equal(historica.fontes[5].acervo.referencias,1);
    assert.equal(historica.novas,1);
    assert.ok([...db.referencias.values()].some(r=>r.fonte_url.includes("/acervo-1-0")&&r.publicada_em.includes("2026-11-20")));
    assert.equal([...db.materias.keys()].filter(u=>u.includes("/acervo-1-")).length,20);
    await modulo.executarColetaPublica();
    assert.equal(urlsAcervo.length,1);
    db.liberarAcervo();
    repetirPagina=true;
    const repeticao=await modulo.executarColetaPublica();
    assert.equal(repeticao.fontes[5].acervo.estado,"erro");
    assert.equal(repeticao.fontes[5].acervo.paginasConcluidas,1);
    repetirPagina=false;db.liberarAcervo();
    const historica2=await modulo.executarColetaPublica();
    assert.equal(historica2.fontes[5].acervo.paginasConcluidas,2);
    db.liberarAcervo();
    const historica3=await modulo.executarColetaPublica();
    assert.equal(historica3.fontes[5].acervo.paginasConcluidas,3);
    db.liberarAcervo();
    assert.equal((await modulo.executarColetaPublica()).fontes[5].acervo.estado,"concluido");
    assert.equal(urlsAcervo.length,4);
    // As amostras adicionais mantêm seu próprio progresso e datas históricas.
    const htmlAntigo=(periodo,pagina)=>htmlAcervo(pagina)
      .replace("Novembro de 2026","Outubro de "+periodo.slice(0,4))
      .replaceAll("2026/11/",periodo+"/");
    assert.equal(acervo.extrairAcervo(htmlAntigo("2022/10",1),1,"2022/10")[0].publicadaEm,"2022-10-20T00:00:00-03:00");
    assert.equal(acervo.extrairAcervo(htmlAntigo("2018/10",1),1,"2018/10")[0].publicadaEm,"2018-10-20T00:00:00-03:00");
    assert.throws(()=>acervo.extrairAcervo(htmlAntigo("2018/10",1),1,"2022/10"));
    assert.throws(()=>acervo.enderecoAcervo(1,"2020/01"));
    db.habilitarHistorico();
    let falha2022=true, chamadasHistoricas=[];
    global.fetch=async url=>{
      for(const periodo of ["2022/10","2018/10"])for(let pagina=1;pagina<=3;pagina++){
        if(url!==acervo.enderecoAcervo(pagina,periodo))continue;
        chamadasHistoricas.push([periodo,pagina]);
        if(periodo==="2022/10"&&falha2022)return new Response("Erro",{status:503});
        return new Response(htmlAntigo(periodo,pagina),{headers:{"content-type":"text/html"}});
      }
      if(feedMap.has(url))return new Response("<rss><channel></channel></rss>");
      return new Response("<article><p>Atividade pública.</p></article>",{headers:{"content-type":"text/html"}});
    };
    let rodada=await modulo.executarColetaPublica();
    assert.deepEqual(chamadasHistoricas,[["2022/10",1]]);
    assert.equal(rodada.fontes[5].acervos[1].estado,"erro");
    assert.equal(rodada.fontes[5].acervos[0].paginasConcluidas,3);
    db.liberarAcervo();
    rodada=await modulo.executarColetaPublica();
    assert.deepEqual(chamadasHistoricas[1],["2018/10",1]);
    assert.equal(rodada.fontes[5].acervos[2].paginasConcluidas,1);
    assert.ok([...db.referencias.values()].some(r=>r.fonte_url.includes("/2018/10/")&&r.publicada_em.includes("2018-10-20")));
    db.liberarAcervo();falha2022=false;
    rodada=await modulo.executarColetaPublica();
    assert.deepEqual(chamadasHistoricas[2],["2022/10",1]);
    assert.equal(rodada.fontes[5].acervos[1].paginasConcluidas,1);
    assert.ok([...db.referencias.values()].some(r=>r.fonte_url.includes("/2022/10/")&&r.publicada_em.includes("2022-10-20")));
    assert.equal(chamadasHistoricas.length,3);
    // AEN: estrutura real de listagem e corpo editorial, com dados sintéticos.
    const parana=await import(pathToFileURL(path.join(pasta,"acervo-parana.js")));
    const htmlParana='<article class="item item-date formatted date"><span>7 de Outubro de 2022</span></article>'+
      Array.from({length:50},(_,i)=>`<article class="item item-news"><time>18:00</time><div class="item-news-content"><h3><a href="/aen/Noticia/Arquivo-piloto-${i}" hreflang="pt-br">Notícia histórica ${i}</a></h3><p><a href="/aen/Noticia/Arquivo-piloto-${i}">${i===0?"José Exemplo participou de reunião pública.":"Atividade comunitária."}</a></p></div></article>`).join("");
    const ps=parana.extrairAcervoParana(htmlParana);
    assert.equal(ps.length,50);
    assert.equal(ps[0].publicadaEm,"2022-10-07T00:00:00-03:00");
    assert.match(ps[0].texto,/José Exemplo/);
    assert.throws(()=>parana.extrairAcervoParana(htmlParana.replace("7 de Outubro","8 de Outubro")));
    assert.throws(()=>parana.extrairAcervoParana(htmlParana.replace(/<article class="item item-news">[\s\S]*?<\/article>/,"")));
    assert.throws(()=>parana.extrairAcervoParana(htmlParana.replace("/aen/Noticia/Arquivo-piloto-0","https://externo.example/artigo")));
    const corpoParana='<article class="node node--type-noticia node--view-mode-full"><div class="node__content"><div class="field field--name-field-texto field--type-text-long"><p>José Exemplo participou de reunião pública.</p></div><p>Não editorial.</p></div></article><article><p>Outra notícia.</p></article>';
    assert.deepEqual(evidencia.extrairParagrafos(corpoParana,rss.FONTE_ACERVO_PARANA),["José Exemplo participou de reunião pública."]);
    assert.deepEqual(evidencia.extrairParagrafos(corpoParana.replace("field--name-field-texto","outro-campo"),rss.FONTE_ACERVO_PARANA),[]);
    assert.equal(evidencia.urlArtigoPermitida("https://www.parana.pr.gov.br/aen/noticias",rss.FONTE_ACERVO_PARANA),null);
    assert.equal(evidencia.urlArtigoPermitida(ps[0].url,rss.FONTE_ACERVO_PARANA),ps[0].url);
    db.habilitarParana();
    let consultasParana=0;
    global.fetch=async url=>{
      if(url===rss.URL_ACERVO_PARANA){consultasParana++;return new Response(htmlParana,{headers:{"content-type":"text/html"}});}
      if(feedMap.has(url))return new Response("<rss><channel></channel></rss>");
      return new Response(corpoParana,{headers:{"content-type":"text/html"}});
    };
    rodada=await modulo.executarColetaPublica();
    const estadoParana=rodada.fontes[10];
    assert.equal(estadoParana.somenteAcervo,true);
    assert.equal(estadoParana.acervos[0].paginasConcluidas,1);
    assert.equal(estadoParana.acervos[0].publicacoes,50);
    assert.equal(estadoParana.acervos[0].referencias,1);
    assert.equal(rodada.fontes[5].acervos[1].paginasConcluidas,1);
    assert.equal([...db.materias.values()].filter(m=>m.fonte===rss.FONTE_ACERVO_PARANA).length,50);
    assert.ok([...db.referencias.values()].some(r=>r.fonte===rss.FONTE_ACERVO_PARANA&&r.publicada_em.includes("2022-10-07")&&!db.publicadas.has(r.chave)));
    await modulo.executarColetaPublica();
    assert.equal(consultasParana,1);
    // Novos portais em rodízio; uma falha não interrompe os outros.
    const {FONTES_ESTADUAIS,UNIDADES_FEDERATIVAS,urlArtigoEstadual}=await import(pathToFileURL(path.join(pasta,"fontes-estaduais.js")));
    const {extrairNoticiasEstaduais,consultarFonteEstadual,diagnosticoListaEstadual}=await import(pathToFileURL(path.join(pasta,"coleta-estadual.js")));
    assert.equal(new Set(UNIDADES_FEDERATIVAS.map(u=>u.uf)).size,27);
    assert.equal(new Set(FONTES_ESTADUAIS.map(f=>f.uf)).size,27);
    assert.equal(new Set(FONTES_ESTADUAIS.map(f=>UNIDADES_FEDERATIVAS.find(u=>u.uf===f.uf).regiao)).size,5);
    const mg=FONTES_ESTADUAIS.find(f=>f.uf==="MG"),sp=FONTES_ESTADUAIS.find(f=>f.uf==="SP");
    assert.equal(urlArtigoEstadual("https://externo.example/comunicacao/noticias/arquivos/ata",mg),null);
    assert.equal(urlArtigoEstadual("https://user@www.almg.gov.br/comunicacao/noticias/arquivos/ata",mg),null);
    assert.equal(urlArtigoEstadual("/noticia/?id=515315",sp),"https://www.al.sp.gov.br/noticia/?id=515315");
    assert.equal(urlArtigoEstadual("/noticia/?redirect=https://externo.example",sp),null);
    const pa=FONTES_ESTADUAIS.find(f=>f.uf==="PA"),pb=FONTES_ESTADUAIS.find(f=>f.uf==="PB");
    assert.equal(pa.url,"https://alepa.pa.gov.br/Comunicacao/Noticias");
    const listaPA=[1,2,3].map(n=>`<h3 class="card-title"><a onclick='onNoticiaClick(${n}, "exemplo-${n}")'>Comissão discute iniciativa ${n}</a></h3>`).join("");
    assert.equal(extrairNoticiasEstaduais(listaPA,pa).length,3);
    assert.equal(extrairNoticiasEstaduais(listaPA,pa)[0].url,"https://alepa.pa.gov.br/Comunicacao/Noticia/1/exemplo-1");
    assert.throws(()=>extrairNoticiasEstaduais(listaPA.replaceAll("onNoticiaClick","outroComando"),pa));
    assert.throws(()=>extrairNoticiasEstaduais(listaPA.replaceAll("<h3", "<div").replaceAll("</h3>","</div>"),pa));
    const listaSP='<meta charset="ISO-8859-1">'+[1,2,3].map(n=>`<a href="/noticia/?id=${n}"><h3>Comissão aprova questão ${n}</h3></a>`).join("");
    const bytesSP=Buffer.from(listaSP,"latin1");
    const resultadoSP=await consultarFonteEstadual(sp,async()=>new Response(bytesSP,{headers:{"content-type":"text/html"}}));
    assert.equal(resultadoSP[0].titulo,"Comissão aprova questão 1");
    const declaradoUTF8=await consultarFonteEstadual(sp,async()=>new Response(bytesSP,{headers:{"content-type":"text/html; charset=UTF-8"}}));
    assert.equal(declaradoUTF8[0].titulo,"Comissão aprova questão 1");
    assert.equal(urlArtigoEstadual("https://al.sp.gov.br/noticia/?18/12/2026/exemplo",sp),"https://al.sp.gov.br/noticia/?18/12/2026/exemplo");
    const editorialPA='<div id="htmlNoticia"><p>José Exemplo participou de reunião.</p><div><p>O encontro ocorreu na cidade.</p></div></div>';
    const lateral='<div><p>Outra notícia sem relação.</p></div>';
    assert.deepEqual(evidencia.extrairParagrafos(editorialPA+lateral,pa.nome),["José Exemplo participou de reunião.","O encontro ocorreu na cidade."]);
    assert.deepEqual(evidencia.extrairParagrafos(editorialPA+editorialPA,pa.nome),[]);
    assert.deepEqual(evidencia.extrairParagrafos('<article><div class="conteudo"><p>José Exemplo participou de reunião.</p></div></article>'+lateral,pb.nome),["José Exemplo participou de reunião."]);
    // Paraná e Goiás: preservar somente o corpo editorial observado nos portais.
    const pr=FONTES_ESTADUAIS.find(f=>f.uf==="PR"),go=FONTES_ESTADUAIS.find(f=>f.uf==="GO");
    const editorialPR='<article id="noticia-impressao"><div><p>Legenda da foto.</p><div class="text-justify\n prose max-w-none prose-p:text-gray-700"><p>José Exemplo participou de reunião.</p><div><p>O encontro ocorreu na cidade.</p></div></div><p>Compartilhe.</p></div></article><article><p>Outra notícia.</p></article>';
    const editorialGO='<article class="noticia"><p>Crédito da imagem.</p><section class="noticia__texto"><p>José Exemplo participou de reunião.</p><section><p>O encontro ocorreu na cidade.</p></section></section><p>Compartilhe.</p></article><article><p>Outra notícia.</p></article>';
    const esperadoEditorial=["José Exemplo participou de reunião.","O encontro ocorreu na cidade."];
    assert.deepEqual(evidencia.extrairParagrafos(editorialPR+lateral,pr.nome),esperadoEditorial);
    assert.deepEqual(evidencia.extrairParagrafos(editorialGO+lateral,go.nome),esperadoEditorial);
    assert.deepEqual(evidencia.extrairParagrafos(editorialPR.replace('id="noticia-impressao"','id="outro"'),pr.nome),[]);
    assert.deepEqual(evidencia.extrairParagrafos(editorialGO.replace('class="noticia__texto"','class="outra"'),go.nome),[]);
    assert.deepEqual(evidencia.extrairParagrafos(editorialGO+editorialGO,go.nome),[]);
    const editorialSP='<meta charset="ISO-8859-1"><div id="conteudo"><div class="data_noticia">18/12/2026</div><div class="row"><div class="col-lg-8"><p>José Exemplo participou de reunião.</p></div><div class="col-lg-4"><p>Outra notícia sem relação.</p></div></div></div>';
    assert.deepEqual(evidencia.extrairParagrafos(editorialSP+lateral,sp.nome),["José Exemplo participou de reunião."]);
    assert.deepEqual(evidencia.extrairParagrafos(editorialSP.replace("data_noticia","data"),sp.nome),[]);
    const leituraSP=await evidencia.obterConteudoArtigo("https://www.al.sp.gov.br/noticia/?id=515315",sp.nome,async()=>new Response(Buffer.from(editorialSP,"latin1"),{headers:{"content-type":"text/html"}}));
    assert.deepEqual(leituraSP,{paragrafos:["José Exemplo participou de reunião."],diagnostico:null});
    const ap=FONTES_ESTADUAIS.find(f=>f.uf==="AP"),mt=FONTES_ESTADUAIS.find(f=>f.uf==="MT");
    assert.equal(urlArtigoEstadual("/pagina.php?pg=exibir_noticia&idnoticia=33586",ap),"https://www.al.ap.leg.br/pagina.php?idnoticia=33586&pg=exibir_noticia");
    assert.equal(urlArtigoEstadual("/pagina.php?pg=buscar_noticia",ap),null);
    assert.ok(urlArtigoEstadual("/w/governo-d%C3%A1-inicio",mt));
    assert.equal(urlArtigoEstadual("/w/xx%2fy",mt),null);
    const listaMG='<a href="/comunicacao/noticias/arquivos/exemplo-1"><h3>José Exemplo apresentou projeto</h3></a><a href="/comunicacao/noticias/arquivos/exemplo-2"><h3>Comissão debateu orçamento estadual</h3></a><a href="/comunicacao/noticias/arquivos/exemplo-3"><h3>Assembleia recebeu representantes</h3></a><a href="https://externo.example/noticia">José Exemplo visitou</a><a href="/comunicacao/noticias/arquivos/exemplo-1">Leia mais</a>';
    assert.equal(extrairNoticiasEstaduais(listaMG,mg).length,3);
    assert.equal(extrairNoticiasEstaduais("<form>"+listaMG+"</form>",mg).length,3);
    assert.equal(extrairNoticiasEstaduais(listaMG.replace('href="/comunicacao/noticias/arquivos/exemplo-1"','href=/comunicacao/noticias/arquivos/exemplo-1'),mg).length,3);
    await assert.rejects(consultarFonteEstadual(mg,async()=>new Response(null,{status:302,headers:{location:"https://externo.example"}})),e=>diagnosticoListaEstadual(e)==="Redirecionamento não cadastrado");
    await assert.rejects(consultarFonteEstadual(mg,async()=>new Response(null,{status:503})),e=>diagnosticoListaEstadual(e)==="Servidor respondeu HTTP 503");
    await assert.rejects(consultarFonteEstadual(mg,async()=>new Response("<html>Falha</html>",{headers:{"content-type":"text/html"}})),e=>diagnosticoListaEstadual(e)==="Estrutura da listagem não reconhecida");
    assert.throws(()=>extrairNoticiasEstaduais("<html>Falha</html>",mg));
    db.liberarEstados(["TO","AL","GO","MG","PR","DF","PA"]);
    let tentativasUf=[];
    global.fetch=async url=>{
      const f=FONTES_ESTADUAIS.find(f=>f.url===url);
      if(f){tentativasUf.push(f.uf);return new Response(f.uf==="MG"?listaMG:"<html>Falha</html>",{headers:{"content-type":"text/html"}});}
      if(url.startsWith("https://www.almg.gov.br/comunicacao/noticias/arquivos/"))return new Response("<article><p>José Exemplo apresentou projeto.</p></article>",{headers:{"content-type":"text/html"}});
      return rssFixture("Debate público");
    };
    const nacional=await modulo.executarColetaPublica();
    assert.deepEqual(tentativasUf,["TO","AL","GO","MG","PR","DF"]);
    assert.equal(nacional.fontes.find(f=>f.uf==="MG").estado,"consultada");
    assert.ok(nacional.fontes.find(f=>f.uf==="MG").ultimaConsulta);
    assert.equal(nacional.fontes.find(f=>f.uf==="TO").estado,"erro");
    assert.equal(nacional.fontes.find(f=>f.uf==="TO").diagnosticoLista,"Estrutura da listagem não reconhecida");
    assert.equal(nacional.fontes.find(f=>f.uf==="PA").estado,"aguardando");
    assert.ok([...db.referencias.values()].some(r=>r.fonte===mg.nome));
    tentativasUf=[];
    const rodizio=await modulo.executarColetaPublica();
    assert.deepEqual(tentativasUf,["PA"]);
    assert.ok(rodizio.fontes.find(f=>f.uf==="MG").ultimaConsulta);
    assert.equal(rodizio.fontes.find(f=>f.uf==="MG").estado,"aguardando");
    assert.equal(rodizio.fontes.find(f=>f.uf==="TO").diagnosticoLista,"Estrutura da listagem não reconhecida");
    global.fetch=async()=>rssFixture("José Exemplo debate");
    db.falharGravacao();
    await assert.rejects(modulo.executarColetaPublica(),erro=>{
      const mensagem=modulo.mensagemFalhaColeta(erro);
      assert.match(mensagem,/gravação de referências · 22023/);
      assert.ok(!mensagem.includes("valor privado"));return true;
    });
  } finally {
    if(envAnterior===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=envAnterior;
    global.fetch=fetchAnterior;
    fs.rmSync(pasta,{recursive:true,force:true});
  }
});








