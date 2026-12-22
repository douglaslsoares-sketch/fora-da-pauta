const {test}=require("node:test"),assert=require("node:assert/strict");
const {stripTypeScriptTypes}=require("node:module");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {pathToFileURL}=require("node:url");
test("central de verificação: evidências, conflitos, perfis protegidos e consulta sem escrita",async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"verificacao-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const importar=nome=>import(pathToFileURL(path.join(dir,nome+".mjs")));
  const ler=nome=>fs.readFileSync(path.join(__dirname,"..",nome),"utf8");
  function salvar(nome,src){
    fs.writeFileSync(path.join(dir,nome+".mjs"),stripTypeScriptTypes(src,{mode:"transform"}));
  }
  for(const nome of ["fontes-politicos","verificar-perfis","links-confirmados"]){
    salvar(nome,ler("lib/eleicoes/"+nome+".ts").replace('import "server-only";',"")
      .replace('"./fontes-politicos"','"./fontes-politicos.mjs"').replace('"./verificar-perfis"','"./verificar-perfis.mjs"'));
  }
  const {temporaria,desempenho,inconclusiva,atualizarLeituras,chaveLeitura,conferirGrau,comparar,avaliar,podeLer}=await importar("verificar-perfis");
  const {destino,seguir,diagnostico,analisarCanal,consultarCanal,filtroCanal,identidadeNoConteudo,htmlUtil,perfilPartidario,identifica,extrair,publico}=await importar("links-confirmados");
  for(const ip of ["127.0.0.1","::1","10.0.0.3","169.254.169.254","192.168.5.6","172.16.0.3","100.64.0.1","0.0.0.0"])assert.equal(publico(ip),false);
  assert.equal(publico("8.8.8.8"),true);
  const url="https://instagram.com/teste";
  const perfil={id:"1",url,candidatura_id:"001",plataforma:"Instagram",estado:"pendente",origem_tse:null};
  const site={...perfil,id:"2",url:"https://www.cl.df.gov.br/teste",plataforma:"Página institucional",estado:"confirmada",preparar:true};
  for(const f of [perfil,{...site,preparar:false},{...site,estado:"arquivada"},{...site,classe:"Histórico ou inativo"}])assert.equal(podeLer(f),false);
  const link='<a href="https://www.instagram.com/Teste/?igsh=123">Perfil</a>';
  const html='<header>'+link+'</header><footer>'+link+'</footer><script>'+link+'</script><nav>'+link+'</nav><a href="https://instagram.com/p/post">Post</a>';
  assert.deepEqual(extrair(html),[]);
  assert.deepEqual(extrair(html+'<main>'+link+link+'</main>'),[url]);
  assert.deepEqual(extrair(html,true),[url]);
  assert.ok(identifica("<title>Ana Márcia | Site</title>","ANA MARCIA"));
  assert.ok(!identifica("<title>Ana Marcias</title>","ANA MARCIA"));
  const avaliado={url,rede:"Instagram",diverge:false,institucional:true,declarado:true};
  const leitura={links:[url]};
  await t.test("diretórios e referências cruzadas isolam conta, estado e autoria",()=>{
    const cadastro={nome:"Ana Márcia",uf:"SP"};
    const pagina='<h1>Ana Márcia</h1> Deputada Federal (SP) Informações de contato <h2>Redes sociais</h2>'+link+
      '<a href="https://instagram.com/ptbrasil">PT</a><footer><a href="https://x.com/teste">rodapé</a></footer>';
    assert.deepEqual(perfilPartidario(pagina,cadastro).links,[url]);
    assert.equal(perfilPartidario(pagina,{...cadastro,uf:"RJ"}).semNome,true);
    const canal={id:"UCRI9yh8JLZm8_4KfrggBbUA",snippet:{title:"Ana Marcia",description:"Veja https://instagram.com/teste e https://x.com/ana"}};
    const origem="https://youtube.com/channel/"+canal.id;
    assert.deepEqual(analisarCanal(canal,cadastro.nome,origem).links,[url,"https://x.com/ana"]);
    assert.ok(analisarCanal(canal,"Ana Souza",origem).semNome);
    assert.equal(conferirGrau(avaliado,false,[{...leitura,tipo:"rede"}]).grau,"Duas fontes concordantes");
  });
  assert.equal(conferirGrau(avaliado,false,[leitura]).grau,"Três fontes concordantes");
  assert.equal(conferirGrau(avaliado,false,[{...leitura,falha:true}]).grau,"Duas fontes concordantes");
  assert.equal(conferirGrau(avaliado,true,[leitura,leitura]).grau,"Duas fontes concordantes");
  assert.equal(conferirGrau(avaliado,true,[]).grau,"Evidência insuficiente");
  await t.test("redirecionamentos canônicos, ciclos e diagnósticos",async()=>{
    const inicio=new URL("https://pt.org.br/exemplo");
    const fim=destino(inicio,"https://www.pt.org.br/exemplo/");
    assert.equal(fim.hostname,"www.pt.org.br");
    for(const u of ["https://pt.org.br.evil.com/exemplo","http://pt.org.br/exemplo","//127.0.0.1/exemplo","/outra","/exemplo?foo","https://user@pt.org.br/exemplo","https://pt.org.br:444/exemplo"])
      assert.throws(()=>destino(inicio,u));
    const signal=new AbortController().signal;
    assert.equal((await seguir(inicio,signal,async u=>u===inicio?fim:"ok")).saltos,1);
    await assert.rejects(seguir(inicio,signal,async()=>inicio),/Ciclo/);
    assert.match(diagnostico({code:"ENOTFOUND"}),/DNS/);
    assert.match(diagnostico({code:"CERT_HAS_EXPIRED"}),/HTTPS/);
  });
  await t.test("metadados do canal e equivalência explícita sem apagar conflitos de terceiros",()=>{
    const id="UCRI9yh8JLZm8_4KfrggBbUA",canal="https://youtube.com/channel/"+id,handle="https://youtube.com/@acaroldartora";
    const dados={id,snippet:{title:"Carol Dartora",customUrl:"@acaroldartora",description:"https://instagram.com/acaroldartora"}};
    const prova=analisarCanal(dados,"Carol Dartora",canal);
    assert.deepEqual(prova.equivalentes,[canal,handle]);
    assert.deepEqual(prova.links,["https://instagram.com/acaroldartora"]);
    assert.equal(analisarCanal(dados,"Carol Dartora",canal+"1").semNome,true);
    assert.equal(analisarCanal({...dados,id:""},"Carol Dartora",canal).equivalentes,undefined);
    const p={...avaliado,rede:"YouTube",url:handle},site={...prova,links:[canal,handle]};
    assert.equal(conferirGrau(p,false,[site]).grau,"Três fontes concordantes");
    assert.ok(conferirGrau(p,false,[{links:[canal,handle]}]).revisar);
    const a={...p,diverge:true,declarado:false,causas:["Endereços diferentes na mesma rede"]};
    const b={...a,url:canal,declarado:true,institucional:false};
    assert.equal(conferirGrau(a,false,[site],{},[a,b]).grau,"Três fontes concordantes");
    assert.equal(conferirGrau(a,false,[site],{},[a,{...b,causas:["Outra ficha no painel"]}]).grau,"Divergência");
  });
  await t.test("contas de projetos não validam nem contradizem o perfil pessoal",()=>{
    const extra="https://instagram.com/projeto",r={id:"1",links:[url,extra]};
    assert.ok(conferirGrau(avaliado,false,[r]).revisar);
    const tipos={[chaveLeitura({id:"1",url:extra})]:"Projeto relacionado"};
    assert.equal(conferirGrau(avaliado,false,[r],tipos).grau,"Três fontes concordantes");
    assert.ok(conferirGrau({...avaliado,url:extra},false,[r],tipos).revisar);
    assert.equal(conferirGrau(avaliado,false,[{links:[extra]}]).grau,"Divergência");
  });
  await t.test("repetição substitui só a leitura da mesma ficha e endereço",()=>{
    const a={id:"1",url,origem:"A",links:[url]},b={...a,id:"2",falha:true,motivo:"HTTP 404"},c={...a,url:"outra",semNome:true};
    assert.deepEqual([a,b,c].filter(inconclusiva),[b,c]);
    const novas=atualizarLeituras([a,b,c],[{...b,falha:false,links:[]}]);
    assert.equal(novas.length,3);
    assert.equal(novas[0],a);
    assert.equal(novas[2],c);
    assert.equal(desempenho([a,b,c])[0].motivos["HTTP 404"],1);
    assert.equal(desempenho(novas)[0].semLinks,1);
  });

  assert.equal(conferirGrau({...avaliado,diverge:true},false,[leitura]).grau,"Divergência");
  await t.test("YouTube oficial por identificador, usuário e arroba, sem chave na URL",async()=>{
    const original=global.fetch,antes=process.env.YOUTUBE_API_KEY;
    const id="UCRI9yh8JLZm8_4KfrggBbUA",origem="https://youtube.com/channel/"+id;
    try{
      delete process.env.YOUTUBE_API_KEY;
      await assert.rejects(consultarCanal(origem,"Carol Dartora"),/sem chave/);
      process.env.YOUTUBE_API_KEY="somente-teste";
      let chamadas=0;
      global.fetch=async(u,o)=>{
        const destino=new URL(u);
        chamadas++;
        assert.equal(destino.hostname,"www.googleapis.com");
        assert.equal(destino.searchParams.get("id"),id);
        assert.ok(!u.includes("somente-teste"));
        assert.equal(o.headers["X-Goog-Api-Key"],"somente-teste");
        return Response.json({items:[{id,snippet:{title:"Carol Dartora",customUrl:"@acaroldartora"}}]});
      };
      assert.deepEqual((await consultarCanal(origem,"Carol Dartora")).equivalentes,[origem,"https://youtube.com/@acaroldartora"]);
      assert.equal(chamadas,1);
      assert.equal(filtroCanal("https://youtube.com/user/ana")[0],"forUsername");
      assert.equal(filtroCanal("https://youtube.com/@ana")[0],"forHandle");
      assert.equal(filtroCanal("https://youtube.com/c/ana"),null);
      await assert.rejects(consultarCanal("https://x.com/ana","Ana Souza"),/Formato/);
    }finally{
      global.fetch=original;
      if(antes===undefined)delete process.env.YOUTUBE_API_KEY;
      else process.env.YOUTUBE_API_KEY=antes;
    }
  });
  await t.test("HTML em blocos descarta scripts e valida o cabeçalho com cargo e UF",()=>{
    const parser=htmlUtil(),r={nome:"Ana Márcia",casa:"Câmara",uf:"DF"};
    for(const parte of ["<scr","ipt>",link,"x".repeat(1600000),"</scr","ipt><h1>Ana Márcia</h1>Deputada Federal (DF)",link])parser.adicionar(parte);
    const corpo=parser.finalizar();
    assert.ok(corpo.length<200);
    assert.ok(identidadeNoConteudo(corpo,r));
    assert.ok(!identidadeNoConteudo(corpo,{...r,uf:"SP"}));
    assert.ok(!identidadeNoConteudo("<article>"+corpo+"</article>",r));
    assert.ok(!identidadeNoConteudo(corpo.replace("Federal","Estadual"),r));
    assert.throws(()=>htmlUtil().adicionar("x".repeat(1600000)),/1,5 MB/);
  });
  await t.test("somente falhas transitórias voltam à fila",()=>{
    for(const motivo of ["HTTP 503","HTTP 429 na API do YouTube","Tempo de leitura excedido","Falha de DNS (EAI_AGAIN)"])assert.ok(temporaria({falha:true,motivo}));
    for(const motivo of ["HTTP 403","HTTP 404","Falha de DNS (ENOTFOUND)","Identidade não comprovada"])assert.ok(!temporaria({falha:true,motivo}));
  });
  const pessoas=new Map([["001",{id:"001"}]]);
  const dono=new Map([[url,["1"]]]);
  const antigo={...perfil,plataforma:"Facebook",url:"https://facebook.com/photo.php"};
  const legado=comparar([antigo],new Map([[antigo.url,["1","2"]]]),pessoas,"hoje").perfis[0];
  assert.equal(legado.invalido,true);
  assert.deepEqual(legado.outros,[]);
  assert.equal(avaliar(legado,[]).nivel,1);
  assert.equal(antigo.estado,"pendente");
  const lista=[perfil,site,{...perfil,id:"3",estado:"arquivada"}];
  const r=comparar(lista,dono,pessoas,"hoje");
  assert.deepEqual(r.paginas,["2"]);
  assert.equal(r.perfis.length,1);
  const p=r.perfis[0],prova={links:[url],candidatura:"001",institucional:true};
  assert.equal(avaliar(p,[]).nivel,2);
  assert.equal(avaliar(p,[prova]).nivel,3);
  for(const g of [{...prova,falha:true},{...prova,candidatura:"002"},{...prova,links:[]},{...prova,institucional:false}])assert.equal(avaliar(p,[g]).nivel,2);
  assert.equal(avaliar({...p,classe:"Histórico ou inativo"},[prova]).nivel,1);
  assert.equal(avaliar({...p,declarado:false,origem:"ontem"},[]).nivel,1);
  const conflito=comparar(lista,new Map([[url,["1","2"]]]),pessoas,"hoje");
  assert.equal(avaliar(conflito.perfis[0],[prova]).nivel,0);
  const fb={...site,id:"4",url:"https://facebook.com/teste",plataforma:"Facebook",evidencia:url};
  const cruzado=comparar([perfil,fb],new Map(),pessoas,"hoje");
  assert.deepEqual(cruzado.perfis[0].referencias,[fb.url]);
  assert.equal(avaliar(cruzado.perfis[0],[]).nivel,2);
  assert.equal(comparar([perfil,{...fb,estado:"pendente"}],dono,pessoas,"hoje").perfis[0].referencias.length,0);
  const api=ler("app/api/admin/fontes-politicos/verificar/route.ts").replace(/^import .*$/gm,"")
    .replace('const {sql}=await import("@/lib/interesses/db");',"").replace('process.env.VERCEL_ENV','"production"');
  salvar("api",`
    import {comparar,podeLer,site} from "./verificar-perfis.mjs";
    const candidaturasPorId=new Map([["001",{id:"001",cargo:"deputado-estadual"}]]);
    const QUESTIONS_ADMIN_COOKIE="adm", cookies=async()=>new Map(),verifyQuestionsAdminSessionToken=()=>true;
    const consumeRateLimit=async()=>({allowed:true});
    const declaracoesDe=async()=>({donos:new Map(),consultadoEm:"hoje"});
    const sql=(q)=>{if(!q.raw)return q;if(!q[0].startsWith("SELECT"))throw Error();return ${JSON.stringify([perfil])};};
    const conferir=()=>{throw Error("não consultar perfil social");};
  `+api);
  const {POST}=await importar("api");
  const enviar=(body,origin="https://example.org")=>POST(new Request("https://example.org/api",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)}));
  assert.equal((await enviar({acao:"comparar"},"https://example.net")).status,403);
  assert.equal((await enviar({acao:"paginas",ids:["https://example.org"]})).status,400);
  assert.equal((await enviar({acao:"paginas",ids:["1"]})).status,409);
  assert.equal((await (await enviar({acao:"comparar"})).json()).perfis.length,1);
});

