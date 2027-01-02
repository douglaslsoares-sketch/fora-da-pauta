import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import CanalAvisos from "@/components/CanalAvisos";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

export const descricaoInstitucional = "Comunicação para compreender a realidade e melhorar a vida em sociedade.";

export function MenuPrincipal() {
  return (
    <section id="menu" tabIndex={-1} className="flex min-h-[100dvh] flex-col bg-[#0C192B] px-6 pb-[calc(100px+env(safe-area-inset-bottom))] pt-8 text-white" aria-label="Menu do Fora da Pauta">
      <header className="mx-auto w-full max-w-[280px]">
        <LogoForaDaPauta className="block h-auto w-full" />
      </header>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center py-10 text-center">
        <section aria-labelledby="decisoes" className="w-full">
          <h1 id="decisoes" className="text-4xl font-extrabold tracking-tight text-[#F4C64D] sm:text-5xl">Decisões</h1>
          <p className="mt-5 text-xl font-bold leading-snug text-balance sm:text-2xl">Quem decide? O que decide? Como isso afeta nossas vidas?</p>
          <p className="mx-auto mt-4 max-w-xs text-base leading-relaxed text-slate-200">Vamos fiscalizar os representantes políticos e o uso do dinheiro público.</p>
          <Link href="/politicos" className="mx-auto mt-7 inline-flex min-h-12 w-full max-w-[240px] items-center justify-center rounded-full bg-[#F4C64D] px-8 py-3 font-bold text-[#0C192B] transition-colors hover:bg-[#FFD878] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">Entrar</Link>
        </section>
        <Link href="/demais-conteudos" className="mt-8 inline-flex min-h-11 items-center text-sm text-slate-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">Demais conteúdos</Link>
        <CanalAvisos modo="instalacao" previa={process.env.VERCEL_ENV !== "production"} />
      </div>
      <RodapeEcossistema base=""/>
    </section>
  );
}
