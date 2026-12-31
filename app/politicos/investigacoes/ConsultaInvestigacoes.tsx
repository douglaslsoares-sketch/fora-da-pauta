"use client";

import Link from "next/link";
import {useState} from "react";
import {ImagemTemaInvestigacao} from "./RecursosVisuaisInvestigacao";
import {baseInvestigacoes,filtrarCasos,ufs,formatarData} from "@/lib/politicos/investigacoes-especiais";

export function ConsultaInvestigacoes(){
  const [uf,setUf]=useState("");
  const [busca,setBusca]=useState("");
  const resultados=filtrarCasos(uf,busca);
  return <section className="mt-5" aria-label="Consultar investigações">
    <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
      <label className="block text-sm font-semibold">Estado ou DF
        <select aria-label="Estado ou DF" value={uf} onChange={e=>setUf(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-[#526781] bg-[#14253A] px-3 py-2 font-normal text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]">
          <option value="">Todo o Brasil</option>
          {ufs.map(([sigla,nome])=><option key={sigla} value={sigla}>{nome} ({sigla})</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold">Buscar caso
        <input aria-label="Buscar caso" type="search" value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Município, operação ou tema" className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-[#526781] bg-[#14253A] px-3 py-2 font-normal text-white placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#F4C64D]"/>
      </label>
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3">
      <p className="text-sm text-slate-300" role="status" aria-live="polite">{resultados.length} {resultados.length===1?"caso encontrado":"casos encontrados"}</p>
      {(uf||busca)&&<button type="button" onClick={()=>{setUf("");setBusca("")}} className="min-h-11 text-sm text-[#F4C64D] underline">Limpar filtros</button>}
    </div>
    {resultados.length===0?<p className="mt-3 rounded-xl border border-[#344760] p-4 text-slate-200">Nenhum caso catalogado para esta consulta. A ausência de registros não significa ausência de investigações.</p>:
      <ul className="mt-2 divide-y divide-[#344760] border-y border-[#344760]">
        {resultados.map(c=><li key={c.slug}>
          <Link href={baseInvestigacoes+"/"+c.slug} className="group block rounded-md py-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">
            <div className="flex items-start gap-3">
              <ImagemTemaInvestigacao slug={c.slug} miniatura/>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#F4C64D]">{c.local} · {c.nivel}</p>
                <h2 className="mt-1 break-words text-lg font-bold leading-snug group-hover:text-[#F4C64D] sm:text-xl">{c.titulo}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">{c.operacao} · {formatarData(c.dataOperacao)}</p>
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-300">{c.resumo}</p>
            <span className="mt-3 inline-block text-sm font-medium text-[#F4C64D] underline underline-offset-4">Acompanhar caso <span aria-hidden="true">›</span></span>
          </Link>
        </li>)}
      </ul>}
  </section>;
}
