const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {auditar,institucional}=require("../scripts/auditar-fiscalizacao.cjs");
test("domínio institucional, sem aceitar sufixo enganoso",()=>{
  assert.equal(institucional("https://dadosabertos.camara.leg.br/api/v2/votacoes/123"),true);
  assert.equal(institucional("https://legis.senado.leg.br/dadosabertos/votacao"),true);
  assert.equal(institucional("https://dadosabertos.camara.leg.br.exemplo.net/"),false);
  assert.equal(institucional("https://ple.cl.df.gov.br/pleservico/api/public/proposicao/123"),true);
  assert.equal(institucional("http://dadosabertos.camara.leg.br/"),false);
});
test("conta arquivo vazio como lacuna, distingue voto e proposição e não conta duplicatas",()=>{
  const d=fs.mkdtempSync(path.join(os.tmpdir(),"auditoria-"));
  try{
    const w=(p,v)=>fs.writeFileSync(path.join(d,p),JSON.stringify(v));
    w("eleitos-2026.json",[{id:"111",cargo:"senador"},{id:"222",cargo:"senador"},{id:"333",cargo:"senador"}]);
    fs.mkdirSync(path.join(d,"atuacao-candidatos"));
    const voto={votacaoId:"123",data:"2026-02-01",voto:"Sim",descricao:"Texto",fonte:{url:"https://dadosabertos.camara.leg.br/api/v2/votacoes/123"}};
    w("atuacao-candidatos/111.json",{candidaturaId:"111",atualizadoEm:"2026-02-02",totalVotacoes:2,totalProposicoes:0,votacoes:[voto,voto],proposicoes:[]});
    w("atuacao-candidatos/222.json",{candidaturaId:"222",atualizadoEm:"2026-02-02",totalVotacoes:0,totalProposicoes:0,votacoes:[],proposicoes:[]});
    const x=auditar(d,"2026-12-28");
    assert.equal(x.resumo.porCargo.senador.comArquivo,2);
    assert.equal(x.resumo.comAtuacao,1);
    assert.equal(x.resumo.totalVotos,1);
    assert.equal(x.resumo.duplicatas,1);
    assert.equal(x.resumo.conflitos,0);
  }finally{fs.rmSync(d,{recursive:true,force:true});}
});
