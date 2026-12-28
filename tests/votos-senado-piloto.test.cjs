"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {validarPasta}=require("../scripts/validar-atuacao-candidatos.cjs");
const {auditar}=require("../scripts/auditar-fiscalizacao.cjs");
const raiz=path.join(__dirname,"..","data","eleicoes","gerado");
const load=p=>JSON.parse(fs.readFileSync(p,"utf8").replace(/^\uFEFF/,""));
test("piloto tem 18 vínculos únicos e 738 votos nominais explícitos com fonte do Senado",()=>{
  const dir=path.join(raiz,"atuacao-senado-candidatos");
  const resumo=load(path.join(raiz,"resumo-fiscalizacao.json"));
  const winners=new Set(load(path.join(raiz,"eleitos-2026.json")).map(e=>e.id));
  const r=validarPasta(dir);
  assert.equal(r.arquivos,18);assert.equal(r.registros,738);assert.deepEqual(r.erros,[]);
  const codigos=new Set();
  for(const n of fs.readdirSync(dir).filter(n=>/^\d+\.json$/.test(n))){
    const p=load(path.join(dir,n)),v=p.vinculoSenado;
    assert.equal(v.candidaturaId,p.candidaturaId);
    assert.ok(winners.has(p.candidaturaId));assert.ok(!codigos.has(v.codigoParlamentar));codigos.add(v.codigoParlamentar);
    assert.equal(p.totalProposicoes,0);
    for(const voto of p.votacoes){
      assert.match(voto.votacaoId,/^senado:\d+$/);
      assert.ok(["Sim","Não","Abstenção"].includes(voto.voto));
      const u=new URL(voto.fonte.url);
      assert.equal(u.hostname,"legis.senado.leg.br");
      assert.equal(u.pathname,"/dadosabertos/votacao");
      assert.equal(u.searchParams.get("codigoParlamentar"),v.codigoParlamentar);
      assert.match(u.searchParams.get("codigoSessao"),/^\d+$/);
    }
  }
  assert.equal(resumo.pilotoSenado.votosExplicitos,738);
});
test("retrato de cobertura coincide com inventário integral na revisão auditada", {skip: !process.env.VALIDAR_BASE_INTEGRAL},()=>{
  const r=load(path.join(raiz,"resumo-fiscalizacao.json"));
  const atual=auditar(raiz,r.dataAuditoria).resumo;
  for(const k of ["sha256Eleitos","eleitos","comAtuacao","comVotos","comProposicoes","comAtividade2026","comProblemas","totalVotos","totalProposicoes","porCargo","porCasa","hosts","problemas","duplicatas","conflitos","arquivosOutrosCandidatos"]){
    assert.deepEqual(atual[k],r[k],k);
  }
});
