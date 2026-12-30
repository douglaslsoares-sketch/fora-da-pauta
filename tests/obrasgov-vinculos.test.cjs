const assert=require("node:assert/strict");
const {test}=require("node:test");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const {gunzipSync}=require("node:zlib");
const {criarIndiceObrasgov,obrasDoVinculo,correspondeFiltro,dadosNaoConvergentes,dataISO}=require("../lib/eleicoes/obrasgov-vinculos.ts");
const root=join(__dirname,"..");
const read=(path)=>readFileSync(join(root,path));
const sha=(b)=>createHash("sha256").update(b).digest("hex");
const raw=read("public/dados/politicos/obrasgov-nacional.json");
const base=JSON.parse(raw);
const resumo=JSON.parse(read("data/eleicoes/gerado/resumo-rastreamento-nacional.json"));
const versao={fonteCGU:resumo.fonteCGU.sha256,fonteConvenios:resumo.fonteConvenios.sha256,arquivos:resumo.arquivos};
const index=criarIndiceObrasgov(base,versao);
const copy=()=>structuredClone(base);
test("instantâneo publicado é byte a byte o candidato auditado",()=>{
  assert.equal(raw.length,174678);
  assert.equal(sha(raw),"b62a2cd08321c46d0fb5f5aec04b01b478867a8a6c2b72f282b1e5af4ddc1f04");
  const envelope=JSON.parse(read("obrasgov-validacao/candidato-20261230.json"));
  assert.deepEqual(gunzipSync(Buffer.from(envelope.dados,"base64")),raw);
  assert.equal(envelope.sha256Json,sha(raw));
  assert.equal(base.fonteObrasgov.licenca,"ODbL");
  assert.equal(base.fonteObrasgov.atualizacao,"2026-12-30T00:00:00");
});
test("totais e filtros independentes, apenas natureza obra para situações",()=>{
  assert.equal(index.cobertura.validados,353);
  assert.equal(index.cobertura.municipios,231);
  assert.equal(index.cobertura.convenios,353);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"Concluída")).length,152);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"Em execução")).length,152);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"Paralisada")).length,2);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"Inacabada")).length,17);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"Cadastrada")).length,26);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"prazo")).length,36);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"dados")).length,65);
  assert.equal(base.projetos.filter(p=>correspondeFiltro(p,"todas")).length,353);
  assert.equal(dadosNaoConvergentes({natureza:"Obra",situacao:"Concluída",medicao:null}),false);
  assert.equal(dadosNaoConvergentes({natureza:"Obra",situacao:"Concluída",medicao:{percentual:0}}),true);
  assert.equal(dadosNaoConvergentes({natureza:"Projeto",situacao:"Concluída",medicao:{percentual:0}}),false);
});
test("exclui dados, datas e versões inconsistentes",()=>{
  assert.equal(dataISO("2026-02-31"),false);assert.equal(dataISO("2024-02-29"),true);
  assert.throws(()=>criarIndiceObrasgov(base,{...versao,fonteCGU:"0".repeat(64)}));
  assert.throws(()=>criarIndiceObrasgov(base,{...versao,fonteConvenios:"0".repeat(64)}));
  for(const mut of [
    d=>d.projetos[0].medicao.percentual=101,
    d=>d.projetos[0].medicao.atualizacao="2027-01-01",
    d=>d.projetos[0].fimPrevisto="2026-02-31",
    d=>d.projetos[0].vinculos[0].municipios.push("123"),
    d=>d.projetos[0].vinculos[0].origem="invalida",
    d=>d.projetos[0].prazoPrevistoUltrapassado=true,
    d=>d.projetos[1].cipi=d.projetos[0].cipi,
    d=>d.estatisticas.municipios++,
    d=>d.estatisticas.situacoesObras["Concluída"]++
  ]){const d=copy();mut(d);assert.throws(()=>criarIndiceObrasgov(d,versao));}
});
test("todos os vínculos com município e convênio verificados nos pacotes oficiais, sem resgatar conflitos",()=>{
  const expected=new Set(index.porVinculo.keys()),found=new Set(),projects=new Set(),cities=new Set();
  const samples=[];
  for(const [uf,meta] of Object.entries(resumo.arquivos)){
    const encoded=read("public/dados/politicos/rastreamento-nacional/"+uf+".b64").toString("utf8");
    assert.equal(encoded.length,meta.bytes);
    const raw=gunzipSync(Buffer.from(encoded,"base64"));assert.equal(sha(raw),meta.sha256);
    const data=JSON.parse(raw);
    assert.equal(data.uf,uf);assert.equal(data.fonteCGU,versao.fonteCGU);
    for(const [ibge,city] of Object.entries(data.municipios)){
      const ids=new Set(city.registros.map(r=>r.codigo));
      for(const link of city.convenios){
        const context={ibge,codigo:link.codigo,numero:link.numero,fonteCGU:data.fonteCGU,fonteConvenios:versao.fonteConvenios,shaPacote:meta.sha256,conflito:link.conflito};
        const records=obrasDoVinculo(index,context,uf);
        if(!records.length)continue;
        assert.ok(data.instrumentos[link.numero]);assert.ok(ids.has(link.codigo));
        assert.ok(!link.conflito);
        for(const {projeto,vinculo} of records){
          assert.equal(vinculo.convenio,link.numero);assert.ok(vinculo.municipios.includes(ibge));
          found.add(ibge+":"+link.numero);projects.add(projeto.cipi);cities.add(ibge);
        }
        if(ibge==="4113700"||records.some(r=>r.projeto.situacao==="Paralisada"))samples.push({uf,ibge,emenda:link.codigo,convenio:link.numero,projetos:records.map(r=>({id:r.projeto.cipi,situacao:r.projeto.situacao}))});
        for(const bad of [{...context,ibge:"0000000"},{...context,numero:"00000"},{...context,codigo:"123"},{...context,conflito:true},{...context,shaPacote:"f".repeat(64)},{...context,fonteCGU:"f".repeat(64)},{...context,fonteConvenios:"f".repeat(64)}])assert.deepEqual(obrasDoVinculo(index,bad,uf),[]);
        assert.deepEqual(obrasDoVinculo(index,context,"XX"),[]);
      }
    }
  }
  assert.deepEqual(found,expected);assert.equal(projects.size,353);assert.equal(cities.size,231);
  assert.ok(samples.some(x=>x.ibge==="4113700"));assert.ok(samples.filter(x=>x.projetos.some(p=>p.situacao==="Paralisada")).length>=2);
  console.log("AMOSTRAS_INTERFACE="+JSON.stringify(samples));
});
