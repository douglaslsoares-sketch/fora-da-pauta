"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { validarArquivo } = require("./validar-atuacao-candidatos.cjs");

const grupos = [["votacoesVotos","votacoes","votacoesObjetos"],["proposicoes","proposicoesAutores"]];
function anoBrasil(agora = new Date()) {
  return Number(new Intl.DateTimeFormat("pt-BR", {timeZone:"America/Sao_Paulo", year:"numeric"}).format(agora));
}
async function baixar(destino, ano, recurso, requisitar) {
  const nome = recurso + "-" + ano + ".csv";
  const url = "https://dadosabertos.camara.leg.br/arquivos/" + recurso + "/csv/" + nome;
  const arquivo = path.join(destino, nome);
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try {
      const r = await requisitar(url, {signal: AbortSignal.timeout(180000)});
      if (r.status === 404) return false;
      if (!r.ok || !r.body) throw new Error(nome + ": HTTP " + r.status);
      await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(arquivo));
      const fd = fs.openSync(arquivo, "r");
      const buf = Buffer.alloc(65536);
      let texto;
      try { texto = buf.toString("utf8",0,fs.readSync(fd,buf,0,buf.length,0)); }
      finally { fs.closeSync(fd); }
      if (!texto.trim()) return false;
      const [cabecalho, ...linhas] = texto.split(/\r?\n/);
      if (!cabecalho.includes(";") || cabecalho.includes("<")) throw new Error("CSV inválido: " + nome);
      return linhas.some(linha => linha.trim());
    } catch (e) {
      if (tentativa === 3) throw e;
      await new Promise(resolve => setTimeout(resolve, tentativa * 1000));
    }
  }
}
async function preparar(destino, ano = anoBrasil(), requisitar = fetch) {
  fs.mkdirSync(destino, {recursive:true});
  // Os cinco CSV de 2026 continuam sob responsabilidade do coletor original.
  for (let a = 2027; a <= ano; a++) {
    for (const grupo of grupos) {
      const pasta = path.join(destino, a + "-" + grupo[0]);
      fs.mkdirSync(pasta);
      let pronto = true;
      for (const recurso of grupo) {
        if (!await baixar(pasta,a,recurso,requisitar)) { pronto = false; break; }
      }
      if (!pronto) {
        if (a < ano) throw new Error("Fonte histórica incompleta: " + a + " " + grupo[0]);
        console.warn("Aguardando dados anuais da Câmara:",a,grupo.join(", "));
        continue;
      }
      for (const nome of fs.readdirSync(pasta)) fs.renameSync(path.join(pasta,nome),path.join(destino,nome));
    }
  }
}
function conferir(anterior, nova) {
  const arquivos = dir => fs.readdirSync(dir).filter(n => /^\d+\.json$/.test(n));
  const ler = (dir,n) => JSON.parse(fs.readFileSync(path.join(dir,n),"utf8").replace(/^\uFEFF/,""));
  const nomes = arquivos(nova);
  if (!nomes.length) throw new Error("Nenhuma ficha nova");
  const pendentes = new Set(fs.existsSync(anterior) ? arquivos(anterior) : []);
  for (const n of nomes) {
    const ficha = ler(nova,n);
    const erros = validarArquivo(ficha,n);
    if (erros.length) throw new Error(n + ": " + erros[0]);
    const antiga = pendentes.has(n) ? ler(anterior,n) : null;
    for (const [campo,id] of [["votacoes","votacaoId"],["proposicoes","proposicaoId"]]) {
      const ids = new Set(ficha[campo].map(item => item[id]));
      if (ids.size !== ficha[campo].length) throw new Error("Registro duplicado em " + n + " " + campo);
      if (antiga) for (const item of antiga[campo]) {
        if (!ids.has(item[id])) throw new Error("Registro ausente: " + n + " " + campo + " " + item[id]);
      }
    }
    pendentes.delete(n);
  }
  if (pendentes.size) throw new Error("Ficha ausente: " + [...pendentes][0]);
}
module.exports = {preparar, conferir, anoBrasil};
if (require.main === module) {
  const [, , acao, pasta, nova] = process.argv;
  if (acao === "preparar") preparar(pasta).catch(e => { console.error(e.message); process.exitCode=1; });
  else if (acao === "conferir") conferir(pasta,nova);
  else throw new Error("Ação inválida");
}
