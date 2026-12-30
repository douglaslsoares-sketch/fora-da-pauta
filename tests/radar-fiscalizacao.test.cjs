const assert=require("node:assert/strict");
const {test}=require("node:test");
const {registerHooks}=require("node:module");
const {join}=require("node:path");
const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
// O bundler resolve imports .ts sem extensão; reproduzir a resolução no runner Node.
registerHooks({resolve(specifier,context,next){
  try{return next(specifier,context);}catch(error){
    if(error.code==="ERR_MODULE_NOT_FOUND"&&specifier.startsWith("./"))return next(specifier+".ts",context);
    throw error;
  }
}});
const {montarRadar,extrairRadarUF}=require("../lib/eleicoes/radar-fiscalizacao.ts");
test("radar agrega vínculos, não multiplica registros e não presume suspeita por ausência, saldo ou datas inválidas",()=>{
  const a="202600000001",b="202600000002",c="202600000003",ibge="4106902";
  const pack={uf:"PR",fonteCGU:"x",municipios:{[ibge]:{registros:[{codigo:a},{codigo:b},{codigo:c}],convenios:[
    {codigo:a,numero:"123456"},{codigo:b,numero:"123456"},{codigo:a,numero:"123456"},
    {codigo:c,numero:"123457"},{codigo:c,numero:"123458",conflito:true},{codigo:"202600000099",numero:"123456"},
    {codigo:c,numero:"123459"},{codigo:c,numero:"123460"}
  ]}},instrumentos:{"123456":{situacao:"Prestação de Contas Rejeitada",fim:""},"123457":{situacao:"Em execução",fim:"31/02/2026",saldo:999},"123458":{situacao:"Convênio Anulado",fim:""},"123460":{situacao:"Prestação de Contas Aprovada",fim:"01/01/2025"}}};
  const itens=extrairRadarUF(pack,new Map([[ibge,"Curitiba"]]),"2026-12-29","x","y",null);
  assert.equal(itens.length,1);assert.equal(itens[0].identificador,"123456");assert.deepEqual(itens[0].emendas,[a,b]);assert.deepEqual(itens[0].motivos.map(m=>m.id),["rejeitada"]);
  assert.throws(()=>extrairRadarUF(pack,new Map(),"2026-12-29","x","y",null));
});
test("arquivos inexistentes ou incompatíveis não viram zero registros na cobertura",()=>{
  const root=mkdtempSync(join(tmpdir(),"radar-"));
  try{
    mkdirSync(join(root,"data/eleicoes/gerado"),{recursive:true});
    writeFileSync(join(root,"data/eleicoes/gerado/resumo-rastreamento-nacional.json"),JSON.stringify({fonteCGU:{sha256:"x"},fonteConvenios:{sha256:"y",lastModified:"Tue, 29 Dec 2026 11:13:50 GMT"},arquivos:{}}));
    writeFileSync(join(root,"data/eleicoes/gerado/resumo-emendas-territorio.json"),JSON.stringify({fonteCGU:{sha256:"x"},estados:[{uf:"PR",municipios:399}]}));
    const r=montarRadar(root);assert.deepEqual(r.ufsIndisponiveis,["PR"]);assert.deepEqual(r.ufsVerificadas,[]);assert.equal(r.referenciaObras,null);assert.equal(r.itens.length,0);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test("valida a cobertura real, deduplicação e motivos nos 27 arquivos publicados",()=>{
  const r=montarRadar(join(__dirname,".."));
  assert.equal(r.ufsVerificadas.length,27);assert.deepEqual(r.ufsIndisponiveis,[]);
  const keys=r.itens.map(i=>[i.uf,i.ibge,i.tipo,i.identificador].join(":"));assert.equal(new Set(keys).size,r.itens.length);
  assert.ok(r.itens.every(i=>i.emendas.length&&i.motivos.length&&new Set(i.emendas).size===i.emendas.length));
  assert.ok(r.referenciaObras);assert.ok(r.itens.some(i=>i.tipo==="obra"&&i.motivos.some(m=>m.id==="paralisada")));
  const convenios=new Set(r.itens.filter(i=>i.tipo==="convenio").map(i=>i.identificador));
  if(r.referenciaConvenios==="2026-12-29")assert.equal(convenios.size,193);
  const motivos={};for(const i of r.itens)for(const m of i.motivos)motivos[m.id]=(motivos[m.id]??0)+1;
  console.log("RADAR_RESUMO="+JSON.stringify({itens:r.itens.length,municipios:new Set(r.itens.map(i=>i.ibge)).size,convenios:convenios.size,obras:new Set(r.itens.filter(i=>i.tipo==="obra").map(i=>i.identificador)).size,ufs:r.ufsVerificadas.length,motivos}));
});
