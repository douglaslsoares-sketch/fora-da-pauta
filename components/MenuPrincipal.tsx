import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import CanalAvisos from "@/components/CanalAvisos";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

export const descricaoInstitucional = "Comunicação para compreender a realidade e melhorar a vida em sociedade.";

export function MenuPrincipal() {
  return (
    <div className="fdp-entrada" data-fdp-abertura-gate="true" data-menu="false">
      <style>{`
        @supports selector(:has(*)) {
          .fdp-entrada:not(:has(#menu:target)) > #menu { display: none; }
          .fdp-entrada:has(#menu:target) > .fdp-acolhimento { display: none; }
        }
      `}</style>
      <section aria-labelledby="titulo-acolhimento" className="fdp-acolhimento flex min-h-screen min-h-[100dvh] items-center justify-center bg-[#0C192B] px-6 py-8 text-white sm:py-12">
        <div className="mx-auto w-full max-w-md text-center">
          <p className="text-base text-slate-200">Bem-vindo ao</p>
          <h1 id="titulo-acolhimento" className="mt-2 text-3xl font-extrabold tracking-tight text-[#F4C64D] sm:text-4xl">FORA DA PAUTA</h1>
          <p className="mx-auto mt-8 max-w-sm text-2xl font-bold leading-tight text-balance sm:mt-10 sm:text-3xl">Se a pauta é manipular, estamos fora dela.</p>
          <a href="#menu" className="mx-auto mt-7 inline-flex min-h-12 w-full max-w-[280px] items-center justify-center rounded-full bg-[#F4C64D] px-8 py-3 text-base font-semibold text-[#0C192B] transition-colors hover:bg-[#FFD878] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            Entrar
          </a>
        </div>
      </section>
      <section id="menu" tabIndex={-1} className="flex min-h-screen min-h-[100dvh] flex-col bg-[#0C192B] pb-[calc(120px+env(safe-area-inset-bottom))] text-white" aria-label="Menu do Fora da Pauta">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <header className="mb-5">
          <h1 className="w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></h1>
          <p className="mt-3 max-w-[340px] text-base font-semibold leading-snug text-balance text-slate-200">Enquanto muitos se deixam influenciar, nós queremos saber o porquê.</p>
        </header>

        <section aria-label="Iniciativa principal">
          <Link href="/politicos" className="flex min-h-20 items-center gap-4 rounded-xl border border-[#F4C64D]/65 bg-[#14253A] px-4 py-4 transition-colors hover:bg-[#1C3148] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            <svg viewBox="0 0 24 24" className="h-8 w-8 shrink-0 text-[#F4C64D]" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 5v2"/></svg>
            <span className="min-w-0 flex-1">
              <span className="block text-xl font-bold text-[#F4C64D]">Políticos</span>
              <span className="mt-1 block text-sm leading-5 text-slate-200">Fiscalize seus representantes e o uso do dinheiro público.</span>
            </span>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-[#F4C64D]"><path d="m9 18 6-6-6-6"/></svg>
          </Link>
        </section>

        <Link href="/demais-conteudos" className="mx-auto mt-2 flex min-h-11 w-fit items-center px-3 text-sm text-slate-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">Dê mais conteúdos</Link>
        <CanalAvisos modo="instalacao" previa={process.env.VERCEL_ENV !== "production"} />
      </div>
      <RodapeEcossistema base=""/>
      </section>
    </div>
  );
}
