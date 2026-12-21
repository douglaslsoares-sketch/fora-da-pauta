const {test}=require("node:test"),assert=require("node:assert/strict");
const {stripTypeScriptTypes}=require("node:module");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {pathToFileURL}=require("node:url");
test("Câmara e Senado, comparação conservadora sem escrita",async t=>{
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
  const arquivo=[{uri:"/deputados/99",nomeCivil:"Ex"},{uri:"/deputados/15",nomeCivil:"Ana Márcia",ufNascimento:"BA",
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
  assert.doesNotMatch(rota,/\b(INSERT|UPDATE|DELETE)\b/i);
});
