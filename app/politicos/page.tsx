"use client";

import Link from "next/link";
import { useState } from "react";
import { AcompanhamentoSite } from "@/components/AcompanhamentoSite";

export default function Politicos() {
  const [perfilAberto, setPerfilAberto] = useState(false);

  return (
    <main className="bg-[#0C192B] px-5 pb-8 pt-3 text-white sm:px-8 sm:pt-6">
      <div className="mx-auto w-full max-w-xl">
        {perfilAberto ? (
          <h1 className="mb-6 text-center text-4xl font-bold tracking-tight">Políticos</h1>
        ) : (
          <header className="mb-7">
            <Link href="/#menu" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg>
              Fora da Pauta
            </Link>
            <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Políticos</h1>
            <p className="mt-1 text-sm text-slate-300">Conheça <span aria-hidden="true">·</span> Fiscalize <span aria-hidden="true">·</span> Cobre</p>
          </header>
        )}

        {!perfilAberto && <h2 className="mb-2 text-xl font-bold text-[#F4C64D]">Buscar político</h2>}
        <AcompanhamentoSite modo="escolher" voltarPara="/politicos" incorporado onPerfilChange={setPerfilAberto} />

        {!perfilAberto && (
          <>
            <Link href="/politicos/pesquisar" className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-md text-sm text-slate-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
              Buscar por estado, cargo ou partido
              <span aria-hidden="true">›</span>
            </Link>

            <Link href="/politicos/municipais" className="block min-h-11 py-3 text-sm text-slate-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">Consultar todos os representantes de Londrina <span aria-hidden="true">›</span></Link>

            <nav aria-label="Outras consultas" className="mt-6 divide-y divide-[#344760] border-y border-[#344760]">
              <Link href="/politicos/dinheiro-publico/brasil" className="flex min-h-14 items-center justify-between gap-3 py-3 text-base font-medium text-white transition-colors hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">
                <span>Rastreamento do dinheiro público</span>
                <span aria-hidden="true" className="text-lg text-slate-400">›</span>
              </Link>
              <Link href="/politicos/investigacoes" className="flex min-h-14 items-center justify-between gap-3 py-3 text-base font-medium text-white transition-colors hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">
                <span>Investigações especiais</span>
                <span aria-hidden="true" className="text-lg text-slate-400">›</span>
              </Link>
              <Link href="/politicos/acompanhados" className="flex min-h-14 items-center justify-between gap-3 py-3 text-base font-medium text-white transition-colors hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">
                <span>Políticos que sigo</span>
                <span aria-hidden="true" className="text-lg text-slate-400">›</span>
              </Link>
            </nav>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 text-sm text-slate-300">
              <Link href="/politicos/cobertura" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">Base 2026 · cobertura parcial</Link>
              <Link href="/politicos/avaliar" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">Dê sua opinião</Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
