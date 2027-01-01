const {test}=require("node:test");
const assert=require("node:assert/strict");
const dados=require("../data/politicos/municipais-piloto.json");
const c=dados.municipios.find(c=>c.ibge==="4113700");
test("Londrina separa eleição 2024, exercício de 31/12/2026 e gabinete de 16/12/2026",()=>{
  assert.ok(c);assert.equal(c.pessoas.length,21);
  assert.equal(new Set(c.pessoas.map(p=>p.id)).size,21);
  const legislativo=c.pessoas.filter(p=>p.cargo==="vereador");
  assert.equal(legislativo.length,19);
  assert.equal(new Set(legislativo.map(p=>p.idCamara)).size,19);
  assert.equal(c.pessoas.filter(p=>p.situacao==="gabinete-2026-12-16").length,2);
  for(const p of c.pessoas){
    assert.ok(p.nome.trim()&&p.nomeCompleto&&p.fontes.length>=2);
    assert.match(p.perfilOficial,/^https:\/\//);
    for(const f of p.fontes){assert.ok(c.fontes[f]);assert.match(c.fontes[f].url,/^https:\/\//);}
    assert.equal(p.posseInicial,"2025-01-01");
    if(p.cargo==="vereador"){
      assert.ok(p.partidoEleicao&&p.partidoAtual);
      assert.equal(p.situacao,"em-exercicio");assert.equal(p.referenciaSituacao,"2026-12-31");
      assert.ok(p.fontes.includes("camaraAtual"));
      assert.equal(p.atividade.ano,2026);
      assert.equal(p.atividade.consultadoEm,"2027-01-01");
      assert.ok(p.atividade.fonte.endsWith("/"+p.idCamara+"/0/2026#vereador"));
      for(const i of p.atividade.indicadores){
        if(i.quantidade===null){assert.equal(i.url,null);continue;}
        assert.ok(Number.isInteger(i.quantidade)&&i.quantidade>=0);assert.ok(i.url.endsWith("/2026/1/"+p.idCamara));
      }
      const tipos=p.atividade.indicadores.slice(0,4).map(i=>i.id);
      assert.deepEqual(tipos,["pl","info","indic","em"]);
      assert.ok(p.atividade.documentos.some(f=>f.url.includes("votacao_print_pdf.php?vereador="+p.idCamara+"&ano=2026")));
      assert.ok(p.atividade.documentos.some(f=>f.url.includes("pautas_presenca_print_pdf.php?vereador="+p.idCamara+"&ano=2026")));
    }else assert.equal(p.atividade,null);
  }
  assert.deepEqual(legislativo.filter(p=>p.partidoAtual!==p.partidoEleicao).map(p=>p.id).sort(),["londrina-anne-ada","londrina-deivid-wisley","londrina-giovani-mattos","londrina-jessicao"]);
});
test("registros documentados, categoria ausente e limite de pessoal sem inferência de gasto",()=>{
  const anne=c.pessoas.find(p=>p.id==="londrina-anne-ada");
  assert.deepEqual(anne.atividade.indicadores.slice(0,4).map(i=>i.quantidade),[20,48,173,1]);
  const marinho=c.pessoas.find(p=>p.id==="londrina-marinho");
  assert.equal(marinho.atividade.indicadores.find(i=>i.id==="em").quantidade,null);
  assert.equal(c.financeiro.limiteVencimentosGabinete,39022.10);
  assert.equal(c.financeiro.maxCargosComissao,5);
  assert.equal(c.financeiro.vigenciaFim,"2027-01-31");
  assert.ok(c.financeiro.fontes.every(f=>c.fontes[f]));
});
