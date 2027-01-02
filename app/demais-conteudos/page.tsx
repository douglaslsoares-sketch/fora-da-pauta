import Link from "next/link";
import { RodapeEcossistema } from "@/components/RodapeEcossistema";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";
import { listarPublicados } from "@/app/editoriais/acervo";
import { listarContrapontos } from "@/lib/contrapontoPublicacao";
import { baseInvestigacoes, casos } from "@/lib/politicos/investigacoes-especiais";

export const dynamic = "force-dynamic";

const apresentacao = { nome: "O que é o Fora da Pauta?", href: "/por-que-estamos-aqui" };
const consultas = [
  { nome: "Rastreamento do dinheiro público", href: "/politicos/dinheiro-publico/brasil" },
  { nome: "Fiscalização dos canais de atendimento", href: "/politicos/canais-atendimento" },
  { nome: "Pesquisar investigações", href: "/politicos/investigacoes" },
  { nome: "Representantes que sigo", href: "/politicos/acompanhados" },
  { nome: "Representantes de Londrina", href: "/politicos/municipais" },
  { nome: "Cobertura da consulta", href: "/politicos/cobertura" },
  { nome: "Dê sua opinião", href: "/politicos/avaliar" },
];

export default async function DemaisConteudos() {
  const [editoriais, contrapontos] = await Promise.allSettled([listarPublicados(), listarContrapontos()]);
  const publicacoes = [
    ...(editoriais.status === "fulfilled" ? editoriais.value.map(a => ({
      nome: a.titulo, href: "/editoriais/" + encodeURIComponent(a.slug), data: a.publicadoEm,
    })) : []),
    ...(contrapontos.status === "fulfilled" ? contrapontos.value.map(a => ({
      nome: a.titulo, href: "/mentira/" + encodeURIComponent(a.id), data: a.publicado_em,
    })) : []),
  ].sort((a,b) => (Date.parse(b.data) || 0) - (Date.parse(a.data) || 0) || a.href.localeCompare(b.href));
  const investigacoes = casos.map(c => ({ nome: c.titulo, href: baseInvestigacoes + "/" + encodeURIComponent(c.slug) }));
  const conteudos = [apresentacao, ...publicacoes, ...investigacoes, ...consultas];
  const parcial = editoriais.status === "rejected" || contrapontos.status === "rejected";

  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#0C192B] pb-[120px] text-white">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <Link href="/#menu" className="inline-block w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></Link>
        <h1 className="sr-only">Demais conteúdos</h1>
        {parcial && <p role="status" className="mt-2 text-sm text-slate-300">Algumas publicações estão temporariamente indisponíveis. Tente novamente mais tarde.</p>}
        <nav aria-label="Demais conteúdos" className="mt-6">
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
