import Link from "next/link";
import {HomeQr} from "@/components/HomeQr";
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
    <section id="menu" className="flex flex-col min-h-screen min-h-[100dvh] bg-[#0E1A29] text-white pb-[calc(1.5rem+env(safe-area-inset-bottom))]" aria-label="Menu do Fora da Pauta">
      <div className="mx-auto w-full max-w-xl px-4 sm:px-6">
        <header className="flex justify-center pt-5 pb-8 sm:pt-8 sm:pb-10">
          <h1 className="w-full max-w-[340px]"><LogoForaDaPauta className="block w-full h-auto"/></h1>
        </header>
        <nav className="grid grid-cols-2 gap-3 [&>*:only-child]:col-span-2" aria-label="Iniciativas">
          {iniciativas.filter(item => item.href !== null && item.nome !== "Políticos").map(({nome,href,desenho}) => {
            const conteudo = <><svg viewBox="0 0 24 24" className="h-8 w-8 sm:h-10 sm:w-10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{desenho}</svg><span className="text-lg font-bold sm:text-2xl">{nome}</span></>;
            return href ? <Link key={nome} href={href} className={cartao+" hover:bg-[#22364C] focus-visible:outline focus-visible:outline-[#F4C64D]"}>{conteudo}</Link> : <div key={nome} className={cartao} aria-disabled="true" title="Em preparação">{conteudo}</div>;
          })}
        </nav>
        <Link href="/espaco-de-escuta" className="mt-4 flex flex-col items-center justify-center gap-1 rounded-xl border border-[#536579] px-4 py-3 text-center hover:bg-[#18283A] focus-visible:outline focus-visible:outline-[#F4C64D]"><span className="inline-flex w-fit flex-col items-center justify-center gap-1.5 font-semibold"><svg viewBox="4 0 16 24" width="20" height="30" className="shrink-0" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 4-3 4-4 7s-1 5-4 5a3 3 0 0 1-3-3M9 8a3 3 0 0 1 6 0c0 2-2 3-3 4M9 12v2"/></svg><span>Espaço de escuta</span></span><span className="text-sm text-slate-300">Queremos ouvir você.</span></Link>
        <div className="text-center [&_button]:!text-[#F4C64D]"><InstalarAplicativo tema="escuro" /></div>
      </div>
      <footer className="mt-auto pt-8"><HomeQr/></footer>
    </section>
  );
}
