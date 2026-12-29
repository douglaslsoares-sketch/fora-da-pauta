import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import { InstalarAplicativo } from "@/components/InstalarAplicativo";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";
import CanalAvisos from "@/components/CanalAvisos";

const educacao = [
  { nome: "Editoriais", href: "/editoriais", descricao: "Análise e contexto.",
    desenho: <><path d="m3 3 14 4 4 10-4 4-10-4L3 3Zm0 0 9 9m3 5 5-5"/><circle cx="12" cy="12" r="2"/></> },
  { nome: "Mentiras!", href: "/mentira", descricao: "Fatos e evidências.",
    desenho: <><path d="M12 3v12" stroke="#EF4444" strokeWidth="3"/><circle cx="12" cy="20" r="1.6" fill="#EF4444" stroke="none"/></> },
];

export default function DemaisConteudos() {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#0C192B] pb-[120px] text-white">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <Link href="/#menu" className="inline-block w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></Link>
        <h1 className="mt-6 text-xl font-bold text-[#F4C64D]">Demais conteúdos</h1>
        <nav aria-label="Conteúdos educativos" className="mt-3 grid grid-cols-2 gap-2.5">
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
        <Link href="/por-que-estamos-aqui" className="mx-auto mt-1 flex min-h-11 w-fit items-center justify-center text-sm text-slate-200 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">O que é o Fora da Pauta?</Link>

        <div className="mt-2 space-y-3 border-t border-[#344760] pt-5">
          <div className="text-center [&>div]:mt-0 [&_button]:!text-[#F4C64D]"><InstalarAplicativo tema="escuro" comAvisos /></div>
          <CanalAvisos modo="instalacao" previa={process.env.VERCEL_ENV === "preview"} />
          <Link href="/loja" className="flex min-h-11 items-center justify-center rounded-lg text-sm font-semibold text-[#F4C64D] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">Quero apoiar</Link>
        </div>

        <Link href="/#menu" className="mt-6 block text-center text-sm text-slate-200 underline underline-offset-4">Voltar ao início</Link>
      </div>
      <RodapeEcossistema base=""/>
    </main>
  );
}
