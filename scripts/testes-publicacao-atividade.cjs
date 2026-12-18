// Node 24+: fluxo editorial com banco simulado, sem publicar dados reais.
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module"),{pathToFileURL}=require("node:url");
test("publicação exige revisão salva; snapshot público isolado, correção e retirada",async()=>{
 const pasta=fs.mkdtempSync(path.join(os.tmpdir(),"fdp-publicacao-")),env=process.env.VERCEL_ENV;
 try{
  fs.writeFileSync(path.join(pasta,"package.json"),'{"type":"module"}');
  for(const nome of ["publicacao-atividade","rascunho-atividade-modelo","evidencia-atividade","rss-piloto","localizar-publicacoes","pesquisa-publica"]){
   const fonte=fs.readFileSync(path.join(__dirname,"..","lib","eleicoes",nome+".ts"),"utf8")
     .replace('import "server-only";','').replace(/@\/lib\/eleicoes\//g,"./").replace(/@\/lib\/interesses\/db/g,"./db").replace(/"\.\/([a-z-]+)"/g,'"./$1.js"');
   fs.writeFileSync(path.join(pasta,nome+".js"),stripTypeScriptTypes(fonte,{mode:"transform"}));
  }
  const id="12345678901",chave="a".repeat(64),versao="2020-01-03T12:00:00.000Z",v2="2020-01-04T12:00:00.000Z";
  fs.writeFileSync(path.join(pasta,"acompanhamento-politico.js"),'export const candidaturasPorId=new Map([["'+id+'",{}]]);');
  fs.writeFileSync(path.join(pasta,"db.js"),`
    export const drafts=new Map(), snapshots=new Map(), queries=[];
    let tabela=false,contador=0;
    export async function sql(strings,...v){
      const q=strings.join("?");queries.push(q);
      if(q.includes("pg_try_advisory"))return [{adquirida:true}];
      if(q.startsWith("SELECT to_regclass"))return [{existe:tabela,publicada:tabela,rascunho:drafts.size>0}];
      if(q.startsWith("SELECT d.chave")){const r=drafts.get(v[0]);return r&&r.situacao==="selecionada"?[r]:[];}
      if(q.startsWith("CREATE TABLE")){tabela=true;return [];}
      if(q.startsWith("CREATE INDEX"))return [];
      if(q.startsWith("INSERT INTO public.politicos_publicacoes_atividade")){
        const [chave,candidatura_id,titulo,resumo,data_fato,natureza,fonte,titulo_fonte,fonte_url,mandato,ambiente,versao_rascunho]=v;
        const anterior=snapshots.get(chave);
        if(anterior&&!anterior.retirada_em&&anterior.versao_rascunho===versao_rascunho)return [];
        snapshots.set(chave,{chave,candidatura_id,titulo,resumo,data_fato,natureza,fonte,titulo_fonte,fonte_url,mandato,ambiente,versao_rascunho,publicada_em:new Date(Date.UTC(2020,1,1,0,0,++contador)).toISOString(),retirada_em:null});
        return [{chave}];
      }
      if(q.startsWith("UPDATE public.politicos_publicacoes_atividade")){const r=snapshots.get(v[0]);if(!r||r.retirada_em||r.publicada_em!==v[1])return [];r.retirada_em=new Date().toISOString();return [{chave:v[0]}];}
      if(q.startsWith("SELECT chave,candidatura_id"))return JSON.parse(v[0]).map(k=>snapshots.get(k)).filter(Boolean);
      if(q.startsWith("SELECT chave,titulo"))return [...snapshots.values()].filter(r=>r.candidatura_id===v[0]&&!r.retirada_em);
      throw Error("SQL inesperado: "+q);
    }
    sql.begin=async fn=>fn(sql);
  `);
  const m=await import(pathToFileURL(path.join(pasta,"publicacao-atividade.js")));
  const db=await import(pathToFileURL(path.join(pasta,"db.js")));
  const modelo=await import(pathToFileURL(path.join(pasta,"rascunho-atividade-modelo.js")));
  process.env.VERCEL_ENV="production";
  const comando={acao:"publicar",chave,versao};
  assert.equal(modelo.validarComandoPublicacao({...comando,versao:"data inválida"}),null);
  assert.equal((await m.alterarPublicacaoAtividade(comando)).estado,"invalida");assert.deepEqual(await m.consultarCronologiaEditorial(id),[]);
  const r={chave,candidatura_id:id,situacao:"selecionada",titulo:"Atuação pública de exemplo",resumo:"Participou de uma reunião pública documentada.",data_fato:"2020-01-01",natureza:"fato-documentado",notas:"CONFIDENCIAL",
    identidade_conferida:true,fonte_conferida:true,data_conferida:true,contexto_conferido:true,atualizado_em:versao,revisada_em:"2020-01-02T12:00:00.000Z",fonte:"Agência Brasil — Política",titulo_fonte:"Notícia de exemplo",fonte_url:"https://agenciabrasil.ebc.com.br/politica/noticia/2020-01/exemplo",mandato:"sem-mandato",ambiente:"externo"};
  db.drafts.set(chave,r);
  for(const patch of [{situacao:"descartada"},{identidade_conferida:false},{fonte_conferida:false},{data_conferida:false},{contexto_conferido:false},{data_fato:null},{natureza:"alegacao"},{natureza:"nao-classificada"},{data_fato:"2999-01-01"},{resumo:"Trecho interrompido [...]"},{fonte_url:"https://example.org/a"},{candidatura_id:"99999999999"},{atualizado_em:v2},{revisada_em:v2}]){
    db.drafts.set(chave,{...r,...patch});assert.equal((await m.alterarPublicacaoAtividade(comando)).estado,"invalida",JSON.stringify(patch));assert.equal(db.snapshots.size,0);
  }
  db.drafts.set(chave,r);
  assert.equal((await m.alterarPublicacaoAtividade(comando)).estado,"publicada");
  assert.equal((await m.alterarPublicacaoAtividade(comando)).estado,"ja-publicada");
  let publico=await m.consultarCronologiaEditorial(id);
  assert.equal(publico.length,1);assert.equal(publico[0].titulo,r.titulo);assert.equal(publico[0].categoria,"Fato documentado");
  assert.equal(publico[0].fontes[0].url,r.fonte_url);assert.ok(!JSON.stringify(publico).includes("CONFIDENCIAL"));
  assert.deepEqual(await m.consultarCronologiaEditorial("00000000000"),[]);
  db.drafts.set(chave,{...r,titulo:"Título corrigido",atualizado_em:v2});
  assert.equal((await m.consultarCronologiaEditorial(id))[0].titulo,r.titulo);
  assert.equal((await m.alterarPublicacaoAtividade(comando)).estado,"invalida");
  assert.equal((await m.alterarPublicacaoAtividade({...comando,versao:v2})).estado,"publicada");
  assert.equal((await m.consultarCronologiaEditorial(id))[0].titulo,"Título corrigido");
  const publicacao=(await m.consultarEstadoPublicacoes([chave]))[chave];
  assert.equal(publicacao.candidaturaId,id);assert.equal(publicacao.versaoRascunho,v2);
  assert.equal((await m.alterarPublicacaoAtividade({acao:"retirar",chave,versao})).estado,"invalida");
  assert.equal((await m.alterarPublicacaoAtividade({acao:"retirar",chave,versao:publicacao.publicadaEm})).estado,"retirada");
  assert.deepEqual(await m.consultarCronologiaEditorial(id),[]);assert.equal(db.drafts.get(chave).titulo,"Título corrigido");
  assert.ok((await m.consultarEstadoPublicacoes([chave]))[chave].retiradaEm);
  assert.equal((await m.alterarPublicacaoAtividade({...comando,versao:v2})).estado,"publicada");
  assert.equal((await m.consultarCronologiaEditorial(id)).length,1);
  process.env.VERCEL_ENV="preview";await assert.rejects(m.alterarPublicacaoAtividade(comando));assert.deepEqual(await m.consultarCronologiaEditorial(id),[]);
 }finally{if(env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=env;fs.rmSync(pasta,{recursive:true,force:true});}
});
