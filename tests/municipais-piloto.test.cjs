const {test}=require("node:test");
const assert=require("node:assert/strict");
const dados=require("../data/politicos/municipais-piloto.json");
test("piloto municipal preserva proveniência, datas e separação entre posse e exercício",()=>{
  const cidade=dados.municipios.find(c=>c.ibge==="4113700");
  assert.ok(cidade);
  assert.equal(cidade.pessoas.length,21);
  assert.equal(new Set(cidade.pessoas.map(p=>p.id)).size,21);
  assert.equal(cidade.pessoas.filter(p=>p.cargo==="vereador"&&p.situacao==="posse-inicial").length,19);
  assert.equal(cidade.pessoas.filter(p=>p.situacao==="gabinete-2026-12-16").length,2);
  for(const p of cidade.pessoas){
    assert.ok(p.nome.trim()&&p.fontes.length>=2);
    for(const f of p.fontes){assert.ok(cidade.fontes[f]);assert.match(cidade.fontes[f].url,/^https:\/\//);}
    if(p.cargo==="vereador"){assert.ok(p.partidoEleicao);assert.equal(p.situacao,"posse-inicial");}
  }
});
