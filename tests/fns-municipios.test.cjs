const assert=require("node:assert/strict"),{test}=require("node:test"),fs=require("node:fs"),path=require("node:path"),{createHash}=require("node:crypto");
const {validarPacoteFNS,buscarMunicipiosFNS}=require("../lib/politicos/fns-municipios.ts");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p));
const manifest=JSON.parse(read("data/politicos/fns-municipios.json"));
test("valida 26 UFs, totais e vinculação dos municípios",()=>{
  let londrina;
  const totals={};for(const [uf,meta] of Object.entries(manifest.arquivos)){
    const raw=read("public/dados/politicos/saude-fns/"+uf+".json");
    assert.equal(raw.length,meta.bytes);assert.equal(createHash("sha256").update(raw).digest("hex"),meta.sha256);
    const p=validarPacoteFNS(JSON.parse(raw),uf,manifest);
    for(const c of p.municipios){if(c.ibge==="4113700")londrina=c;
      for(const [y,v] of Object.entries(c.periodos)){const t=totals[y]??={liquido:0,bruto:0,linhas:0,municipios:0};t.liquido+=v.liquido;t.bruto+=v.bruto;t.linhas+=v.linhas;t.municipios++;}
    }
  }
  for(const [y,t] of Object.entries(totals)){assert.equal(t.liquido,manifest.fontes[y].liquido);assert.equal(t.bruto,manifest.fontes[y].bruto);assert.equal(t.linhas,manifest.fontes[y].linhasMunicipais);assert.equal(t.municipios,manifest.fontes[y].municipios);}
  assert.ok(londrina?.periodos["2025"]?.liquido>0&&londrina?.periodos["2026"]?.liquido>0);
  assert.equal(manifest.fontes["2026"].ate,"2026-07-31");
});
test("rejeita versões, registros repetidos e totais alterados; busca por nome ou IBGE",()=>{
  const p=JSON.parse(read("public/dados/politicos/saude-fns/PR.json"));
  assert.throws(()=>validarPacoteFNS(p,"SP",manifest));
  const base=structuredClone(p);base.municipios[0].periodos[Object.keys(base.municipios[0].periodos)[0]].liquido++;
  assert.throws(()=>validarPacoteFNS(base,"PR",manifest));
  const rep=structuredClone(p);rep.municipios[1]=rep.municipios[0];assert.throws(()=>validarPacoteFNS(rep,"PR",manifest));
  assert.ok(buscarMunicipiosFNS(p.municipios,"Londrina").some(c=>c.ibge==="4113700"));
  assert.ok(buscarMunicipiosFNS(p.municipios,"4113700").some(c=>c.nome==="Londrina"));
});
