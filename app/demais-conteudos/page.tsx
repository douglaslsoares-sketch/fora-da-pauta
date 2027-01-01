import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

const conteudos = [
  { nome: "Conhecer o Fora da Pauta", href: "/por-que-estamos-aqui" },
  { nome: "Editoriais", href: "/editoriais", descricao: "Análises e contexto." },
  { nome: "Mentiras!", href: "/mentira", descricao: "Fatos e evidências." },
];

export default function DemaisConteudos() {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#0C192B] pb-[calc(120px+env(safe-area-inset-bottom))] text-white">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <Link href="/#menu" aria-label="Voltar ao menu do Fora da Pauta" className="inline-block w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></Link>
        <h1 className="mb-3 mt-6 text-xl font-bold text-[#F4C64D]">Demais conteúdos</h1>
        <nav aria-label="Demais conteúdos" className="space-y-2">
          {conteudos.map(({ nome, href, descricao }) => (
            <Link key={href} href={href} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#344760] bg-[#14253A] px-4 py-3 hover:border-[#F4C64D] hover:bg-[#1C3148] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
              <span className="min-w-0">
                <span className="block font-semibold text-white">{nome}</span>
                {descricao && <span className="mt-1 block text-sm text-slate-300">{descricao}</span>}
              </span>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-[#F4C64D]"><path d="m9 18 6-6-6-6"/></svg>
            </Link>
          ))}
        </nav>
        <Link href="/#menu" className="mx-auto mt-5 flex min-h-11 w-fit items-center px-3 text-center text-sm text-slate-200 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">← Voltar</Link>
      </div>
      <RodapeEcossistema base="" />
    </main>
  );
}
