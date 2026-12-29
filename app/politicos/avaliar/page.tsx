import type { Metadata } from "next";
import Link from "next/link";
import { PoliticosMarca } from "@/components/PoliticosMarca";
import { FeedbackTextoPoliticos } from "@/components/politicos/FeedbackTextoPoliticos";
import { FormularioAvaliacaoPoliticos } from "@/components/politicos/FormularioAvaliacaoPoliticos";

export const metadata: Metadata = {
  title: "Dê sua opinião | Políticos",
  description: "Conte sua experiência com o Políticos e ajude a melhorar a plataforma.",
};

export default function AvaliarPoliticos() {
  return (
    <main className="bg-[#0C192B] px-5 pb-8 pt-4 text-white sm:px-8 sm:pt-8">
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-5">
          <Link href="/politicos" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-slate-300 hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            <span aria-hidden="true">←</span> Políticos
          </Link>
          <h1 className="mt-3 flex items-center gap-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            <PoliticosMarca monocromatica aria-hidden="true" aria-label={undefined} className="h-9 w-11 shrink-0" />
            <span>Dê sua opinião</span>
          </h1>
          <p className="mt-3 text-base leading-6 text-slate-200">Queremos ouvir você. O que está funcionando, o que não ficou claro e como podemos melhorar o Políticos?</p>
        </header>
        <FeedbackTextoPoliticos />
        <section aria-label="Opinião por voz" className="mt-6">
          <FormularioAvaliacaoPoliticos />
        </section>
      </div>
    </main>
  );
}
