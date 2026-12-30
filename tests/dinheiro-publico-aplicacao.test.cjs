const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { vinculoAplicacaoValido, contextoAplicacaoArquivado } = require("../lib/eleicoes/vinculo-evidencia-aplicacao.ts");
const data = name => JSON.parse(readFileSync(join(__dirname,"../data/eleicoes/gerado",name),"utf8"));
const piloto = data("emendas-londrina.json");
const resultados = data("resultados-convenios-londrina.json");
const execucao = data("execucao-convenios-londrina.json");
const nacional = data("resumo-rastreamento-nacional.json");
const fonteConv = execucao.fontes.find(f=>f.nome==="convenios" && f.ok)?.fonte?.sha256;
const base = {ibge:piloto.ibge,fontesCGU:[piloto.fonte.sha256,resultados.fonteCGU,execucao.fonteCGU],fontesConvenios:[resultados.fonteVinculo.sha256,fonteConv],vinculos:piloto.convenios};
const ponte=data("ponte-aplicacao-londrina.json");
const atual = v => ({ibge:piloto.ibge,codigo:v.codigo,numero:v.numero,fonteCGU:nacional.fonteCGU.sha256,fonteConvenios:nacional.fonteConvenios.sha256,shaPacote:nacional.arquivos.PR.sha256});
const contexto=v=>contextoAplicacaoArquivado(atual(v),ponte);

test("mede cobertura do piloto sem duplicar códigos de emenda", () => {
  const links=piloto.convenios.filter(v=>vinculoAplicacaoValido(contexto(v),base));
  assert.equal(links.length,14);
  assert.ok(links.every(v=>resultados.instrumentos.some(r=>r.numero===v.numero)&&execucao.instrumentos.some(r=>r.numero===v.numero)));
  const evidencias=links.filter(v=>resultados.instrumentos.some(r=>r.numero===v.numero&&(r.medicao||r.evidencia)));
  assert.equal(new Set(evidencias.map(v=>v.numero)).size,4);
  assert.equal(new Set(evidencias.map(v=>v.codigo)).size,3);
  assert.equal(resultados.instrumentos.filter(r=>r.evidencia?.classificacao==="Entrega documentada").length,1);
});

test("rejeita cidade, código, número, versão ou classificação conflitante", () => {
  const c=contexto(piloto.convenios.find(v=>v.numero==="827360"));
  assert.ok(vinculoAplicacaoValido(c,base));
  assert.equal(vinculoAplicacaoValido({...c,ibge:"4106902"},base),false);
  assert.equal(vinculoAplicacaoValido({...c,codigo:"201637150099"},base),false);
  assert.equal(vinculoAplicacaoValido({...c,numero:"999999"},base),false);
  assert.equal(vinculoAplicacaoValido({...c,fonteCGU:"a".repeat(64)},base),false);
  assert.equal(vinculoAplicacaoValido({...c,fonteConvenios:"b".repeat(64)},base),false);
  assert.equal(vinculoAplicacaoValido({...c,conflito:true},base),false);
  assert.equal(vinculoAplicacaoValido(c,{...base,fontesCGU:[]}),false);
});

test("integra apenas evidências validadas e preserva limites documentais", () => {
  const consulta=readFileSync(join(__dirname,"../app/politicos/dinheiro-publico/brasil/ConsultaTerritorio.tsx"),"utf8");
  const componente=readFileSync(join(__dirname,"../app/politicos/dinheiro-publico/AplicacaoConvenioLondrina.tsx"),"utf8");
  const exec=readFileSync(join(__dirname,"../app/politicos/dinheiro-publico/ExecucaoConvenio.tsx"),"utf8");
  assert.ok(consulta.includes("aplicacaoPilotoValida(c)||!!medicaoNacional(c,uf)"));
  assert.ok(consulta.includes("Emendas com medição ou documento de resultado"));
  assert.ok(consulta.includes("A falta de documento integrado não significa ausência de entrega"));
  assert.ok(consulta.includes("não verificadas automaticamente"));
  assert.ok(componente.includes("if(!aplicacaoPilotoValida(contexto)) return null"));
  assert.ok(componente.includes("<ResultadosConvenio numero={contexto.numero} ocultarMedicao={!!medicaoAtual}/>"));
  assert.ok(componente.includes("<DocumentosExecucaoConvenio numero={contexto.numero}/>"));
  assert.ok(exec.includes("<DocumentosExecucaoConvenio numero={numero}/>"));
  assert.ok(exec.includes("Metas planejadas. Não comprovam realização ou conclusão."));
});

test("versão nova só herda documentos de Londrina com o pacote integral idêntico",()=>{
  const c=atual(piloto.convenios.find(v=>v.numero==="827360"));
  assert.ok(vinculoAplicacaoValido(contextoAplicacaoArquivado(c,ponte),base));
  for(const changed of [{shaPacote:"a".repeat(64)},{fonteConvenios:"b".repeat(64)},{fonteCGU:"c".repeat(64)},{ibge:"4106902"},{conflito:true}])assert.equal(vinculoAplicacaoValido(contextoAplicacaoArquivado({...c,...changed},ponte),base),false);
  assert.equal(vinculoAplicacaoValido(contextoAplicacaoArquivado(c,{...ponte,pacoteArquivado:"d".repeat(64)}),base),false);
});
