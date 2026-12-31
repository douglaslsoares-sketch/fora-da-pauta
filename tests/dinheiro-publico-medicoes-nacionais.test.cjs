const assert=require("node:assert/strict");
const {test}=require("node:test");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const {gunzipSync}=require("node:zlib");
const {medicaoNacionalValida}=require("../lib/eleicoes/vinculo-evidencia-aplicacao.ts");
const data=name=>JSON.parse(readFileSync(join(__dirname,"../data/eleicoes/gerado",name),"utf8"));
const base=data("medicoes-nacionais.json"), resumo=data("resumo-rastreamento-nacional.json");
const sha=raw=>createHash("sha256").update(raw).digest("hex");
const links=new Set(), cidades=new Set(), instrumentos=new Set();
let exemplo;
test("valida os 27 pacotes e todos os vínculos nacionais, sem supor entrega",()=>{
  assert.equal(base.fonteCGU,resumo.fonteCGU.sha256);
  assert.equal(base.fonteConvenios.sha256,resumo.fonteConvenios.sha256);
  assert.equal(Object.keys(resumo.arquivos).length,27);
  for(const [uf,meta] of Object.entries(resumo.arquivos)){
    const encoded=readFileSync(join(__dirname,"../public/dados/politicos/rastreamento-nacional",uf+".b64"),"utf8");
    assert.equal(encoded.length,meta.bytes);
    const raw=gunzipSync(Buffer.from(encoded,"base64"));
    assert.equal(sha(raw),meta.sha256);
    assert.equal(base.pacotes[uf],meta.sha256);
    const p=JSON.parse(raw);assert.equal(p.fonteCGU,base.fonteCGU);
    for(const [ibge,city] of Object.entries(p.municipios)){
      for(const v of city.convenios){
        const c={ibge,codigo:v.codigo,numero:v.numero,fonteCGU:p.fonteCGU,fonteConvenios:resumo.fonteConvenios.sha256,shaPacote:meta.sha256,conflito:v.conflito};
        const m=medicaoNacionalValida(c,base,uf);
        if(!m)continue;
        assert.ok(p.instrumentos[v.numero]); assert.equal(v.conflito,undefined);
        assert.ok(city.registros.some(r=>r.codigo===v.codigo));
        links.add([v.numero,ibge,v.codigo].join(":")); cidades.add(ibge); instrumentos.add(v.numero);
        if(!exemplo && ibge!=="4113700") exemplo={c,uf,m};
      }
    }
  }
  assert.equal(links.size,Object.values(base.instrumentos).reduce((s,x)=>s+x.vinculos.length,0));assert.equal(cidades.size,base.cobertura.municipiosComMedicao);assert.equal(instrumentos.size,base.cobertura.instrumentosComMedicao);
  for(const [numero,v] of Object.entries(base.instrumentos))for(const [ibge,codigo] of v.vinculos)assert.ok(links.has([numero,ibge,codigo].join(":")));
  const m=Object.values(base.instrumentos).map(x=>x.medicao.percentual);
  assert.equal(m.filter(x=>x>=0&&x<=100).length,base.cobertura.instrumentosComMedicao);
});
test("rejeita versão, código, município, pacote, conflitos e percentuais inválidos",()=>{
  assert.ok(exemplo);
  const {c,uf,m}=exemplo;
  assert.deepEqual(medicaoNacionalValida(c,base,uf),m);
  for (const patch of [{codigo:"000000000000"},{ibge:"0000000"},{numero:"999999999999"},{fonteConvenios:"a".repeat(64)},{fonteCGU:"b".repeat(64)},{shaPacote:"c".repeat(64)},{conflito:true}])assert.equal(medicaoNacionalValida({...c,...patch},base,uf),null);
  assert.equal(medicaoNacionalValida(c,base,uf==="PR"?"SP":"PR"),null);
  assert.equal(medicaoNacionalValida(c,{...base,instrumentos:{...base.instrumentos,[c.numero]:{...base.instrumentos[c.numero],medicao:{total:100,realizado:99,percentual:100}}}},uf),null);
});
test("Londrina: uma medição nacional coincide com o piloto e a ligação documental permanece arquivada",()=>{
  const old=data("resultados-convenios-londrina.json");
  const ponte=data("ponte-aplicacao-londrina.json");
  assert.equal(ponte.pacoteArquivado,ponte.pacoteAtual);
  assert.equal(ponte.pacoteAtual,resumo.arquivos.PR.sha256);
  assert.equal(ponte.conveniosAtuais,resumo.fonteConvenios.sha256);
  assert.equal(ponte.conveniosArquivados,old.fonteVinculo.sha256);
  for(const r of old.instrumentos.filter(x=>x.medicao))assert.deepEqual(base.instrumentos[r.numero].medicao,r.medicao);
});

