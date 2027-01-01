"use client";
import Link from "next/link";
import {CandidatePhoto} from "@/components/CandidatePhoto";
import {PesquisaPorVoz} from "@/components/PesquisaPorVoz";
import {encontrarMunicipioFalado} from "@/lib/politicos/municipio-voz";
import {useState} from "react";
import {municipios,cargos,situacaoMunicipal,mudouLegenda} from "@/lib/politicos/municipais";
const entrada="col-start-1 row-start-1 min-h-14 min-w-0 w-full rounded-xl border border-[#D8E0EA] bg-white px-3 py-2 text-[#0C192B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]";
export function ConsultaMunicipais(){
  const [cidadeId,setCidadeId]=useState(municipios[0].ibge);
  const [avisoVoz,setAvisoVoz]=useState("");
  function pesquisarMunicipio(texto:string){
    const resultado=encontrarMunicipioFalado(texto,municipios);
    if(resultado){setCidadeId(resultado.ibge);setAvisoVoz(`Município selecionado: ${resultado.nome} (${resultado.uf}).`);}
    else setAvisoVoz(`Não encontramos “${texto}” entre os municípios cadastrados. A seleção atual foi mantida.`);
  }
  const cidade=municipios.find(c=>c.ibge===cidadeId)??municipios[0];
  const ordemCargo:Record<string,number>={prefeito:0,"vice-prefeito":1,vereador:2};
  const pessoas=[...cidade.pessoas].sort((a,b)=>(ordemCargo[a.cargo]??3)-(ordemCargo[b.cargo]??3)||a.nome.localeCompare(b.nome,"pt-BR"));
  return <>
    <div className="mt-5" data-editorial-ignore>
      <label htmlFor="municipio-consulta" className="text-sm font-medium">Município</label>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-2">
        <select id="municipio-consulta" aria-label="Município" className={entrada} value={cidadeId} onChange={e=>{setCidadeId(e.target.value);setAvisoVoz("");}}>{municipios.map(c=><option key={c.ibge} value={c.ibge}>{c.nome} ({c.uf})</option>)}</select>
        <PesquisaPorVoz onTexto={pesquisarMunicipio} compacto alvo="municipio"/>
      </div>
      {avisoVoz&&<p role="status" className="mt-2 text-sm leading-5 text-slate-200">{avisoVoz}</p>}
    </div>
    <p role="status" className="mt-5 text-sm text-slate-300">{pessoas.length} {pessoas.length===1?"representante":"representantes"}</p>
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
  </>;
}
