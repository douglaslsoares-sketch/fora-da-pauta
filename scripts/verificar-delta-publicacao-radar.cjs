// Só admite saídas do radar com vínculo preservado e transição administrativa inequívoca.
// Não indica resolução. Mudança de motivo ou perda de vínculo requer revisão.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
const {registerHooks}=require("node:module");registerHooks({resolve(s,c,n){try{return n(s,c)}catch(e){if(e.code==="ERR_MODULE_NOT_FOUND"&&s.startsWith("./"))return n(s+".ts",c);throw e;}}});
const {montarRadar}=require("../lib/eleicoes/radar-fiscalizacao.ts");
const base=path.resolve(process.argv[2]),stage=path.resolve(process.argv[3]),dest=process.argv[4],head=process.argv[5];
const read=(r,p)=>JSON.parse(fs.readFileSync(path.join(r,p),"utf8"));
const summary="data/eleicoes/gerado/resumo-rastreamento-nacional.json",med="data/eleicoes/gerado/medicoes-nacionais.json";
const before=montarRadar(base),after=montarRadar(stage);
assert.equal(before.ufsVerificadas.length,27);assert.equal(after.ufsVerificadas.length,27);assert.ok(before.referenciaObras&&after.referenciaObras);
const key=i=>[i.uf,i.ibge,i.tipo,i.identificador].join(":");
const sig=i=>JSON.stringify([i.emendas.slice().sort(),i.motivos.map(m=>m.id).sort()]);
const now=new Map(after.itens.map(i=>[key(i),i])),old=new Map(before.itens.map(i=>[key(i),i]));
const changed=before.itens.filter(i=>now.has(key(i))&&sig(i)!==sig(now.get(key(i))));
const loadPack=(r,uf)=>JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(r,"public/dados/politicos/rastreamento-nacional",uf+".b64"),"utf8"),"base64")));
const allowed=new Set(["Aguardando Prestação de Contas","Prestação de Contas em Análise"]);
let blocked=changed.length>0,saidas=[];
for(const i of before.itens.filter(i=>!now.has(key(i)))){
  if(i.tipo!=="convenio"){blocked=true;continue;}
  const a=loadPack(base,i.uf),b=loadPack(stage,i.uf),x=a.instrumentos[i.identificador],y=b.instrumentos[i.identificador];
  const links=b.municipios[i.ibge]?.convenios.filter(v=>v.numero===i.identificador&&!v.conflito).map(v=>v.codigo)??[];
  if(!x||!y||x.situacao===y.situacao||!allowed.has(y.situacao)||!i.emendas.every(c=>links.includes(c))){blocked=true;continue;}
  saidas.push({uf:i.uf,ibge:i.ibge,convenio:i.identificador,motivosAnteriores:i.motivos.map(m=>m.id),situacaoAnterior:x.situacao,situacaoAtual:y.situacao});
}
const a=read(base,summary),b=read(stage,summary),am=read(base,med),bm=read(stage,med);
const fresh=(x,y)=>Number.isFinite(Date.parse(x))&&Number.isFinite(Date.parse(y))&&Date.parse(y)>=Date.parse(x);
const datas={convenios:fresh(a.fonteConvenios.lastModified,b.fonteConvenios.lastModified),pagamentos:fresh(a.fontePagamentos.lastModified,b.fontePagamentos.lastModified),medicoes:fresh(am.fonteMedicoes.lastModified,bm.fonteMedicoes.lastModified)};
const publicavel=!blocked&&Object.values(datas).every(Boolean);
fs.writeFileSync(dest,JSON.stringify({baseGit:head,publicavel,datas,saidas,novos:[...now.keys()].filter(k=>!old.has(k)).length,alterados:changed.length},null,2)+"\n");
console.log("DELTA_PUBLICACAO="+JSON.stringify({publicavel,datas,saidas,alterados:changed.length}));
if(!publicavel)process.exitCode=1;
