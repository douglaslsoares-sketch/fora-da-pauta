import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import { InstalarAplicativo } from "@/components/InstalarAplicativo";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";
import CanalAvisos from "@/components/CanalAvisos";

export const descricaoInstitucional = "Iniciativa de comunicação que busca contribuir para a construção de uma convivência social mais positiva.";

const educacao = [
  { nome: "Editoriais", href: "/editoriais", descricao: "Análise e contexto.",
    desenho: <><path d="m3 3 14 4 4 10-4 4-10-4L3 3Zm0 0 9 9m3 5 5-5"/><circle cx="12" cy="12" r="2"/></> },
  { nome: "Mentiras!", href: "/mentira", descricao: "Fatos e evidências.",
    desenho: <><path d="M12 3v12" stroke="#EF4444" strokeWidth="3"/><circle cx="12" cy="20" r="1.6" fill="#EF4444" stroke="none"/></> },
];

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
          <div className="mt-8 space-y-3 sm:mt-10">
            <p className="text-2xl font-bold leading-tight text-balance sm:text-3xl">Se a pauta é vender, estamos fora dela.</p>
            <p className="text-xl font-semibold leading-relaxed">Nosso propósito é educar.</p>
            <p className="text-lg font-semibold text-[#F4C64D]">Educação cidadã contínua.</p>
          </div>
          <div className="mx-auto mt-8 max-w-xs border-t border-[#F4C64D] pt-5 text-base leading-relaxed sm:mt-10">
            <p>Conhecer é importante.</p>
            <p>Entender é fundamental.</p>
            <p className="font-semibold">Agir é necessário.</p>
          </div>
          <a href="#menu" className="mx-auto mt-7 inline-flex min-h-12 w-full max-w-[280px] items-center justify-center rounded-full bg-[#F4C64D] px-8 py-3 text-base font-semibold text-[#0C192B] transition-colors hover:bg-[#FFD878] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            Entrar
          </a>
          <p className="mt-4 text-sm text-slate-300">foradapauta.org</p>
        </div>
      </section>
      <section id="menu" tabIndex={-1} className="flex min-h-screen min-h-[100dvh] flex-col bg-[#0C192B] pb-[calc(120px+env(safe-area-inset-bottom))] text-white" aria-label="Menu do Fora da Pauta">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <header className="mb-5">
          <h1 className="w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></h1>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-200 sm:text-base">{descricaoInstitucional}</p>
        </header>

        <section aria-labelledby="titulo-iniciativa" className="space-y-3 border-t border-[#344760] pt-5">
          <h2 id="titulo-iniciativa" className="text-lg font-semibold text-white">Nossa iniciativa</h2>
          <p className="text-[15px] leading-relaxed text-slate-200">É na política que são tomadas decisões que afetam a vida de toda a sociedade. Por isso criamos o Políticos.</p>
          <Link href="/politicos" className="flex min-h-20 items-center gap-4 rounded-xl border border-[#F4C64D]/65 bg-[#14253A] px-4 py-4 transition-colors hover:bg-[#1C3148] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            <svg viewBox="0 0 24 24" className="h-8 w-8 shrink-0 text-[#F4C64D]" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 5v2"/></svg>
            <span className="min-w-0 flex-1">
              <span className="block text-xl font-bold text-[#F4C64D]">Políticos</span>
              <span className="mt-1 block text-sm leading-5 text-slate-200">Acompanhe seus representantes e o dinheiro público.</span>
            </span>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-[#F4C64D]"><path d="m9 18 6-6-6-6"/></svg>
          </Link>
        </section>

        <section aria-labelledby="titulo-educacao" className="mt-6 space-y-3 border-t border-[#344760] pt-5">
          <h2 id="titulo-educacao" className="text-lg font-semibold text-white">Educação cidadã contínua</h2>
          <nav aria-label="Conteúdos educativos" className="grid grid-cols-2 gap-2.5">
            {educacao.map(({ nome, href, descricao, desenho }) => (
              <Link key={href} href={href} className="min-w-0 rounded-xl border border-[#344760] bg-[#14253A] px-3 py-3 transition-colors hover:border-[#F4C64D] hover:bg-[#1C3148] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
                <span className="flex items-center gap-2">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#F4C64D]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{desenho}</svg>
                  <span className="text-base font-semibold text-white">{nome}</span>
                </span>
                <span className="mt-1.5 block text-sm leading-5 text-slate-300">{descricao}</span>
              </Link>
            ))}
          </nav>
        </section>

        <div className="mt-6 space-y-3 border-t border-[#344760] pt-5">
          <CanalAvisos previa={process.env.VERCEL_ENV === "preview"} />
          <Link href="/loja" className="flex min-h-11 items-center justify-center rounded-lg text-sm font-semibold text-[#F4C64D] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">Quero apoiar</Link>
        </div>
        <div className="text-center [&_button]:!text-[#F4C64D]"><InstalarAplicativo tema="escuro" /></div>
        <Link href="/por-que-estamos-aqui" className="mx-auto mt-2 flex min-h-11 w-fit items-center justify-center text-sm text-slate-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">O que é o Fora da Pauta?</Link>
      </div>
      <RodapeEcossistema base=""/>
      </section>
    </div>
  );
}
