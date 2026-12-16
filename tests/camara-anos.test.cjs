"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {preparar, conferir, anoBrasil} = require("../scripts/camara-anos.cjs");
function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"anos-camara-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const csv = () => new Response("id;nome\n1;Exemplo\n");
test("virada pelo horário de Brasília",async t=>{
  assert.equal(anoBrasil(new Date("2027-01-01T02:59Z")),2026);
  assert.equal(anoBrasil(new Date("2027-01-01T03:00Z")),2027);
  await preparar(tmp(t),2026,()=>assert.fail("consulta antecipada"));
});
test("cinco fontes por ano, sem misturar anos",async t=>{
  const dir=tmp(t);
  await preparar(dir,2028,csv);
  assert.equal(fs.readdirSync(dir).filter(n=>n.endsWith(".csv")).length,10);
});
test("sem autoria, somente o conjunto de votos fica disponível",async t=>{
  const dir=tmp(t);
  await preparar(dir,2027,url=>url.includes("proposicoesAutores")?new Response("",{status:404}):csv());
  assert.equal(fs.readdirSync(dir).filter(n=>n.endsWith(".csv")).length,3);
});
test("cabeçalho sem registros não libera o conjunto",async t=>{
  const dir=tmp(t);
  await preparar(dir,2027,()=>new Response("id;nome\n"));
  assert.equal(fs.readdirSync(dir).filter(n=>n.endsWith(".csv")).length,0);
});
test("ausência de ano anterior interrompe publicação",async t=>{
  await assert.rejects(preparar(tmp(t),2028,()=>new Response("",{status:404})),/histórica/);
});
function ficha(dir,id,anos) {
  const itens=anos.map(a=>({votacaoId:String(a),data:a+"-02-01",fonte:{url:"https://example.org/"}}));
  fs.writeFileSync(path.join(dir,id+".json"),JSON.stringify({
    candidaturaId:id,atualizadoEm:"2027-02-02T10:00:00",votacoes:itens,totalVotacoes:itens.length,
    proposicoes:[],totalProposicoes:0
  }));
}
test("adiciona 2027 e conserva os votos de 2026",t=>{
  const a=tmp(t),b=tmp(t);
  ficha(a,"12345678",[2026]); ficha(b,"12345678",[2027,2026]);
  conferir(a,b);
  ficha(b,"12345678",[2027]);
  assert.throws(()=>conferir(a,b),/Registro ausente/);
  ficha(b,"12345678",[2026,2026]);
  assert.throws(()=>conferir(a,b),/duplicado/);
});
test("não permite transferir registros entre pessoas",t=>{
  const a=tmp(t),b=tmp(t);
  ficha(a,"12345678",[2026]); ficha(b,"87654321",[2026]);
  assert.throws(()=>conferir(a,b),/Ficha ausente/);
});
