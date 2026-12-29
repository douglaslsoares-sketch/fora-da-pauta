"use client";

import Link from "next/link";
import { useState } from "react";
import { AcompanhamentoSite } from "@/components/AcompanhamentoSite";

export default function Politicos() {
  const [perfilAberto, setPerfilAberto] = useState(false);

  return (
    <main className="bg-[#0C192B] px-5 pb-8 pt-4 text-white sm:px-8 sm:pt-8">
      <div className="mx-auto w-full max-w-xl">
        {perfilAberto ? (
          <h1 className="mb-6 text-center text-4xl font-bold tracking-tight">Políticos</h1>
        ) : (
          <header className="mb-8">
            <Link href="/#menu" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-slate-300 transition-colors hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg>
              Fora da Pauta
            </Link>
            <h1 className="mt-5 text-[2.75rem] font-bold leading-none tracking-tight sm:mt-7 sm:text-5xl">Políticos</h1>
            <p className="mt-2 text-sm font-medium text-slate-300">Conheça <span aria-hidden="true">·</span> Fiscalize <span aria-hidden="true">·</span> Cobre</p>
            <p className="mt-4 max-w-md text-base leading-6 text-slate-200">As decisões políticas afetam a vida de todos nós. Conheça a <strong className="font-semibold text-[#F4C64D]">trajetória</strong>, a atuação e a conduta pública dos políticos cadastrados.</p>
            <p className="mt-2 text-sm text-slate-300">Consulta pública em expansão. Base eleitoral de 2026; históricos e canais oficiais têm cobertura parcial. Confira as fontes e o que já foi integrado.</p>
            <Link href="/politicos/cobertura" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">O que já está disponível para fiscalização?</Link>
          </header>
        )}

        {!perfilAberto && (
          <Link href="/politicos/dinheiro-publico/brasil" className="mb-6 flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#344760] bg-[#14253A] px-4 py-3 focus-visible:outline-2 focus-visible:outline-[#F4C64D] hover:border-[#F4C64D]">
            <span><span className="block font-semibold text-[#F4C64D]">Rastreamento do dinheiro público</span><span className="mt-1 block text-sm text-slate-300">Consulte emendas federais por estado e município</span></span>
            <span aria-hidden="true" className="text-xl text-[#F4C64D]">›</span>
          </Link>
        )}

        {!perfilAberto && <h2 className="mb-2 text-sm font-semibold text-white">Buscar político</h2>}
        <AcompanhamentoSite modo="escolher" voltarPara="/politicos" incorporado onPerfilChange={setPerfilAberto} />

        {!perfilAberto && (
          <Link href="/politicos/acompanhados" className="mt-6 flex min-h-14 w-full items-center gap-3 rounded-xl border border-[#344760] bg-[#14253A] px-4 py-3 text-base font-semibold transition-colors hover:border-[#F4C64D] hover:bg-[#1C3148] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 5v2"/></svg>
            <span className="min-w-0 flex-1">Políticos que sigo</span>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-slate-300"><path d="m9 18 6-6-6-6"/></svg>
          </Link>
        )}

        {!perfilAberto && (
          <Link href="/politicos/avaliar" className="mt-4 flex min-h-16 w-full items-center gap-3 rounded-xl border border-[#F4C64D]/60 bg-[#14253A] px-4 py-3 transition-colors hover:bg-[#1C3148] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/><path d="M7 8h10M7 12h7"/></svg>
            <span className="min-w-0 flex-1"><span className="block font-semibold text-[#F4C64D]">Dê sua opinião</span><span className="mt-1 block text-sm text-slate-300">Ajude a melhorar o Políticos</span></span>
            <span aria-hidden="true" className="text-xl text-[#F4C64D]">›</span>
          </Link>
        )}
      </div>
    </main>
  );
}

