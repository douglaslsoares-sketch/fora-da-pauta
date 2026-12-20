import Link from "next/link";
import {RodapeEcossistema} from "@/components/RodapeEcossistema";
import { InstalarAplicativo } from "@/components/InstalarAplicativo";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";


const iniciativas = [
  { nome: "Políticos", href: "/politicos", desenho: <><path d="M2 12s3.6-8 10-8 10 8 10 8-3.6 8-10 8S2 12 2 12Z"/><circle cx="12" cy="12" r="3.5"/></> },
  { nome: "Editoriais", href: "/editoriais", desenho: <><path d="m3 3 14 4 4 10-4 4-10-4L3 3Zm0 0 9 9m3 5 5-5"/><circle cx="12" cy="12" r="2"/></> },
  { nome: "Mentira!", href: "/mentira", desenho: <><path d="M12 3v12" stroke="#EF4444" strokeWidth="3"/><circle cx="12" cy="20" r="1.6" fill="#EF4444" stroke="none"/></> },
  { nome: "Curtas", href: null, desenho: <><circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4Z" fill="currentColor"/></> },
  { nome: "Enquetes", href: null, desenho: <><rect x="3" y="11" width="4" height="10" rx="1" fill="currentColor"/><rect x="10" y="3" width="4" height="18" rx="1" fill="currentColor"/><rect x="17" y="7" width="4" height="14" rx="1" fill="currentColor"/></> },
];
const cartao = "flex min-h-[100px] flex-col items-center justify-center gap-3 rounded-2xl bg-[#18283A] px-2 py-5 text-center text-white sm:min-h-[140px]";
export function MenuPrincipal() {
  return (
    <section id="menu" tabIndex={-1} className="flex flex-col min-h-screen min-h-[100dvh] bg-[#0E1A29] text-white pb-[calc(120px+env(safe-area-inset-bottom))]" aria-label="Menu do Fora da Pauta">
      <div className="mx-auto w-full max-w-xl px-4 sm:px-6">
        <header className="flex justify-center pt-5 pb-8 sm:pt-8 sm:pb-10">
          <h1 className="w-full max-w-[340px]"><LogoForaDaPauta className="block w-full h-auto"/></h1>
        </header>
        <div className="mb-6 space-y-3 text-center"><p className="text-base font-semibold">Conhecer é importante.<br/>Entender é fundamental.</p><p className="text-lg font-bold">O que existe por trás das notícias que chegam até nós?</p><p className="text-sm text-slate-300">Um projeto de combate à desinformação, de conscientização crítica e de participação da sociedade.</p></div>
        <Link href="/por-que-estamos-aqui" className="mb-5 block rounded-xl border border-[#536579] px-4 py-3 text-center font-semibold text-[#F4C64D] hover:bg-[#18283A] focus-visible:outline focus-visible:outline-[#F4C64D]">O que nos levou a criar o Fora da Pauta?</Link>
        <nav className="grid grid-cols-2 gap-3 [&>*:only-child]:col-span-2" aria-label="Iniciativas">
          {iniciativas.filter(item => item.href !== null && item.nome !== "Políticos").map(({nome,href,desenho}) => {
            const conteudo = <><svg viewBox="0 0 24 24" className="h-8 w-8 sm:h-10 sm:w-10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{desenho}</svg><span className="text-lg font-bold sm:text-2xl">{nome}</span></>;
            return href ? <Link key={nome} href={href} className={cartao+" hover:bg-[#22364C] focus-visible:outline focus-visible:outline-[#F4C64D]"}>{conteudo}</Link> : <div key={nome} className={cartao} aria-disabled="true" title="Em preparação">{conteudo}</div>;
          })}
        </nav>
        <Link href="/espaco-de-escuta" className="mt-4 flex flex-col items-center justify-center gap-1 rounded-xl border border-[#536579] px-4 py-3 text-center hover:bg-[#18283A] focus-visible:outline focus-visible:outline-[#F4C64D]"><span className="inline-flex w-fit flex-col items-center justify-center gap-1.5 font-semibold"><svg viewBox="0 0 24 24" width="30" height="30" className="shrink-0" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg><span>Espaço de fala</span></span><span className="text-sm text-slate-300">Diga o que você pensa.</span></Link>
        <div className="mt-5 space-y-3 border-t border-white/20 pt-5 text-center"><p className="text-sm">Receba avisos de novas publicações.</p><a href="https://whatsapp.com/channel/0029VbDnV1V8aKvH9yaMRY13" target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-[#15803D] p-3 font-bold text-white">Receber avisos</a><Link href="/loja" className="block rounded-xl border border-[#536579] p-3 font-semibold">Quero apoiar</Link></div>
        <div className="text-center [&_button]:!text-[#F4C64D]"><InstalarAplicativo tema="escuro" /></div>
      </div>
      <RodapeEcossistema base=""/>
    </section>
  );
}
