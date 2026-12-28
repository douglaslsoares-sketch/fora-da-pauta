"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { validarArquivo } = require("./validar-atuacao-candidatos.cjs");
const root=path.join(__dirname,"..","data","eleicoes","gerado");
const pastas=["atuacao-candidatos","atuacao-estadual-candidatos","atuacao-senado-candidatos"];
const tipos=[["votacoes","votacaoId"],["proposicoes","proposicaoId"]];
function json(p) {return JSON.parse(fs.readFileSync(p,"utf8").replace(/^\uFEFF/,""));}
function institucional(url) {
  try { const u=new URL(url); return u.protocol==="https:" && !u.username && !u.password && !u.port &&
    (u.hostname==="leg.br"||u.hostname.endsWith(".leg.br")||["www.assembleia.pr.leg.br","www.alepa.pa.gov.br","alepa.pa.gov.br","www.cl.df.gov.br","ple.cl.df.gov.br"].includes(u.hostname)); }
  catch {return false;}
}
function auditar(raiz, data) {
  const eleitos=json(path.join(raiz,"eleitos-2026.json"));
  if (!Array.isArray(eleitos) || new Set(eleitos.map(p=>p.id)).size!==eleitos.length) throw Error("Lista de eleitos inválida");
  const porId=new Map(), porCasa={}, hosts={}, problemas=[], duplicatas=[];
  function erro(tipo,pasta,id,detalhe) {problemas.push({tipo,pasta,id,detalhe});}
  for (const pasta of pastas) {
    const dir=path.join(raiz,pasta);
    if (!fs.existsSync(dir)) continue;
    const resumo=porCasa[pasta]={arquivos:0,comRegistros:0,votacoes:0,proposicoes:0,primeiraData:null,ultimaData:null,atualizacaoMaisAntiga:null,atualizacaoMaisRecente:null};
    for (const nome of fs.readdirSync(dir).filter(n=>/^\d+\.json$/.test(n)).sort()) {
      const id=nome.slice(0,-5);
      resumo.arquivos++;
      let d;
      try {d=json(path.join(dir,nome));}catch(e){erro("json",pasta,id,e.message);continue;}
      const invalidos=validarArquivo(d,nome);
      for (const e of invalidos) erro("estrutura",pasta,id,e);
      if(invalidos.length) continue;
      const ficha=porId.get(id)??{votacoes:new Map(),proposicoes:new Map(),arquivos:0,problemas:0,primeiraData:null,ultimaData:null,atualizacaoMaisRecente:null};
      ficha.arquivos++;
      porId.set(id,ficha);
      const atual=d.atualizadoEm.slice(0,10);
      if(atual>data)erro("data-atualizacao-futura",pasta,id,atual);
      resumo.atualizacaoMaisAntiga=!resumo.atualizacaoMaisAntiga||atual<resumo.atualizacaoMaisAntiga?atual:resumo.atualizacaoMaisAntiga;
      resumo.atualizacaoMaisRecente=!resumo.atualizacaoMaisRecente||atual>resumo.atualizacaoMaisRecente?atual:resumo.atualizacaoMaisRecente;
      ficha.atualizacaoMaisRecente=!ficha.atualizacaoMaisRecente||atual>ficha.atualizacaoMaisRecente?atual:ficha.atualizacaoMaisRecente;
      if(d.votacoes.length||d.proposicoes.length)resumo.comRegistros++;
      for (const [tipo,chave] of tipos) for (const item of d[tipo]) {
        resumo[tipo]++;
        let h;
        try{h=new URL(item.fonte.url).hostname;}catch{h="inválido";}
        hosts[h]=(hosts[h]??0)+1;
        if(!institucional(item.fonte.url)){erro("dominio-nao-reconhecido",pasta,id,h);ficha.problemas++;}
        const dia=item.data.slice(0,10);
        if(dia>data){erro("evento-futuro",pasta,id,item[chave]);ficha.problemas++;}
        const campos=tipo==="votacoes"?["voto","descricao"]:["identificacao","descricaoTipo","ementa","papel"];
        const vazios=campos.filter(k=>typeof item[k]!=="string"||!item[k].trim());
        if(vazios.length){erro("campo-descritivo-ausente",pasta,id,item[chave]+": "+vazios.join(","));ficha.problemas++;}
        const anteriores=ficha[tipo];
        if(anteriores.has(item[chave])){
          const conflito=JSON.stringify(anteriores.get(item[chave]))!==JSON.stringify(item);
          duplicatas.push({id,pasta,tipo,chave:item[chave],conflito});
          if(conflito){erro("duplicata-conflitante",pasta,id,item[chave]);ficha.problemas++;}
        }else anteriores.set(item[chave],item);
        for(const alvo of [resumo,ficha]){
          if(!alvo.primeiraData||dia<alvo.primeiraData)alvo.primeiraData=dia;
          if(!alvo.ultimaData||dia>alvo.ultimaData)alvo.ultimaData=dia;
        }
      }
    }
  }
  const eleitosIds=new Set(eleitos.map(e=>e.id)), porCargo={}, fichas={};
  let comAtuacao=0, comVotos=0, comProposicoes=0, comProblemas=0, comAtividade2026=0,totalVotos=0,totalProposicoes=0;
  for(const e of eleitos){
    let p=porCargo[e.cargo]??={total:0,comArquivo:0,comRegistros:0,comVotos:0,comProposicoes:0,comRegistros2026:0,comProblemas:0};
    p.total++;
    const f=porId.get(e.id);
    if(!f)continue;
    p.comArquivo++;
    const v=f.votacoes.size,a=f.proposicoes.size;
    if(v||a){p.comRegistros++;comAtuacao++;}
    if(v){p.comVotos++;comVotos++;}
    if(a){p.comProposicoes++;comProposicoes++;}
    if(f.ultimaData?.startsWith("2026-")){p.comRegistros2026++;comAtividade2026++;}
    if(f.problemas){p.comProblemas++;comProblemas++;}
    totalVotos+=v;totalProposicoes+=a;
    fichas[e.id]={votacoes:v,proposicoes:a,primeiraData:f.primeiraData,ultimaData:f.ultimaData,atualizacaoMaisRecente:f.atualizacaoMaisRecente,problemas:f.problemas};
  }
  const resumo={versao:1,dataAuditoria:data,sha256Eleitos:crypto.createHash("sha256").update(fs.readFileSync(path.join(raiz,"eleitos-2026.json"))).digest("hex"),eleitos:eleitos.length,comAtuacao,comVotos,comProposicoes,comAtividade2026,comProblemas,totalVotos,totalProposicoes,porCargo,porCasa,hosts,problemas:problemas.length,duplicatas:duplicatas.length,conflitos:duplicatas.filter(d=>d.conflito).length,arquivosOutrosCandidatos:[...porId.keys()].filter(id=>!eleitosIds.has(id)).length};
  return {resumo,fichas,problemas,duplicatas};
}
if(require.main===module){
  const saida=process.argv[2];
  if(!saida||path.resolve(saida).startsWith(path.resolve(root)))throw Error("Informe a pasta de evidências fora dos dados gerados");
  const data=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"}).format(new Date());
  const r=auditar(root,data);
  fs.mkdirSync(saida,{recursive:true});
  for (const [nome,dados] of Object.entries(r)) fs.writeFileSync(path.join(saida,nome+".json"),JSON.stringify(dados,null,2)+"\n");
  console.log(JSON.stringify(r.resumo,null,2)); console.log("Amostra dos problemas:",r.problemas.slice(0,8));
}
module.exports={auditar,institucional};
