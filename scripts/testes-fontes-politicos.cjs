// Node 24. Sem rede, credenciais ou acesso ao PostgreSQL.
const {test}=require("node:test"),assert=require("node:assert/strict");
const {stripTypeScriptTypes}=require("node:module");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {pathToFileURL}=require("node:url");
const ler=nome=>fs.readFileSync(path.join(__dirname,"..",nome),"utf8");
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
  gravar("db",`
    export const fontes=[];
    export async function sql(partes,...v){
      const q=partes.join("?").trim();
      if(q.includes("to_regclass"))return [{existe:true}];
      if(q.startsWith("CREATE"))return [];
      if(q.startsWith("INSERT")){
        if(fontes.some(f=>f.url===v[3]&&f.estado!=="arquivada"))throw {code:"23505"};
        fontes.push({candidatura:v[0],plataforma:v[2],url:v[3],id:"1",estado:"pendente",versao:1,preparar:false});
        return [];
      }
      if(q.startsWith("SELECT id"))return fontes.filter(f=>f.candidatura===v[0]);
      const f=fontes.find(f=>f.id===v.at(-3)&&f.candidatura===v.at(-2)&&f.versao===v.at(-1));
      if(!f)return [];
      if(q.startsWith("UPDATE")){
        if(q.includes("confirmada_em=now"))Object.assign(f,{estado:"confirmada",preparar:v[2]});
        else Object.assign(f,{estado:v[0],preparar:false});
        f.versao++;
      }
      return [f];
    }`);
  gravar("api",`
    import {validarFonte,endereco} from "./modelo.mjs";
    const NextResponse=Response,QUESTIONS_ADMIN_COOKIE="sessao";
    const cookies=async()=>new Map([["sessao",{value:"ok"}]]);
    const verifyQuestionsAdminSessionToken=s=>s==="ok";
    const consumeRateLimit=async()=>({allowed:true});
    const candidaturasPorId=new Map([["a",1],["b",2]]);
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
  assert.equal(await enviar(revisar,"b"),409);
  assert.equal(await enviar({...revisar,conferido:false}),400);
  assert.equal(await enviar({...revisar,evidencia:fonte.url}),400);
  assert.equal(await enviar(revisar),200);
  assert.equal((await lista("a"))[0].preparar,true);
  assert.equal(await enviar(revisar),409);
  assert.equal(await enviar({acao:"arquivar",id:"1",versao:2}),200);
  assert.equal((await lista("a"))[0].preparar,false);
  assert.equal(await enviar({acao:"reabrir",id:"1",versao:3}),200);
  assert.equal((await lista("a"))[0].estado,"pendente");
});
