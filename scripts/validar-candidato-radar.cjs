// Reutiliza exatamente o clasificador do site, sem publicar.
const assert=require("node:assert/strict");
const {registerHooks}=require("node:module");
const fs=require("node:fs");
const path=require("node:path");
registerHooks({resolve(specifier,context,next){try{return next(specifier,context);}catch(error){if(error.code==="ERR_MODULE_NOT_FOUND"&&specifier.startsWith("./"))return next(specifier+".ts",context);throw error;}}});
const {montarRadar}=require("../lib/eleicoes/radar-fiscalizacao.ts");
const stage=path.resolve(process.argv[2]);const report=path.resolve(process.argv[3]);
const r=montarRadar(stage);
assert.equal(r.ufsVerificadas.length,27);assert.deepEqual(r.ufsIndisponiveis,[]);
assert.ok(r.referenciaConvenios&&r.referenciaObras);
const keys=r.itens.map(x=>[x.uf,x.ibge,x.tipo,x.identificador].join(":"));
assert.equal(new Set(keys).size,keys.length);
assert.ok(r.itens.every(i=>i.motivos.length&&i.emendas.length));
const before=montarRadar(path.join(__dirname,".."));
assert.equal(before.ufsVerificadas.length,27);
const key=x=>[x.uf,x.ibge,x.tipo,x.identificador].join(":");
const assinatura=x=>JSON.stringify({motivos:x.motivos.map(m=>m.id).sort(),emendas:[...x.emendas].sort()});
const old=new Map(before.itens.map(i=>[key(i),assinatura(i)]));
const now=new Map(r.itens.map(i=>[key(i),assinatura(i)]));
const digo={publicados:before.itens.length,candidato:r.itens.length,novos:[...now.keys()].filter(k=>!old.has(k)).length,
  ausentes:[...old.keys()].filter(k=>!now.has(k)).length,alterados:[...now.keys()].filter(k=>old.has(k)&&old.get(k)!==now.get(k)).length,
  municipios:new Set(r.itens.map(i=>i.ibge)).size,referenciaConvenios:r.referenciaConvenios,referenciaObras:r.referenciaObras};
const meta=JSON.parse(fs.readFileSync(report,"utf8"));assert.equal(meta.estado,"candidato_integral_coletado");meta.estado="candidato_validado_para_revisao";meta.radar=digo;meta.publicacao=false;
fs.writeFileSync(report,JSON.stringify(meta,null,2)+"\n");
console.log("DIFERENCAS_RADAR="+JSON.stringify(digo));
