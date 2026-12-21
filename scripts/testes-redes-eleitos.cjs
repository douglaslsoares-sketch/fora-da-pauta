const test=require("node:test");
const assert=require("node:assert/strict");
const {stripTypeScriptTypes}=require("node:module");
const fs=require("node:fs");

test("eleitos: prévia, conflitos, preservação de revisões, concorrência e repetição",async()=>{
  const src=fs.readFileSync("app/api/admin/fontes-politicos/eleitos/route.ts","utf8")
    .replace(/^import .* from "(?:@|next).*$/gm,"").replace('const {sql}=await import("@/lib/interesses/db");',"")
    .replace("process.env.VERCEL_ENV",'"production"');
  const mock=`
    const QUESTIONS_ADMIN_COOKIE="adm",cookies=async()=>new Map(),verifyQuestionsAdminSessionToken=()=>true;
    const consumeRateLimit=async()=>({allowed:true});
    const candidaturasPorId=new Map(["1","2","3","4","5"].map(id=>[id,{nomeUrna:"Nome "+id,uf:"DF"}]));
    const idsEleitosEm2026=new Set(["1","2","3","4","6","7"]);
    const eleitos2026=[{id:"6",nomeUrna:"Sem cadastro",uf:"GO"},{id:"7",nomeUrna:"Outra",uf:"ES"}];
    const buscarPessoaPoliticaConfirmadaPorCandidatura=id=>"p"+id;
    export const registros=[
      {candidatura_id:"1",url:"anterior",estado:"confirmada",nota:"preservar"},
      {candidatura_id:"1",url:"antiga",estado:"arquivada"},
      {candidatura_id:"5",url:"ocupada",estado:"pendente"}
    ];
    export const urls={"1":["anterior","antiga","nova","outra"],"2":["comum","ocupada"],"3":["comum","duvida"],"4":[],"6":["isolada","duvida"],"7":[]};
    const descobrir=async id=>({perfis:urls[id].map(url=>({url,plataforma:"Instagram"})),outros:id==="4"?1:0,consultadoEm:"2026-12-21T10:00:00Z"});
    async function sql(q,...v){
      if(q[0].startsWith("SELECT"))return registros;
      if(!q[0].startsWith("INSERT")||!q.join("").includes("ON CONFLICT DO NOTHING")||!q.join("").includes("'pendente',false"))throw Error();
      if(v[0]!=="2026-12-21T10:00:00Z")throw Error();
      const linhas=JSON.parse(v[1]);
      for(const l of linhas)registros.push({candidatura_id:l.id,url:l.url,estado:"pendente",pessoa:l.pessoa});
      return linhas;
    }
  `;
  const {POST,registros,urls}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(mock+src)).toString("base64"));
  const pedir=(acao,versao,origin="https://example.org")=>POST(new Request("https://example.org/api",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({acao,versao})}));
  const antes=structuredClone(registros);
  assert.equal((await pedir("consultar",null,"https://example.net")).status,403);
  assert.equal((await pedir("gravar")).status,400);
  const r=await (await pedir("consultar")).json();
  assert.equal(r.total,6);
  assert.equal(r.comPerfil,4);
  assert.equal(r.semFicha,2);
  assert.equal(r.pendencias.length,6);
  assert.deepEqual(r.pendencias.filter(p=>p.motivo.includes("Sem ficha")).map(p=>p.nome),["Sem cadastro","Outra"]);
  assert.deepEqual(r.redes[0],{plataforma:"Instagram",eleitos:4,novos:2,existentes:1,arquivados:1,conflitos:4,semFicha:2});
  urls["1"].push("mudou");
  assert.equal((await pedir("importar",r.versao)).status,409);
  urls["1"].pop();
  assert.deepEqual(registros,antes);
  assert.equal((await (await pedir("importar",r.versao)).json()).salvos,2);
  assert.deepEqual(registros.slice(0,3),antes);
  assert.deepEqual(registros.slice(3).map(f=>f.url),["nova","outra"]);
  assert.equal(registros[3].pessoa,"p1");
  assert.equal((await pedir("importar",r.versao)).status,409);
  assert.equal((await (await pedir("consultar")).json()).quantidade,0);
  assert.equal(registros.length,5);
  delete urls["2"];
  assert.equal((await pedir("consultar")).status,503);
});
