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
    for(const nome of ["coleta-publica","localizar-publicacoes","pesquisa-publica","rss-piloto"]){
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
      export const referencias=new Map(),historico=[];
      export let falhar=false;
      export function falharGravacao(){falhar=true;}
      export async function sql(strings,...valores){
        const query=strings.join("?");
        if(query.includes("pg_try_advisory"))return [{adquirida:true}];
        if(query.startsWith("CREATE"))return [];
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
        if(query.startsWith("SELECT count"))return [{total:referencias.size}];
        if(query.startsWith("SELECT chave"))return [...referencias.values()];
        throw new Error("Consulta inesperada");
      }
      sql.begin=async fn=>fn(sql);
    `);
    process.env.VERCEL_ENV="production";
    global.fetch=async()=>new Response('<rss version="2.0"><channel><item><title>José Exemplo debate</title><link>https://agenciabrasil.ebc.com.br/noticia/exemplo</link></item></channel></rss>');
    const modulo=await import(pathToFileURL(path.join(pasta,"coleta-publica.js")));
    const db=await import(pathToFileURL(path.join(pasta,"db.js")));
    const primeira=await modulo.executarColetaPublica();
    assert.equal(primeira.novas,1);
    assert.equal(primeira.fontes.length,2);
    const segunda=await modulo.executarColetaPublica();
    assert.equal(segunda.novas,0);
    const fila=await modulo.consultarFilaPublica(0);
    assert.equal(fila.total,1);assert.equal(fila.referencias[0].nome,"José Exemplo");
    assert.ok(Array.isArray(fila.ultima.fontes));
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
