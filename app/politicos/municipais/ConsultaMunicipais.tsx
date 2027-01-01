"use client";
import Link from "next/link";
import {CandidatePhoto} from "@/components/CandidatePhoto";
import {PesquisaPorVoz} from "@/components/PesquisaPorVoz";
import {encontrarMunicipioFalado,normalizarMunicipio} from "@/lib/politicos/municipio-voz";
import {useRef,useState,type ReactNode} from "react";
import {municipios,cargos,situacaoMunicipal,mudouLegenda} from "@/lib/politicos/municipais";
const entrada="min-h-14 w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 text-left text-base text-[#0C192B] caret-[#0C192B] outline-none placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-[#F4C64D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C192B]";
export function ConsultaMunicipais({children}:{children?:ReactNode}){
  const [busca,setBusca]=useState("");
  const [cidadeId,setCidadeId]=useState<string|null>(null);
  const [transcrevendo,setTranscrevendo]=useState(false);
  const campo=useRef<HTMLInputElement>(null);
  function pesquisarMunicipio(texto:string,parcial=false){
    setBusca(texto);
    setTranscrevendo(parcial);
    const resultado=parcial?null:encontrarMunicipioFalado(texto,municipios);
    setCidadeId(resultado?.ibge??null);
  }
  function selecionarMunicipio(m:typeof municipios[number]){
    setBusca(`${m.nome} (${m.uf})`);
    setCidadeId(m.ibge);
  }
  const cidade=municipios.find(c=>c.ibge===cidadeId);
  const termo=normalizarMunicipio(busca);
  const sugestoes=!cidade&&termo.length>=2?municipios.filter(m=>normalizarMunicipio(`${m.nome} ${m.uf}`).includes(termo)):[];
  const ordemCargo:Record<string,number>={prefeito:0,"vice-prefeito":1,vereador:2};
  const pessoas=cidade?[...cidade.pessoas].sort((a,b)=>(ordemCargo[a.cargo]??3)-(ordemCargo[b.cargo]??3)||a.nome.localeCompare(b.nome,"pt-BR")):[];
  return <>
    <div className="mt-5" data-editorial-ignore>
      <label htmlFor="municipio-consulta" className="text-sm font-medium">Município</label>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3">
        <div className="relative col-start-1 row-start-1 min-w-0">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
          <input ref={campo} id="municipio-consulta" aria-label="Nome do município" type="text" inputMode="search" autoComplete="off" placeholder="Digite ou fale..." className={entrada+(busca?" pr-12":" pr-3")} value={busca} onChange={e=>pesquisarMunicipio(e.target.value)}/>
          {busca&&<button type="button" aria-label="Limpar pesquisa" onClick={()=>{pesquisarMunicipio("");campo.current?.focus();}} className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#B38600]"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5"><path d="m6 6 12 12M18 6 6 18"/></svg></button>}
        </div>
        <PesquisaPorVoz onTexto={pesquisarMunicipio} onParcial={texto=>pesquisarMunicipio(texto,true)} onInicio={()=>pesquisarMunicipio("",true)} onFim={()=>setTranscrevendo(false)} compacto alvo="municipio"/>
      </div>
      <div aria-live="polite">
        {!transcrevendo&&!cidade&&sugestoes.length>0&&<ul className="mt-3 space-y-2">{sugestoes.map(m=><li key={m.ibge}><button type="button" onClick={()=>selecionarMunicipio(m)} className="flex min-h-12 w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-left font-medium text-[#0C192B] focus-visible:outline-2 focus-visible:outline-[#F4C64D]">{m.nome} ({m.uf}) <span aria-hidden="true">›</span></button></li>)}</ul>}
        {!transcrevendo&&!cidade&&termo.length>=2&&sugestoes.length===0&&<p className="mt-3 text-sm leading-5 text-slate-300">Município ainda não encontrado na base. A cobertura atual inclui Londrina (PR).</p>}
      </div>
    </div>
    {cidade&&<>
    <h2 className="mt-5 text-xl font-semibold text-[#F4C64D]">{cidade.nome} ({cidade.uf})</h2>
    <p role="status" className="mt-1 text-sm text-slate-300">{pessoas.length} {pessoas.length===1?"representante":"representantes"}</p>
    <ul className="mt-3 divide-y divide-[#344760] rounded-xl border border-[#344760] bg-[#14253A] px-4">
      {pessoas.map(p=><li key={p.id} id={p.id} className="flex items-start gap-3 py-4">
        <CandidatePhoto id={p.id} name={p.nome}/>
        <div className="min-w-0 flex-1">
        <h2 className="break-words text-lg font-semibold">{p.nome}</h2>
        <p className="mt-1 text-sm text-[#F4C64D]">{cargos[p.cargo]}{p.partidoAtual?" · "+p.partidoAtual:""}</p>
        {mudouLegenda(p)&&<p className="mt-1 text-xs text-slate-300">Eleito por {p.partidoEleicao} em 2024.</p>}
        <p className="mt-1 text-xs leading-relaxed text-slate-300">{situacaoMunicipal(p)}</p>
        <Link href={"/politicos/municipais/"+p.id} className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#F4C64D]">Ver ficha e atuação <span aria-hidden="true">›</span></Link>
        </div>
      </li>)}
    </ul>
    {pessoas.length===0&&<p className="mt-3 text-sm text-slate-300">Ainda não há representantes cadastrados neste município.</p>}
    <details className="mt-6 rounded-xl border border-[#344760] p-4">
      <summary className="cursor-pointer font-semibold text-[#F4C64D]">Documentos e fontes oficiais</summary>
      <ul className="mt-2 divide-y divide-[#344760]">{Object.values(cidade.fontes).map(f=><li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className="block min-h-11 py-3 text-sm text-[#F4C64D] underline">{f.titulo}</a></li>)}</ul>
    </details>
    {children}
    </>}
  </>;
}
