import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import { InstalarAplicativo } from "@/components/InstalarAplicativo";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

export const descricaoInstitucional = "Iniciativa de comunicação que busca contribuir para a construção de uma convivência social mais positiva.";

const iniciativas = [
  { nome: "Políticos", href: "/politicos", descricao: "Trajetória, atuação e conduta pública.", destaque: true,
    desenho: <><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 5v2"/></> },
  { nome: "Editoriais", href: "/editoriais", descricao: "Análises e contexto.", destaque: false,
    desenho: <><path d="m3 3 14 4 4 10-4 4-10-4L3 3Zm0 0 9 9m3 5 5-5"/><circle cx="12" cy="12" r="2"/></> },
  { nome: "Mentiras!", href: "/mentira", descricao: "Alegações e evidências.", destaque: false,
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

        <nav className="grid gap-2.5" aria-label="Iniciativas">
          {iniciativas.map(({ nome, href, descricao, desenho, destaque }) => (
            <Link key={href} href={href} className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors hover:border-[#F4C64D] hover:bg-[#1C3148] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D] ${destaque ? "border-[#75623D] bg-[#14253A]" : "border-[#344760] bg-[#14253A]"}`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-[#F4C64D]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{desenho}</svg>
              <span className="min-w-0 flex-1">
                <span className={`block text-base font-semibold ${destaque ? "text-[#F4C64D]" : "text-white"}`}>{nome}</span>
                {descricao && <span className="mt-0.5 block text-sm leading-5 text-slate-300">{descricao}</span>}
              </span>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-slate-300"><path d="m9 18 6-6-6-6"/></svg>
            </Link>
          ))}
        </nav>


        <div className="mt-6 space-y-3 border-t border-[#344760] pt-5">
          <p className="text-sm text-slate-200">Receba avisos de novas publicações.</p>
          <a href="https://whatsapp.com/channel/0029VbDnV1V8aKvH9yaMRY13" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center rounded-xl bg-[#15803D] px-4 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">Receber avisos</a>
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
