"use client";
import {useEffect,useState} from "react";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import fonte from "@/data/politicos/sih-producao.json";
import {nomeExibicaoSIH,nomesUF,normalizarSIH,somarSIH,validarPacoteSIH,type ManifestoSIH,type PacoteSIH} from "@/lib/politicos/sih-producao";
const base:ManifestoSIH=fonte;
const meses=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const dinheiro=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const n=(v:number)=>v.toLocaleString("pt-BR");
const controle="mt-1 block min-h-12 w-full min-w-0 rounded-lg border border-[#4C617C] bg-[#14253A] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
export function ConsultaProducao(){
 const [uf,setUf]=useState("PR"),[ibge,setIbge]=useState("4113700"),[cnes,setCnes]=useState("2580055"),[busca,setBusca]=useState(""),[buscaP,setBuscaP]=useState(""),[mes,setMes]=useState("");
 const [pacote,setPacote]=useState<PacoteSIH|null>(null),[erro,setErro]=useState(false),[tentativa,setTentativa]=useState(0);
 useEffect(()=>{
  const ac=new AbortController();let ativo=true;
  const meta=base.arquivos[uf];
  if(!meta)return()=>{ativo=false;ac.abort();};
  (async()=>{
   try{
    const r=await fetch("/dados/politicos/producao-hospitalar/"+uf+".json?v="+meta.sha256,{signal:ac.signal});
    if(!r.ok)throw Error("HTTP");
    const raw=await r.arrayBuffer();
    if(raw.byteLength!==meta.bytes||!crypto?.subtle)throw Error("Arquivo não verificável");
    const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)),b=>b.toString(16).padStart(2,"0")).join("");
    if(sha!==meta.sha256)throw Error("Hash");
    const p=validarPacoteSIH(JSON.parse(new TextDecoder().decode(raw)),uf,base);
    if(ativo){setPacote(p);setErro(false);}
   }catch{if(ativo){setErro(true);setPacote(null);}}
  })();
  return()=>{ativo=false;ac.abort();};
 },[uf,tentativa]);
 const ativo=pacote?.uf===uf?pacote:null;
 const cidades=ativo?.municipios.filter(c=>normalizarSIH(c.nome).includes(normalizarSIH(busca))||c.ibge.includes(busca.trim()))??[];
 const cidade=ativo?.municipios.find(c=>c.ibge===ibge);
 const prestadores=[...(cidade?.prestadores??[])].filter(p=>(normalizarSIH(p.nome).includes(normalizarSIH(buscaP))||normalizarSIH(nomeExibicaoSIH(p,uf,ibge)).includes(normalizarSIH(buscaP)))||p.cnes.includes(buscaP.trim())).sort((a,b)=>nomeExibicaoSIH(a,uf,ibge).localeCompare(nomeExibicaoSIH(b,uf,ibge),"pt-BR"));
 const selecionado=cidade?.prestadores.find(p=>p.cnes===cnes);
 const recorte=cnes?(selecionado?[selecionado]:[]):prestadores;
 const competencia=mes?meses[Number(mes)-1]+" de 2025":"Janeiro a dezembro de 2025";
 const [q,v,r]=somarSIH(recorte,mes?Number(mes):null);
 const resultados=Boolean(cidade&&r>0);
 return <div className="mt-5 space-y-5">
  <div data-editorial-ignore className="grid gap-3 sm:grid-cols-2">
   <label className="block min-w-0 text-sm font-medium">Estado<select aria-label="Estado" className={controle} value={uf} onChange={e=>{setUf(e.target.value);setIbge("");setCnes("");setBusca("");setBuscaP("");setPacote(null);setErro(false);}}>{Object.keys(base.arquivos).sort((a,b)=>nomesUF[a].localeCompare(nomesUF[b],"pt-BR")).map(k=><option key={k} value={k}>{nomesUF[k]} ({k})</option>)}</select></label>
   <label className="block min-w-0 text-sm font-medium">Mês de processamento<select aria-label="Mês de processamento" className={controle} value={mes} onChange={e=>setMes(e.target.value)}><option value="">Todos os meses de 2025</option>{meses.map((m,i)=><option key={m} value={i+1}>{m} de 2025</option>)}</select></label>
   <label className="block min-w-0 text-sm font-medium">Buscar município<input aria-label="Buscar município" className={controle} value={busca} placeholder="Nome ou código IBGE" onChange={e=>{setBusca(e.target.value);setIbge("");setCnes("");setBuscaP("");}}/></label>
   <label className="block min-w-0 text-sm font-medium">Município<select aria-label="Município" className={controle} value={ibge} disabled={!ativo} onChange={e=>{setIbge(e.target.value);setCnes("");setBuscaP("");}}><option value="">Escolher município</option>{cidades.map(c=><option key={c.ibge} value={c.ibge}>{c.nome}</option>)}</select></label>
   <label className="block min-w-0 text-sm font-medium">Buscar hospital<input aria-label="Buscar hospital" className={controle} disabled={!cidade} value={buscaP} placeholder="Nome ou código CNES" onChange={e=>{setBuscaP(e.target.value);setCnes("");}}/></label>
   <label className="block min-w-0 text-sm font-medium">Hospital / estabelecimento<select aria-label="Hospital / estabelecimento" className={controle} disabled={!cidade} value={cnes} onChange={e=>setCnes(e.target.value)}><option value="">Todos os estabelecimentos encontrados</option>{prestadores.map(p=><option key={p.cnes} value={p.cnes}>{nomeExibicaoSIH(p,uf,ibge)} · {p.cnes}</option>)}</select></label>
  </div>
  {erro?<div role="status" className="rounded-lg border border-[#4C617C] p-4"><p>Não foi possível verificar o arquivo. Nenhum valor estimado foi exibido.</p><button type="button" onClick={()=>{setErro(false);setTentativa(t=>t+1);}} className="mt-2 min-h-11 font-medium text-[#F4C64D] underline">Tentar novamente</button></div>:!ativo?<p role="status" className="text-slate-300">Verificando a produção do estado…</p>:null}
  {ativo&&cidades.length===0&&<p role="status" className="text-sm text-slate-300">Nenhum município com registros neste recorte corresponde à busca. Isso não comprova ausência de atendimento.</p>}
  <section id="texto-producao-hospitalar" className="space-y-4">
   {cidade&&<div className="rounded-xl border border-[#344760] bg-[#14253A] p-4">
    <h2 className="break-words text-xl font-bold">{selecionado?nomeExibicaoSIH(selecionado,uf,ibge):"Estabelecimentos encontrados"}</h2>
    <p className="mt-1 text-sm text-slate-300">{cidade.nome} · {uf}{selecionado?" · CNES "+selecionado.cnes:" · "+n(recorte.length)+" estabelecimentos"} · {competencia}</p>
    {selecionado&&nomeExibicaoSIH(selecionado,uf,ibge)!==selecionado.nome&&<p className="mt-2 text-xs text-slate-300">Nome no SIH: {selecionado.nome}. Identificação local: <a href="https://saude.londrina.pr.gov.br/images/relatorio_gestao/RAG_2025_final.pdf#page=154" target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">RAG Saúde de Londrina 2025 (Quadro 14)</a>.</p>}
    {selecionado?.multiplosLocais&&<p className="mt-2 text-sm text-[#F4C64D]">Este CNES aparece em mais de uma localização na fonte. Os valores exibidos pertencem somente ao município selecionado.</p>}
    {resultados?<><p className="mt-5 text-sm text-slate-300">Valor de produção aprovado no SIH/SUS</p><p className="break-words text-3xl font-bold tabular-nums text-[#F4C64D]">{dinheiro(v)}</p>
     <p className="mt-3 text-sm">Contagem de AIHs processadas: <strong className="tabular-nums">{n(q)}</strong> (soma das linhas, não pacientes únicos)</p>
     <div className="mt-4"><PublicacaoAudioButton rootId="texto-producao-hospitalar" titulo={"Produção hospitalar aprovada — "+(selecionado?nomeExibicaoSIH(selecionado,uf,ibge):cidade.nome)+" — "+competencia} rotulo="Ouvir consulta de produção hospitalar"/></div>
     {!mes&&<><h3 className="mt-5 text-base font-semibold">Por mês de processamento</h3><ul className="mt-2 divide-y divide-[#344760]">{meses.map((nome,i)=>{const [mq,mv,mr]=somarSIH(recorte,i+1);return <li key={nome} className="flex flex-wrap items-baseline justify-between gap-1 py-2 text-sm"><span>{nome}{mr>0&&<span className="block text-xs text-slate-300">{n(mq)} AIHs processadas</span>}</span><strong className="tabular-nums">{mr>0?dinheiro(mv):"Sem registro"}</strong></li>})}</ul></>}
    </>:<p className="mt-4 text-slate-300">Nenhum registro neste recorte. Não significa valor zero nem ausência de serviços.</p>}
   </div>}
   <aside className="rounded-xl border border-[#344760] p-4 text-sm leading-relaxed text-slate-300">
    <p>O SIH informa produção hospitalar aprovada. O valor apresentado não é comprovante de depósito, repasse de emenda ou prestação de contas, nem prova de atendimento individual. Não some estes valores aos repasses do FNS ou às emendas: os recursos podem coincidir.</p>
    <p className="mt-2">O mês é o de processamento da informação, não necessariamente o mês em que ocorreu a internação.</p>
   </aside>
  </section>
  <details className="border-t border-[#344760] pt-2">
   <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[#F4C64D]">Cobertura, metodologia e fontes</summary>
   <p className="text-sm text-slate-300">2025: {n(base.cnesDistintos)} códigos CNES, {n(base.municipios)} localidades com registros nas 27 unidades federativas, incluindo o Distrito Federal. {n(base.totaisPublicados[2])} linhas da fonte consolidadas. Valor aprovado no recorte publicado: <strong>{dinheiro(base.totaisPublicados[1])}</strong>.</p>
   <p className="mt-2 text-sm text-slate-300">{n(base.totaisExcluidos[2])} linhas sem vínculo territorial ou CNES válido excluídas, no valor somado de {dinheiro(base.totaisExcluidos[1])}. {n(base.cnesMultiplosLocais)} CNES aparecem em mais de uma localização; não são fundidos na consulta. As linhas foram somadas tal como publicadas, sem identificar pacientes.</p>
   <p className="mt-2 text-sm text-slate-300">Fonte: SIH/SUS, Ministério da Saúde, arquivo de 2025, coletado em {new Date(base.coletadoEm).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}. Dados sujeitos a revisões na origem.</p>
   <a className="mt-2 block min-h-11 py-2 font-medium text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer" href="https://dadosabertos.saude.gov.br/dataset/sih_producao_hospitalar">Catálogo oficial da produção hospitalar</a>
   <a className="block min-h-11 py-2 font-medium text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer" href={base.dicionario.urlFinal}>Dicionário de dados oficial (PDF)</a>
   <a className="block min-h-11 py-2 font-medium text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer" href={base.fonte.urlFinal}>Arquivo original de 2025 (ZIP)</a>
   <p className="break-all text-xs text-slate-400">SHA-256: {base.fonte.sha256}</p>
  </details>
 </div>;
}
