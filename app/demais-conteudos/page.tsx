import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

const conteudos = [
  { nome: "Editoriais", href: "/editoriais" },
  { nome: "Mentiras!", href: "/mentira" },
  { nome: "O que é o Fora da Pauta?", href: "/por-que-estamos-aqui" },
  { nome: "Rastreamento do dinheiro público", href: "/politicos/dinheiro-publico/brasil" },
  { nome: "Investigações especiais", href: "/politicos/investigacoes" },
  { nome: "Representantes que sigo", href: "/politicos/acompanhados" },
  { nome: "Representantes de Londrina", href: "/politicos/municipais" },
  { nome: "Cobertura da consulta", href: "/politicos/cobertura" },
  { nome: "Dê sua opinião", href: "/politicos/avaliar" },
];

export default function DemaisConteudos() {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#0C192B] pb-[120px] text-white">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <Link href="/#menu" className="inline-block w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></Link>
        <h1 className="mt-6 text-xl font-bold text-[#F4C64D]">Demais conteúdos</h1>
        <nav aria-label="Demais conteúdos" className="mt-3">
          <ul className="divide-y divide-[#344760] border-y border-[#344760]">
            {conteudos.map(({ nome, href }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-12 w-full items-center py-3 text-slate-200 hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">{nome}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/#menu" className="mt-6 block text-center text-sm text-slate-200 underline underline-offset-4">Voltar ao início</Link>
      </div>
      <RodapeEcossistema base=""/>
    </main>
  );
}