test("central de verificação: 4.778 perfis simulados sem atribuição por nome",async()=>{
  const modelo=fs.readFileSync(path.join(__dirname,"../lib/eleicoes/verificar-perfis.ts"),"utf8");
  const fontesTS=fs.readFileSync(path.join(__dirname,"../lib/eleicoes/fontes-politicos.ts"),"utf8");
  const js=stripTypeScriptTypes(fontesTS+"\n"+modelo.replace(/^import .*$/gm,""));
  const {comparar,avaliar}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
  const fontes=[],pessoas=new Map(),donos=new Map();
  for(let i=1;i<=4778;i++){
    const id=String(i%1451+1),url="https://instagram.com/perfil"+i;
    pessoas.set(id,{id,nomeUrna:"Mesmo nome",nomeCompleto:"Nome de teste",uf:"DF",cargoLabel:"deputado"});
    fontes.push({id:String(i),candidatura_id:id,url,plataforma:"Instagram",classe:"Não definida",estado:"pendente",origem_tse:"2026-12-21"});
    donos.set(url,i===1?[id,"99999"]:[id]);
  }
  const r=comparar(fontes,donos,pessoas,"hoje");
  assert.equal(r.perfis.length,4778);
  assert.equal(r.perfis.filter(p=>avaliar(p,[]).nivel===0).length,1);
  assert.equal(r.perfis.filter(p=>avaliar(p,[]).nivel===2).length,4777);
  assert.ok(Buffer.byteLength(JSON.stringify(r))<4000000);
});
