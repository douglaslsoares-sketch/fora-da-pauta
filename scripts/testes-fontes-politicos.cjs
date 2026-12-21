// Node 24. Sem rede, credenciais ou acesso ao PostgreSQL.
const {test}=require("node:test"),assert=require("node:assert/strict");
const {stripTypeScriptTypes}=require("node:module");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {pathToFileURL}=require("node:url");
const ler=nome=>fs.readFileSync(path.join(__dirname,"..",nome),"utf8");
function pacote(conteudo){
  const {crc32,deflateRawSync}=require("node:zlib");
  const nome=Buffer.from("rede_social_candidato_2026_BRASIL.csv");
  const dados=Buffer.from(conteudo,"latin1"),compacto=deflateRawSync(dados);
  const local=Buffer.alloc(30),central=Buffer.alloc(46),fim=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(8,8);
  local.writeUInt32LE(crc32(dados),14);local.writeUInt32LE(compacto.length,18);
  local.writeUInt32LE(dados.length,22);local.writeUInt16LE(nome.length,26);
  central.writeUInt32LE(0x02014b50);local.copy(central,6,4,30);
  fim.writeUInt32LE(0x06054b50);fim.writeUInt16LE(1,8);fim.writeUInt16LE(1,10);
  fim.writeUInt32LE(46+nome.length,12);fim.writeUInt32LE(30+nome.length+compacto.length,16);
  return Buffer.concat([local,nome,compacto,central,nome,fim]);
}
test("fontes oficiais: validação de perfis e revisão administrativa",async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"fontes-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const arquivo=nome=>path.join(dir,nome+".mjs");
  const gravar=(nome,src)=>fs.writeFileSync(arquivo(nome),stripTypeScriptTypes(src,{mode:"transform"}));
  gravar("modelo",ler("lib/eleicoes/fontes-politicos.ts"));
  const {endereco}=await import(pathToFileURL(arquivo("modelo")));
  for(const [p,url,normal] of [
    ["Instagram","www.instagram.com/Exemplo/?igsh=abc","instagram.com/exemplo"],
    ["X","twitter.com/Exemplo#foto","x.com/exemplo"],
    ["TikTok","tiktok.com/@EXEMPLO","tiktok.com/@exemplo"],
    ["YouTube","www.youtube.com/channel/ABC_1","youtube.com/channel/ABC_1"],
    ["Facebook","m.facebook.com/profile.php?id=123&fbclid=4","facebook.com/profile.php?id=123"],
    ["Página institucional","www.example.org/pessoa?utm_source=teste","www.example.org/pessoa"]
  ])assert.equal(endereco("https://"+url,p),"https://"+normal);
  for(const url of ["http://instagram.com/a","https://instagram.com.exemplo.org/a","https://instagram.com/p/123",
    "https://x.com/a","https://instagram.com/","https://a:b@instagram.com/a","javascript:alert(1)"])
    assert.equal(endereco(url,"Instagram"),null);
  for(const url of ["https://localhost/a","https://127.0.0.1/","https://instagram.com/p/123"])
    assert.equal(endereco(url,"Site oficial"),null);
  gravar("redes",ler("lib/eleicoes/redes-tse.ts").replace('import "server-only";','').replace('"./fontes-politicos"','"./modelo.mjs"'));
  const {perfis,indexar}=await import(pathToFileURL(arquivo("redes")));
  for(const caminho of ["photo.php?fbid=10","PHOTO.PHP","story.php?story_fbid=12","permalink.php","share.php","l.php","profile.php?id=1&id=2","photo/"]){
    assert.equal(endereco("https://www.facebook.com/"+caminho,"Facebook"),null);
  }
  assert.equal(endereco("https://facebook.com/ricardo.vale","Facebook"),"https://facebook.com/ricardo.vale");
  const arquivoTSE=pacote(['"AA_ELEICAO";"SQ_CANDIDATO";"DS_URL";"SG_UF"',
    '2026;00123;"WWW.INSTAGRAM.COM/Exemplo";DF',
    '2026;123;"https://instagram.com/exemplo/?utm_medium=1";DF',
    '2026;123;"http://twitter.com/Exemplo";DF',
    '2026;123;"https://www.youtube.com/@exemplo";DF',
    '2026;123;"https://instagram.com.evil.org/exemplo";DF',
    '2026;123;"https://example.org/a;b";DF',
    '2022;123;"https://instagram.com/antigo";DF',
    '2026;789;"https://facebook.com/photo.php?fbid=1";RN',
    '2026;790;"https://facebook.com/photo.php?fbid=2";DF',
    '2026;456;"https://instagram.com/outra";DF'].join("\r\n"));
  const indice=indexar(arquivoTSE);
  assert.deepEqual(perfis(indice,"123").perfis.map(p=>p.url),["https://instagram.com/exemplo","https://x.com/exemplo","https://youtube.com/@exemplo"]);
  assert.equal(perfis(indice,"123").outros,2);
  assert.equal(perfis(indice,"000456").perfis.length,1);
  assert.equal(perfis(indice,"789").perfis.length,0);
  assert.equal(perfis(indice,"789").outros,1);
  assert.equal(perfis(indice,"790").perfis.length,0);
  assert.throws(()=>indexar(pacote("cabecalho;invalido")));
  assert.throws(()=>indexar(arquivoTSE.subarray(0,40)));
  const original=global.fetch;
  t.after(()=>{global.fetch=original;});
  let chamadas=0;
  global.fetch=async url=>{
    chamadas++;
    assert.equal(new URL(url).hostname,"cdn.tse.jus.br");
    return chamadas===1?new Response("",{status:503}):new Response(arquivoTSE);
  };
  gravar("db",`
    export const fontes=[];
    export async function sql(partes,...v){
      const q=partes.join("?").trim();
      if(q.includes("to_regclass"))return [{existe:true}];
      if(q.startsWith("CREATE")||q.startsWith("ALTER"))return [];
      if(q.startsWith("INSERT")){
        if(fontes.some(f=>f.url===v[3]&&f.estado!=="arquivada"))throw {code:"23505"};
        fontes.push({candidatura:v[0],plataforma:v[2],url:v[3],origem_tse:v[4],classe:"Não definida",id:String(fontes.length+1),estado:"pendente",versao:1,preparar:false});
        return [];
      }
      if(q.startsWith("SELECT id"))return fontes.filter(f=>f.candidatura===v[0]);
      const f=fontes.find(f=>f.id===v.at(-3)&&f.candidatura===v.at(-2)&&f.versao===v.at(-1));
      if(!f)return [];
      if(q.startsWith("UPDATE")){
        if(q.includes("confirmada_em=now"))Object.assign(f,{estado:"confirmada",preparar:v[2]});
        else if(q.includes("SET classe=")){f.classe=v[0];if(v[0]==="Histórico ou inativo")f.preparar=false;}
        else Object.assign(f,{estado:v[0],preparar:false});
        f.versao++;
      }
      return [f];
    }`);
  gravar("api",`
    import {descobrir} from "./redes.mjs";
    import {validarFonte,endereco} from "./modelo.mjs";
    const NextResponse=Response,QUESTIONS_ADMIN_COOKIE="sessao";
    const cookies=async()=>new Map([["sessao",{value:"ok"}]]);
    const verifyQuestionsAdminSessionToken=s=>s==="ok";
    const consumeRateLimit=async()=>({allowed:true});
    const candidaturasPorId=new Map([["a",1],["b",2],["123",3]]);
    const buscarPessoaPoliticaConfirmadaPorCandidatura=()=>null;
  `+ler("app/api/admin/fontes-politicos/route.ts").replace(/^import .*$/gm,"").replaceAll("@/lib/interesses/db","./db.mjs").replaceAll("process.env.VERCEL_ENV",'"production"'));
  const {GET,POST}=await import(pathToFileURL(arquivo("api")));
  const origem="https://example.org";
  const req=(p,d,origin=origem)=>new Request(origem+"/?candidatura="+p,d?{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(d)}:{});
  const enviar=async(d,p="a",o)=> (await POST(req(p,d,o))).status;
  const fonte={acao:"cadastrar",plataforma:"X",url:"https://x.com/Exemplo",preparar:true};
  assert.equal(await enviar(fonte,"a","https://example.net"),403);
  assert.equal(await enviar(fonte,"c"),400);
  assert.equal(await enviar(fonte),201);
  assert.equal(await enviar({...fonte,url:"https://twitter.com/exemplo/"},"b"),409);
  const lista=async p=>(await (await GET(req(p))).json()).fontes;
  assert.deepEqual(await lista("b"),[]);
  assert.equal((await lista("a"))[0].preparar,false);
  const revisar={acao:"confirmar",id:"1",versao:1,evidencia:"https://example.org/perfil",nota:"Link na ficha pública",conferido:true,preparar:true};
  const {fontes}=await import(pathToFileURL(arquivo("db")));
  fontes.push({id:"90",candidatura:"a",versao:1,estado:"pendente",plataforma:"Facebook",url:"https://facebook.com/photo.php"});
  assert.equal(await enviar({...revisar,id:"90"}),400);
  assert.equal(fontes.at(-1).estado,"pendente");
  assert.equal(await enviar({...fonte,plataforma:"Facebook",url:"https://facebook.com/photo.php?fbid=12"}),400);
  assert.equal(await enviar(revisar,"b"),409);
  assert.equal(await enviar({...revisar,conferido:false}),400);
  assert.equal(await enviar({...revisar,evidencia:fonte.url}),400);
  assert.equal(await enviar(revisar),200);
  assert.equal((await lista("a"))[0].preparar,true);
  assert.equal(await enviar(revisar),409);
  const classificar=(classe,versao)=>enviar({acao:"classificar",id:"1",versao,classe});
  assert.equal(await classificar("Inventada",2),400);
  assert.equal(await classificar("Principal",2),200);
  assert.equal(await classificar("Campanha",2),409);
  assert.equal((await lista("a"))[0].estado,"confirmada");
  assert.equal((await lista("a"))[0].preparar,true);
  assert.equal(await classificar("Histórico ou inativo",3),200);
  assert.equal((await lista("a"))[0].preparar,false);
  assert.equal(await enviar({acao:"descobrir"},"123"),503);
  const resposta=await POST(req("123",{acao:"descobrir"}));
  assert.equal((await resposta.json()).perfis.length,3);
  assert.deepEqual(await lista("123"),[]);
  assert.equal(await enviar({...fonte,tse:true,url:"https://x.com/outro"},"123"),409);
  assert.equal(await enviar({...fonte,tse:true,plataforma:"Instagram",url:"https://instagram.com/exemplo"},"123"),201);
  const importada=(await lista("123"))[0];
  assert.ok(importada.origem_tse);
  assert.equal(importada.estado,"pendente");
  assert.equal(importada.preparar,false);
  assert.equal(chamadas,2);
  assert.equal(await enviar({acao:"arquivar",id:"1",versao:4}),200);
  assert.equal((await lista("a"))[0].preparar,false);
  assert.equal(await enviar({acao:"reabrir",id:"1",versao:5}),200);
  assert.equal((await lista("a"))[0].estado,"pendente");
});
