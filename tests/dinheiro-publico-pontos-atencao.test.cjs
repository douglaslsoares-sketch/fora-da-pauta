const assert=require("node:assert/strict");
const {test}=require("node:test");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const {gunzipSync}=require("node:zlib");
const {dataReferenciaCadastro,pontoAtencaoConvenio}=require("../lib/eleicoes/pontos-atencao-convenios.ts");
const v={codigo:"202600000001",numero:"123456"};
const referencia="2026-12-29";
const ponto=(situacao,fim="",vinculo=v,ref=referencia)=>pontoAtencaoConvenio(vinculo,{situacao,fim,saldo:100,percentual:0},ref)?.categoria??null;
test("data de referência do arquivo (não relógio do usuário); validade estrita e vigência administrativa",()=>{
  assert.equal(dataReferenciaCadastro("Tue, 29 Dec 2026 11:13:50 GMT"),referencia);
  assert.equal(dataReferenciaCadastro("Tue, 29 Dec 2026 01:00:00 GMT"),"2026-12-28");
  assert.equal(dataReferenciaCadastro("invalid"),null);
  assert.equal(ponto("Em execução","28/12/2026"),"vigencia");
  for(const fim of ["29/12/2026","30/12/2026","31/02/2026","29/02/2026","1/1/2026","", "31/13/2026"])assert.equal(ponto("Em execução",fim),null);
  assert.equal(ponto("Em execução","29/02/2024"),"vigencia");
  assert.equal(ponto("Em execução","01/01/2026",v,"2026-02-31"),null);
  assert.equal(ponto("Em execução","01/01/2026",v,null),null);
});
test("apenas situações oficiais exatas; vínculos válidos; sem inferência por saldo ou medição",()=>{
  const status={"Prestação de Contas Rejeitada":"rejeitada","Prestação de Contas Aprovada com Ressalvas":"ressalvas","Prestação de Contas em Complementação":"complementacao","Convênio Rescindido":"rescindido","Convênio Anulado":"anulado"};
  for(const [situacao,categoria] of Object.entries(status))assert.equal(ponto(situacao),categoria);
  for(const situacao of ["Prestação de Contas Concluída","Prestação de Contas Aprovada","Prestação de Contas em Análise","Aguardando Prestação de Contas","","Em execução","obra paralisada","constructor","__proto__"])assert.equal(ponto(situacao),null);
  assert.equal(ponto("Prestação de Contas Aprovada","01/01/2025"),null);
  for(const vinculo of [{...v,conflito:true},{...v,codigo:"123"},{...v,numero:"invalido"}])assert.equal(ponto("Convênio Anulado","",vinculo),null);
  assert.equal(pontoAtencaoConvenio(v,undefined,referencia),null);
});
test("confere integridade e classificação de todos os vínculos nas 27 UFs",()=>{
  const resumo=JSON.parse(readFileSync(join(__dirname,"../data/eleicoes/gerado/resumo-rastreamento-nacional.json"),"utf8"));
  const ref=dataReferenciaCadastro(resumo.fonteConvenios.lastModified);
  const instrumentos=new Map(), cidades=new Set(), links=new Set();
  assert.ok(ref);
  assert.equal(Object.keys(resumo.arquivos).length,27);
  for(const [uf,meta] of Object.entries(resumo.arquivos)){
    const encoded=readFileSync(join(__dirname,"../public/dados/politicos/rastreamento-nacional",uf+".b64"),"utf8");
    assert.equal(encoded.length,meta.bytes);
    const raw=gunzipSync(Buffer.from(encoded,"base64"));
    assert.equal(createHash("sha256").update(raw).digest("hex"),meta.sha256);
    const p=JSON.parse(raw);
    assert.equal(p.uf,uf);assert.equal(p.fonteCGU,resumo.fonteCGU.sha256);
    for(const [ibge,city] of Object.entries(p.municipios)){
      for(const v of city.convenios){
        const pto=pontoAtencaoConvenio(v,p.instrumentos[v.numero],ref);
        if(!pto)continue;
        assert.ok(city.registros.some(r=>r.codigo===v.codigo));assert.notEqual(ibge,"4113700");
        if(instrumentos.has(v.numero))assert.equal(instrumentos.get(v.numero),pto.categoria);
        instrumentos.set(v.numero,pto.categoria);
        cidades.add(ibge);links.add([v.numero,ibge,v.codigo].join(":"));
      }
    }
  }
  assert.ok(links.size>=instrumentos.size&&cidades.size>0&&instrumentos.size>0);
  const contagem={};for(const categ of instrumentos.values())contagem[categ]=(contagem[categ]??0)+1;
  assert.equal(Object.values(contagem).reduce((a,b)=>a+b,0),instrumentos.size);
  if(ref===referencia)assert.deepEqual(contagem,{rejeitada:36,ressalvas:81,complementacao:70,rescindido:3,anulado:1,vigencia:2});
});
