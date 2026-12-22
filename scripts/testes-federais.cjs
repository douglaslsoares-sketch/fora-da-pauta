const {test}=require("node:test"),assert=require("node:assert/strict");
const {stripTypeScriptTypes}=require("node:module");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {pathToFileURL}=require("node:url");
test("Câmara e Senado, comparação e cadastro de páginas pendentes",async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"verificacao-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const importar=nome=>import(pathToFileURL(path.join(dir,nome+".mjs")));
  const ler=nome=>fs.readFileSync(path.join(__dirname,"..",nome),"utf8");
  function salvar(nome,src){
    fs.writeFileSync(path.join(dir,nome+".mjs"),stripTypeScriptTypes(src,{mode:"transform"}));
  }
  salvar("fontes-politicos",ler("lib/eleicoes/fontes-politicos.ts"));
  salvar("federal",ler("lib/eleicoes/parlamento-federal.ts").replace('import "server-only";',"")
    .replace('"./fontes-politicos"','"./fontes-politicos.mjs"'));
  const f=await importar("federal");
  const deputados=[{id:15,nome:"Ana",siglaUf:"DF"}];
  const arquivo=[{uri:"/deputados/99",nomeCivil:"Ex"},{uri:"/deputados/15",nomeCivil:"Ana Márcia",ufNascimento:"BA",urlWebsite:[" http://www.ana.com.br ","https://example.org/path"],
    urlRedeSocial:["http://www.twitter.com/Ana","https://x.com/ana","https://facebook.com/photo.php","https://example.com/ana"]}];
  const atuais=f.camara(deputados,arquivo);
  assert.equal(atuais.length,1);
  assert.deepEqual(atuais[0].redes,["https://x.com/ana"]);
  assert.throws(()=>f.camara([...deputados,...deputados],arquivo));
  const html=rede=>"<tr><td>Ana</td><td>P</td><td>DF</td><td>Titular</td><td>2023</td><td>A</td><td>"+rede+"</td><td>@Ana</td></tr>";
  assert.equal(f.lerManual(html("Redes sociais")).size,0);
  const sen=f.senado([{IdentificacaoParlamentar:{NomeParlamentar:"Ana",NomeCompletoParlamentar:"Ana Márcia",CodigoParlamentar:"123",UfParlamentar:"DF"}}],f.lerManual(html("Instagram")));
  assert.deepEqual(sen[0].redes,["https://instagram.com/ana"]);
  const titular={IdentificacaoParlamentar:{NomeParlamentar:"Ana",NomeCompletoParlamentar:"Ana Márcia",CodigoParlamentar:"123",UfParlamentar:"DF"}};
  const fim=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"}).format(new Date());
  const saida={Mandato:{Exercicios:{Exercicio:[{DataInicio:"2019-01-01",DataFim:fim}]}}};
  assert.equal(f.senado([titular,saida],new Map()).length,1);
  const e={id:"123",nomeUrna:"ANA",nomeCompleto:"ANA  MARCIA",cargo:"senador",uf:"DF"};
  const fichas=new Map([[e.id,e]]);
  const comp=(lista,ids,reg=[])=>f.comparar([e],lista,fichas,reg,new Map([["https://x.com/ana",ids]]))[0];
  assert.equal(comp(atuais,["123"]).links[0].situacao,"Coincide com o TSE");
  assert.match(comp(atuais,["123","999"]).links[0].situacao,/Outra/);
  assert.equal(comp(atuais,[]).eleicao,"Senado");
  assert.equal(comp(atuais,[]).atual.casa,"Câmara");
  assert.equal(comp([...atuais,...sen],[]).atual,null);
  assert.equal(comp([{...atuais[0],uf:"SP"}],[]).atual,null);
  assert.equal(comp(atuais,[],[{url:atuais[0].pagina+"/",candidatura_id:"123",estado:"arquivada"}]).estado,"arquivada");
  assert.equal(f.comparar([e],atuais,new Map(),[],null)[0].estado,"Sem ficha");
  assert.equal(f.comparar([e,e],atuais,fichas,[],null)[0].ambiguo,true);
  await t.test("pesquisa pelo código da Câmara, partido e canal sem adivinhar domínio",()=>{
    const a={...atuais[0],sites:[],nome:"Ana Márcia",partido:"NOVO",redes:["https://youtube.com/@anamarcia"]};
    f.associarSites([a],["https://anamarcia.com.br","https://outra.com","https://anamarcia.com.br/teste"].map(value=>({codigo:{value:"15"},site:{value}})));
    assert.deepEqual(a.descobertos,["https://anamarcia.com.br/"]);
    const linha={...comp([a],[]),estado:"pendente"};
    const lista=f.referencias([linha],[],[a]);
    assert.deepEqual(lista.map(r=>r.url),["https://anamarcia.com.br/","https://novo.org.br/eleitos/ana-marcia/","https://youtube.com/@anamarcia"]);
    const bloqueados=lista.map(r=>({...r,candidatura_id:linha.id,estado:"arquivada",plataforma:r.tipo==="rede"?"YouTube":"Site oficial"}));
    assert.equal(f.referencias([linha],bloqueados,[a]).length,0);
    assert.equal(f.referencias([linha],[],[a,{...a,pagina:"outra"}]).length,0);
  });
  await t.test("diretórios com recusa ficam manuais e Wikidata não gera votos",()=>{
    const membro={...atuais[0],nome:"Ana Márcia",partido:"PT",redes:[],sites:[]};
    const pista={codigo:{value:"15"},p:{value:"http://www.wikidata.org/entity/Q321"},rede:{value:"http://www.wikidata.org/prop/direct/P2003"},valor:{value:"ana"}};
    f.associarPistas([membro],[pista,{...pista,valor:{value:"post/falso"}}]);
    const linha={...comp([membro],[]),estado:"pendente"};
    const lista=f.referencias([linha],[],[membro]);
    assert.match(lista[0].manual,/403/);
    assert.deepEqual(lista[0].alternativas,[{url:"https://instagram.com/ana",item:"https://www.wikidata.org/wiki/Q321"}]);
    assert.equal(f.cruzarRedes([linha],[membro],[],null)[0].resultados.length,0);
    const historico={candidatura_id:linha.id,url:"https://instagram.com/ana",estado:"arquivada"};
    assert.deepEqual(f.referencias([linha],[historico],[membro])[0].alternativas,[]);
  });
  const original=global.fetch;
  t.after(()=>{global.fetch=original;});
  global.fetch=async url=>{
    if(url===f.arquivoCamara)return Response.json({dados:arquivo});
    if(url.startsWith(f.listaCamara))return Response.json({dados:deputados,links:[]});
    throw Error("Senado indisponível");
  };
  const parcial=await f.consultarCasas();
  assert.deepEqual(parcial.atuais,atuais);
  assert.match(parcial.avisos.join(" "),/Senado/);
  const rota=ler("app/api/admin/fontes-politicos/federais/route.ts");
  assert.match(rota,/verifyQuestionsAdminSessionToken\(token\)/);
  assert.doesNotMatch(rota,/\bDELETE\b/i);
  const manual=f.lerManual(html("Instagram").replace("<td>Ana</td>","<th>Ana</th>").replace("@Ana","<span>&#64;Ana</span>"));
  assert.deepEqual(manual.get("ANA|DF"),["https://instagram.com/ana"]);
  const lista=[{IdentificacaoParlamentar:{NomeParlamentar:"Davi Alcolumbre",NomeCompletoParlamentar:"Davi",CodigoParlamentar:"123",UfParlamentar:"AP"}}];
  const falha={status:"rejected",reason:new Error("HTTP 503")},avisos=[];
  assert.equal(f.redesSenado(lista,falha,avisos,Date.parse("2026-12-22"))[0].copia,true);
  assert.match(avisos.join(" "),/HTTP 503/);
  assert.equal(f.redesSenado(lista,falha,[],Date.parse("2027-02-02"))[0].redes.length,0);
  assert.equal(f.redesSenado(lista,{status:"fulfilled",value:manual},[],Date.parse("2026-12-22"))[0].redes.length,0);
  await t.test("cruzamento federal por endereço, rede, ficha e histórico",()=>{
    const x="https://x.com/ana",antigo="https://x.com/antigo",ig="https://instagram.com/ana";
    const base={donos:new Map([[x,["123"]]]),declarados:new Map([["123",[x,ig]]])};
    const salva={url:x,candidatura_id:"123",plataforma:"X",estado:"pendente",classe:"Não definida",importada:true};
    const avaliar=(fontes,tse=base,casas=atuais)=>f.cruzarRedes([comp(atuais,["123"])],casas,fontes,tse)[0].resultados;
    const [ok,soTse,velho]=avaliar([salva,{...salva,url:antigo}]);
    assert.ok(ok.coincide&&!ok.revisar&&!ok.novo);
    assert.ok(soTse.declarado&&!soTse.diverge&&!soTse.historico);
    assert.ok(velho.historico&&velho.diverge&&velho.revisar);
    assert.ok(avaliar([])[0].novo);
    assert.ok(!avaliar([{...salva,estado:"arquivada"}])[0].novo);
    assert.ok(avaliar([{...salva,classe:"Histórico ou inativo"}])[0].revisar);
    assert.ok(!avaliar([salva],null)[0].historico);
    assert.ok(avaliar([{...salva,candidatura_id:"789"}])[0].diverge);
    const compartilhado=avaliar([],{...base,donos:new Map([[x,["123","456"]]])})[0];
    assert.ok(compartilhado.diverge&&!compartilhado.coincide&&!compartilhado.novo);
    assert.ok(avaliar([],base,[...atuais,{...atuais[0],pagina:"outra"}])[0].diverge);
    const troca=avaliar([],{donos:new Map(),declarados:new Map([["123",[antigo]]])});
    assert.ok(troca.every(p=>p.diverge&&p.revisar&&!p.historico));
    assert.deepEqual(f.cruzarRedes([comp([],[])],[],[salva],base),[]);
  });
  const mock=[
    'const conferirReferencia=async()=>({links:[],falha:false});',
    'import {referencias,selecionarRedes,cruzarRedes,comparar,selecionarPaginas,manual,arquivoCamara,listaCamara,listaSenado} from "./federal.mjs";',
    'const QUESTIONS_ADMIN_COOKIE="adm",cookies=async()=>new Map(),verifyQuestionsAdminSessionToken=()=>true;',
    'const consumeRateLimit=async()=>({allowed:true}),declaracoesDe=async()=>null;',
    'const eleitos2026='+JSON.stringify([e])+',candidaturasPorId=new Map([["123",{}]]);',
    'const consultarCasas=async()=>({atuais:'+JSON.stringify(atuais)+',avisos:[]});',
    'const buscarPessoaPoliticaConfirmadaPorCandidatura=id=>"p"+id;',
    'export const registros=[];',
    'async function sql(q,...v){if(q[0].startsWith("SELECT"))return registros;',
    'if(!q[0].startsWith("INSERT")||!q.join("").includes("ON CONFLICT DO NOTHING")||!q.join("").includes("\'pendente\',false"))throw Error();',
    'for(const n of JSON.parse(v[0]))registros.push({candidatura_id:n.id,url:n.url,plataforma:"Página institucional",estado:"pendente"});return registros;}'
  ].join("\n");
  salvar("rota",mock+"\n"+rota.replace(/^import .* from "(?:@|next).*$/gm,"").replace('const {sql}=await import("@/lib/interesses/db");',"").replace("process.env.VERCEL_ENV",'"production"'));
  const {POST,registros}=await importar("rota");
  const pedido=(itens,origin="https://example.org")=>POST(new Request("https://example.org/api",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(itens?{acao:"importar",itens}:{})}));
  const item={id:"123",url:atuais[0].pagina};
  assert.equal((await pedido()).status,200);
  assert.equal((await pedido([item],"https://example.com")).status,403);
  assert.equal((await pedido([item,item])).status,409);
  assert.equal((await pedido([{...item,url:"https://example.org"}])).status,409);
  assert.equal(registros.length,0);
  assert.deepEqual(await (await pedido([item])).json(),{salvos:["123"]});
  assert.equal((await pedido([item])).status,409);
  await t.test("terceira fonte só lê destinos autorizados, sem escrita",async()=>{
    const consultar=chaves=>POST(new Request("https://example.org/api",{method:"POST",headers:{origin:"https://example.org","content-type":"application/json"},body:JSON.stringify({acao:"terceira",chaves})}));
    const {alvos}=await (await pedido()).json();
    assert.deepEqual(alvos.map(r=>r.url),["https://www.ana.com.br/"]);
    const chave=JSON.stringify(["123",alvos[0].url]);
    const resposta=await consultar([chave]);
    assert.equal(resposta.status,200);
    assert.ok(Date.parse((await resposta.json()).leituras[0].consultadoEm));
    assert.equal((await consultar([chave,chave])).status,400);
    assert.equal((await consultar(["https://example.org"])).status,409);
    registros.push({...registros[0],url:alvos[0].url,plataforma:"Site oficial",estado:"arquivada"});
    assert.equal((await consultar([chave])).status,409);
    registros.pop();
    assert.equal(registros.length,1);
  });
  registros[0].estado="arquivada";
  assert.equal((await pedido([item])).status,409);
  assert.equal(registros.length,1);
  await t.test("lotes sociais revalidam a prévia e preservam decisões",async()=>{
    const x="https://x.com/ana";
    const pagina={id:"11",versao:1,candidatura_id:"123",plataforma:"Página institucional",url:atuais[0].pagina,estado:"pendente",classe:"Não definida"};
    const perfil={...pagina,id:"22",plataforma:"X",url:x,intacta:true};
    const base={donos:new Map([[x,["123"]]]),declarados:new Map([["123",[x]]])};
    const linhas=[comp(atuais,["123"],[pagina])];
    const cruzar=(fontes,fonte=base)=>f.cruzarRedes(linhas,atuais,[pagina,...fontes],fonte);
    const chave=cruzar([perfil])[0].resultados[0].selecao.chave;
    const confirmar=(fontes,itens=[chave])=>f.selecionarRedes(cruzar(fontes),linhas,"confirmarRedes",itens);
    assert.equal(confirmar([perfil])[0].evidencia,f.arquivoCamara);
    assert.equal(confirmar([perfil],[chave,chave]),null);
    assert.equal(confirmar([perfil],[chave+"x"]),null);
    for(const mudanca of [{versao:2},{estado:"arquivada"},{estado:"confirmada"},{intacta:false},{classe:"Histórico ou inativo"}]){
      assert.equal(confirmar([{...perfil,...mudanca}]),null);
    }
    assert.equal(confirmar([perfil,{...perfil,id:"23",estado:"arquivada"}]),null);
    assert.equal(cruzar([],null)[0].resultados[0].selecao,null);
    assert.equal(cruzar([])[0].resultados[0].selecao.acao,"cadastrarRedes");
    const outro={...base,donos:new Map([[x,["123","9"]]])};
    assert.deepEqual(cruzar([],outro)[0].resultados[0].causas,["Outra candidatura no TSE"]);
    assert.equal(cruzar([],outro)[0].resultados[0].selecao,null);
    const copia=[{...linhas[0],atual:{...atuais[0],copia:true}}];
    assert.equal(f.cruzarRedes(copia,atuais,[pagina,perfil],base)[0].resultados[0].selecao,null);
    pagina.versao++;
    assert.equal(confirmar([perfil]),null);
  });
  await t.test("rota social exige ateste, grava só a seleção e bloqueia repetição",async()=>{
    const x="https://x.com/ana";
    const stub=mock.slice(0,mock.indexOf("async function sql")).replace("declaracoesDe=async()=>null",
      'declaracoesDe=async()=>({consultadoEm:"hoje",donos:new Map([["https://x.com/ana",["123"]]]),declarados:new Map([["123",["https://x.com/ana"]]])})');
    const sql=async(q,...v)=>{
      if(q[0].startsWith("SELECT"))return registros;
      const itens=JSON.parse(v[0]);
      if(q[0].startsWith("INSERT")){
        for(const i of itens)registros.push({...i,id:"20",candidatura_id:i.id,versao:1,intacta:true,classe:"Não definida",estado:"pendente"});
      }else if(q[0].startsWith("UPDATE")){
        for(const i of itens)Object.assign(registros.find(r=>r.id===i.fonte_id),{estado:"confirmada",nota:i.nota,evidencia:i.evidencia,versao:2});
      }else throw Error();
      return itens;
    };
    salvar("social",stub+"\nconst sql="+sql.toString()+";\n"+rota.replace(/^import .* from "(?:@|next).*$/gm,"").replace('const {sql}=await import("@/lib/interesses/db");',"").replace("process.env.VERCEL_ENV",'"production"'));
    const api=await importar("social");
    api.registros.push({id:"11",versao:1,candidatura_id:"123",plataforma:"Página institucional",url:atuais[0].pagina,estado:"pendente",classe:"Não definida"});
    const pedir=(acao,itens,conferido)=>api.POST(new Request("https://example.org/api",{method:"POST",headers:{origin:"https://example.org","content-type":"application/json"},body:JSON.stringify({acao,itens,conferido})}));
    const previa=async()=>(await (await pedir("consultar")).json()).cruzamento[0].resultados[0].selecao.chave;
    const novo=await previa();
    assert.equal((await pedir("confirmarRedes",[novo],true)).status,409);
    assert.deepEqual(await (await pedir("cadastrarRedes",[novo])).json(),{salvos:1,total:1});
    assert.equal(api.registros[1].url,x);
    assert.equal((await pedir("cadastrarRedes",[novo])).status,409);
    const pendente=await previa();
    assert.equal((await pedir("confirmarRedes",[pendente],false)).status,400);
    assert.equal(api.registros[1].estado,"pendente");
    assert.equal((await pedir("confirmarRedes",[pendente],true)).status,200);
    assert.equal(api.registros[1].evidencia,f.arquivoCamara);
    assert.match(api.registros[1].nota,/123/);
    assert.equal((await pedir("confirmarRedes",[pendente],true)).status,409);
    assert.equal(api.registros[0].estado,"pendente");
  });
});
