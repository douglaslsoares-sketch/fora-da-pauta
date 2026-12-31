"use client";
import metadados from "@/data/eleicoes/gerado/metadados-obrasgov-nacional.json";
import resumo from "@/data/eleicoes/gerado/resumo-rastreamento-nacional.json";
import {criarIndiceObrasgov,dadosNaoConvergentes,type IndiceObras,type RegistroObra,type VersaoBase} from "@/lib/eleicoes/obrasgov-vinculos";

const dataset="/dados/politicos/obrasgov-nacional.json";
const sha=metadados.sha256;
const versao:VersaoBase={fonteCGU:resumo.fonteCGU.sha256,fonteConvenios:resumo.fonteConvenios.sha256,arquivos:resumo.arquivos};
let carregamento:Promise<IndiceObras>|undefined;
export function carregarObrasgov():Promise<IndiceObras>{
  if(!carregamento){
    carregamento=(async()=>{
      if(!globalThis.crypto?.subtle)throw Error("Navegador sem suporte à verificação");
      const resp=await fetch(dataset+"?v="+sha);
      if(!resp.ok)throw Error("Base de obras indisponível");
      const raw=await resp.arrayBuffer();
      if(raw.byteLength!==metadados.bytes)throw Error("Tamanho da base de obras divergente");
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)),b=>b.toString(16).padStart(2,"0")).join("");
      if(digest!==sha)throw Error("Integridade da base de obras divergente");
      return criarIndiceObrasgov(JSON.parse(new TextDecoder().decode(raw)),versao);
    })().catch(e=>{carregamento=undefined;throw e;});
  }
  return carregamento;
}
const data=(iso:string)=>iso.slice(8,10)+"/"+iso.slice(5,7)+"/"+iso.slice(0,4);
export function ObrasVinculadas({registros,atualizacao}:{registros:RegistroObra[];atualizacao:string}){
  if(!registros.length)return null;
  // Uma obra pode ter vários contratos ou convênios. Exibir uma vez, sem agregar valores.
  const agrupados=new Map<string,RegistroObra[]>();
  for(const r of registros){
    const list=agrupados.get(r.projeto.cipi)??[];
    if(!list.some(x=>x.vinculo.convenio===r.vinculo.convenio&&x.vinculo.contrato===r.vinculo.contrato&&x.vinculo.licitacao===r.vinculo.licitacao))list.push(r);
    agrupados.set(r.projeto.cipi,list);
  }
  return <details className="border-b border-[#344760] pb-2">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#F4C64D]">Projetos e obras vinculados · {agrupados.size}</summary>
    <p className="mt-1 text-xs text-slate-300">Situação declarada no Obrasgov em {data(atualizacao)}. O relacionamento é com o convênio; não atribui a obra ou seus pagamentos exclusivamente a esta emenda.</p>
    {[...agrupados.entries()].map(([id,rows])=>{
      const p=rows[0].projeto;
      return <article key={id} className="mt-3 space-y-2 rounded-lg border border-[#4C617C] p-3">
        <h5 className="break-words text-sm font-semibold">{p.nome||"Projeto sem nome informado"}</h5>
        <p className="text-xs text-slate-300">{p.natureza} · CIPI {p.cipi}</p>
        <p className="text-sm">Situação declarada: <strong className="text-[#F4C64D]">{p.situacao}</strong></p>
        {p.fimPrevisto&&<p className="text-sm">Fim previsto: {data(p.fimPrevisto)}</p>}
        {p.fimEfetivo&&<p className="text-sm">Fim efetivo informado: {data(p.fimEfetivo)}</p>}
        {p.prazoPrevistoUltrapassado&&<p className="rounded bg-[#14253A] p-2 text-sm text-[#F4C64D]">Prazo previsto ultrapassado no cadastro. Verifique eventuais prorrogações e o andamento real.</p>}
        {p.medicao?<div className="rounded-lg bg-[#14253A] p-3">
          <p className="text-xs text-slate-300">Execução física declarada</p>
          <p className="text-2xl font-bold tabular-nums">{p.medicao.percentual.toLocaleString("pt-BR",{maximumFractionDigits:2})}%</p>
          <p className="text-xs text-slate-300">Atualização: {data(p.medicao.atualizacao)}{p.medicao.instrumento?" · "+p.medicao.instrumento:""}. Não é percentual do pagamento da emenda.</p>
        </div>:<p className="text-xs text-slate-300">Não há medição única validada neste recorte; isso não significa 0% de execução.</p>}
        {dadosNaoConvergentes(p)&&<p className="rounded bg-[#14253A] p-2 text-sm text-[#F4C64D]">Situação e medição não convergem no cadastro. Datas e escopos podem ser diferentes; consulte os documentos antes de concluir.</p>}
        {p.historico.length>0&&<div className="text-xs text-slate-300">Histórico oficial: {p.historico.map(h=>h.situacao+" em "+data(h.data)).join(" · ")}</div>}
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Ver vínculo e fontes oficiais</summary>
          <ul className="space-y-2 text-xs text-slate-300">{rows.map(({vinculo:v})=><li key={v.convenio+":"+v.contrato+":"+v.licitacao}>Convênio {v.convenio} · ID licitação {v.licitacao} · ID contrato {v.contrato}</li>)}</ul>
          <a className="mt-1 inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline" href={"https://api-publica.obrasgov.gestao.gov.br/obras/projeto-investimento?id_projeto_investimento="+encodeURIComponent(id)} target="_blank" rel="noopener noreferrer">Registro oficial do projeto (API)</a>
          <a className="block min-h-11 py-2 text-sm text-[#F4C64D] underline" href="https://obrasgov.sistema.gov.br/cipi-frontend/" target="_blank" rel="noopener noreferrer">Consultar no Obrasgov.br</a>
        </details>
      </article>;
    })}
    <p className="mt-2 text-xs text-slate-300">Ausência de vínculo ou documento não comprova ausência de obra. A situação e as medições cadastrais não comprovam entrega, desvio ou irregularidade.</p>
  </details>;
}
export function MetodologiaObrasgov(){
  return <section className="mt-4 space-y-2 border-t border-[#344760] pt-3">
    <h3 className="font-semibold text-[#F4C64D]">Projetos e obras vinculados</h3>
    <p className="text-sm text-slate-300">{metadados.projetos.toLocaleString("pt-BR")} projetos em {metadados.municipios.toLocaleString("pt-BR")} municípios, dos quais {metadados.obras.toLocaleString("pt-BR")} classificados como obras. {metadados.semGeometria.toLocaleString("pt-BR")} candidatos sem localização municipal concordante foram excluídos. Consulta do Obrasgov: {data(metadados.atualizacao.slice(0,10))}.</p>
    <p className="text-xs text-slate-300">Vínculo conferido por ID do projeto CIPI, contrato, licitação e convênio, com dados do contrato corroborados e código IBGE coincidente. Os registros têm datas e escopos próprios; prazo previsto ultrapassado e divergência cadastral são pontos para esclarecimento, não conclusões de auditoria.</p>
    <p className="text-xs text-slate-300">Fontes: <a href="https://api-publica.obrasgov.gestao.gov.br/" className="text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer">Dados Abertos Obrasgov.br — Governo Federal</a> e <a href="https://api-publica.transferegov.gestao.gov.br/downloads" className="text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer">Transferegov.br</a>. Base derivada sob <a href="https://opendatacommons.org/licenses/odbl/1-0/" className="text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>.</p>
    <a href={dataset+"?v="+sha} download={"obrasgov-nacional-"+metadados.atualizacao.slice(0,10)+".json"} className="inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline">Baixar a base e suas fontes (JSON)</a>
    <p className="break-all text-xs text-slate-300">SHA-256: {sha}</p>
  </section>;
}
