"use client";

import Link from "next/link";
import { useState } from "react";
import { AcompanhamentoSite } from "@/components/AcompanhamentoSite";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

export default function Politicos() {
  const [perfilAberto, setPerfilAberto] = useState(false);

  return (
    <main className="bg-[#0C192B] px-5 pb-8 pt-6 text-white sm:px-8">
      <div className="mx-auto w-full max-w-xl">
        {!perfilAberto && <header className="mb-8 flex flex-col items-center">
          <Link href="/" className="w-full max-w-[250px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]" aria-label="Voltar ao início do Fora da Pauta">
            <LogoForaDaPauta className="block h-auto w-full" />
          </Link>
          <h1 className="mt-10 text-center text-3xl font-bold tracking-tight text-[#F4C64D] sm:text-4xl">Representantes políticos</h1>
          <p className="mt-3 text-center text-base leading-relaxed text-white">Quem você deseja conhecer e fiscalizar?</p>
        </header>}
        {perfilAberto && <h1 className="mb-6 text-center text-3xl font-bold text-[#F4C64D]">Representantes políticos</h1>}
        <AcompanhamentoSite modo="escolher" voltarPara="/politicos" incorporado onPerfilChange={setPerfilAberto} />
        {!perfilAberto && <Link href="/" className="mx-auto mt-6 flex min-h-11 w-fit items-center text-sm text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">← Voltar</Link>}
      </div>
    </main>
  );
}
