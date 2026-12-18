// Node 24+: validação e persistência de rascunhos com banco simulado.
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{pathToFileURL}=require("node:url");

test("rascunho editorial: validação, seleção, persistência, consulta e separação da cronologia",async()=>{
 const pasta=fs.mkdtempSync(path.join(os.tmpdir(),"fdp-rascunho-"));
 const env=process.env.VERCEL_ENV;
 try{
  fs.writeFileSync(path.join(pasta,"package.json"),'{"type":"module"}');
  for(const nome of ["rascunho-atividade","rascunho-atividade-modelo"]){
   const fonte=fs.readFileSync(path.join(__dirname,"..","lib","eleicoes",nome+".ts"),"utf8")
     .replace('import "server-only";','').replace(/@\/lib\/interesses\/db/g,"./db").replace(/"\.\/([a-z-]+)"/g,'"./$1.js"');
   fs.writeFileSync(path.join(pasta,nome+".js"),stripTypeScriptTypes(fonte,{mode:"transform"}));
  }
  const chave="a".repeat(64), outra="b".repeat(64);
  fs.writeFileSync(path.join(pasta,"db.js"),`
    export const selecionadas=new Set(), rascunhos=new Map(), consultas=[];
    let existe=false;
    export async function sql(strings,...v){
      const q=strings.join("?");consultas.push(q);
      if(q.includes("pg_try_advisory"))return [{adquirida:true}];
      if(q.startsWith("SELECT r.chave FROM public.politicos_referencias"))return selecionadas.has(v[0])?[{chave:v[0]}]:[];
      if(q.startsWith("CREATE TABLE IF NOT EXISTS public.politicos_rascunhos_atividade")){existe=true;return [];}
      if(q.startsWith("INSERT INTO public.politicos_rascunhos_atividade")){
        const [chave,titulo,resumo,data_fato,natureza,notas,identidade_conferida,fonte_conferida,data_conferida,contexto_conferido]=v;
        rascunhos.set(chave,{chave,titulo,resumo,data_fato,natureza,notas,identidade_conferida,fonte_conferida,data_conferida,contexto_conferido,atualizado_em:new Date().toISOString()});
        return [{chave}];
      }
      if(q.startsWith("SELECT to_regclass"))return [{existe}];
      if(q.startsWith("SELECT r.chave,r.titulo"))return JSON.parse(v[0]).filter(k=>selecionadas.has(k)&&rascunhos.has(k)).map(k=>rascunhos.get(k));
      throw Error("SQL inesperado");
    }
    sql.begin=async fn=>fn(sql);
  `);
  const m=await import(pathToFileURL(path.join(pasta,"rascunho-atividade.js")));
  const modelo=await import(pathToFileURL(path.join(pasta,"rascunho-atividade-modelo.js")));
  const db=await import(pathToFileURL(path.join(pasta,"db.js")));
  process.env.VERCEL_ENV="production";
  const inicial={chave,titulo:"Pedido público",resumo:"Trecho inicial da fonte, ainda não confirmado.",dataFato:null,natureza:"nao-classificada",notas:"",identidadeConferida:false,fonteConferida:false,dataConferida:false,contextoConferido:false};
  assert.deepEqual(modelo.validarRascunhoAtividade(inicial),inicial);
  for(const alteracao of [{chave:"inválida"},{dataFato:"2026-02-30"},{dataConferida:true},{contextoConferido:true},{resumo:"",fonteConferida:true},{natureza:"invalida"},{titulo:"a"},{notas:"x".repeat(2401)}])assert.equal(modelo.validarRascunhoAtividade({...inicial,...alteracao}),null);
  assert.deepEqual(await m.consultarRascunhosAtividade([chave]),{});
  assert.equal(await m.salvarRascunhoAtividade(inicial),"nao-selecionada");assert.equal(db.rascunhos.size,0);
  db.selecionadas.add(chave);
  assert.equal(await m.salvarRascunhoAtividade(inicial),"salvo");
  let l=await m.consultarRascunhosAtividade([chave,outra]);
  assert.equal(l[chave].dataFato,null);assert.equal(l[chave].fonteConferida,false);assert.equal(l[outra],undefined);
  const rev={...inicial,titulo:"Manifestação revisada",natureza:"declaracao-publica",dataFato:"2026-12-16",identidadeConferida:true,fonteConferida:true,dataConferida:true,contextoConferido:true};
  assert.equal(await m.salvarRascunhoAtividade(rev),"salvo");assert.equal(db.rascunhos.size,1);
  l=await m.consultarRascunhosAtividade([chave]);assert.equal(l[chave].titulo,rev.titulo);assert.equal(l[chave].dataFato,rev.dataFato);
  db.selecionadas.delete(chave);
  assert.deepEqual(await m.consultarRascunhosAtividade([chave]),{});assert.equal(await m.salvarRascunhoAtividade(inicial),"nao-selecionada");
  assert.equal(db.rascunhos.size,1);db.selecionadas.add(chave);
  assert.equal((await m.consultarRascunhosAtividade([chave]))[chave].titulo,rev.titulo);
  assert.ok(db.consultas.filter(q=>/^(INSERT|UPDATE|DELETE)/.test(q)).every(q=>q.startsWith("INSERT INTO public.politicos_rascunhos_atividade")));
  process.env.VERCEL_ENV="preview";await assert.rejects(m.salvarRascunhoAtividade(inicial));assert.deepEqual(await m.consultarRascunhosAtividade([chave]),{});
 }finally{if(env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=env;fs.rmSync(pasta,{recursive:true,force:true});}
});
