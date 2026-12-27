import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import { InstalarAplicativo } from "@/components/InstalarAplicativo";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

const iniciativas = [
  { nome: "Políticos", href: "/politicos", descricao: "Conheça a trajetória de quem nos representa.", destaque: true,
    desenho: <><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 5v2"/></> },
  { nome: "Editoriais", href: "/editoriais", descricao: null, destaque: false,
    desenho: <><path d="m3 3 14 4 4 10-4 4-10-4L3 3Zm0 0 9 9m3 5 5-5"/><circle cx="12" cy="12" r="2"/></> },
  { nome: "Mentira!", href: "/mentira", descricao: null, destaque: false,
    desenho: <><path d="M12 3v12" stroke="#EF4444" strokeWidth="3"/><circle cx="12" cy="20" r="1.6" fill="#EF4444" stroke="none"/></> },
  { nome: "Espaço de fala", href: "/espaco-de-escuta", descricao: "Diga o que você pensa.", destaque: false,
    desenho: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></> },
];

export function MenuPrincipal() {
  return (
    <section id="menu" tabIndex={-1} className="flex min-h-screen min-h-[100dvh] flex-col bg-[#0C192B] pb-[calc(120px+env(safe-area-inset-bottom))] text-white" aria-label="Menu do Fora da Pauta">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <header className="mb-6">
          <h1 className="w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></h1>
          <p className="mt-5 text-base font-semibold leading-6 text-white">
            Conhecer é importante.<br/>
            Entender é fundamental.<br/>
            <span className="text-[#F4C64D]">Agir é necessário.</span>
          </p>
          <p className="mt-4 text-base font-medium leading-6 text-slate-200">O Brasil é nosso ponto de partida. A humanidade é nosso horizonte.</p>
          <p className="mt-2 text-sm leading-5 text-slate-300">Conhecimento, investigação, participação e ação a serviço da vida.</p>
          <Link href="/por-que-estamos-aqui" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-[#F4C64D] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
            O que é o Fora da Pauta?
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
          </Link>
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
      </div>
      <RodapeEcossistema base=""/>
    </section>
  );
}
