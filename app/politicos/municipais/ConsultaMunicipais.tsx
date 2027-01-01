"use client";
import Link from "next/link";
import {CandidatePhoto} from "@/components/CandidatePhoto";
import {useState} from "react";
import {municipios,cargos,situacaoMunicipal,mudouLegenda} from "@/lib/politicos/municipais";
const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const entrada="mt-1 block min-h-12 w-full rounded-lg border border-[#D8E0EA] bg-white px-3 py-2 text-[#0C192B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]";
export function ConsultaMunicipais(){
  const [cidadeId,setCidadeId]=useState(municipios[0].ibge);
  const [busca,setBusca]=useState("");
  const [cargo,setCargo]=useState("");
  const cidade=municipios.find(c=>c.ibge===cidadeId)??municipios[0];
  const pessoas=cidade.pessoas.filter(p=>(!cargo||p.cargo===cargo)&&normalizar([p.nome,p.nomeEleitoral,p.nomeCompleto,p.partidoAtual,p.partidoEleicao].filter(Boolean).join(" ")).includes(normalizar(busca)));
  return <>
    <div className="mt-5 grid gap-3 sm:grid-cols-2" data-editorial-ignore>
      <label className="text-sm font-medium">Município<select aria-label="Município" className={entrada} value={cidadeId} onChange={e=>{setCidadeId(e.target.value);setBusca("");setCargo("");}}>{municipios.map(c=><option key={c.ibge} value={c.ibge}>{c.nome} ({c.uf})</option>)}</select></label>
      <label className="text-sm font-medium">Cargo<select aria-label="Cargo" className={entrada} value={cargo} onChange={e=>setCargo(e.target.value)}><option value="">Todos os cargos</option>{Object.entries(cargos).map(([valor,rotulo])=><option key={valor} value={valor}>{rotulo}</option>)}</select></label>
      <label className="text-sm font-medium sm:col-span-2">Buscar por nome ou partido (atual ou eleitoral)<input aria-label="Buscar por nome ou partido" className={entrada} placeholder="Nome ou legenda" value={busca} onChange={e=>setBusca(e.target.value)}/></label>
    </div>
    <p role="status" className="mt-5 text-sm text-slate-300">{pessoas.length} {pessoas.length===1?"registro encontrado":"registros encontrados"}</p>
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
    {pessoas.length===0&&<p className="mt-3 text-sm text-slate-300">Nenhum registro corresponde aos filtros deste recorte.</p>}
    <details className="mt-6 rounded-xl border border-[#344760] p-4">
      <summary className="cursor-pointer font-semibold text-[#F4C64D]">Documentos e fontes oficiais</summary>
      <ul className="mt-2 divide-y divide-[#344760]">{Object.values(cidade.fontes).map(f=><li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className="block min-h-11 py-3 text-sm text-[#F4C64D] underline">{f.titulo}</a></li>)}</ul>
    </details>
  </>;
}
