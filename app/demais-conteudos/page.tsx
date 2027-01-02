import Link from "next/link";
import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";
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
  const conteudos = [...publicacoes, ...investigacoes, ...consultas];
  const parcial = editoriais.status === "rejected" || contrapontos.status === "rejected";

  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#0C192B] pb-[120px] text-white">
      <div className="mx-auto w-full max-w-xl px-5 pt-6 sm:px-8 sm:pt-9">
        <Link href="/#menu" className="inline-block w-full max-w-[320px]"><LogoForaDaPauta className="block h-auto w-full" /></Link>
        <h1 className="sr-only">Demais conteúdos</h1>
        {parcial && <p role="status" className="mt-2 text-sm text-slate-300">Algumas publicações estão temporariamente indisponíveis. Tente novamente mais tarde.</p>}
        <section aria-label="Demais conteúdos" className="mt-6">
          <ul className="divide-y divide-[#344760] border-y border-[#344760]">
            <li>
              <Link href={apresentacao.href} className="flex min-h-12 w-full items-center py-3 text-slate-200 hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">{apresentacao.nome}</Link>
            </li>
            <li>
              <details className="group">
                <summary id="quem-sustenta-a-midia-titulo" className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-slate-200 hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D] [&::-webkit-details-marker]:hidden">
                  <span>Quem sustenta a mídia?</span>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180"><path d="m6 9 6 6 6-6"/></svg>
                </summary>
                <article id="quem-sustenta-a-midia" data-publicacao-texto aria-labelledby="quem-sustenta-a-midia-titulo" className="space-y-4 pb-5 text-base leading-relaxed text-slate-200">
                  <PublicacaoAudioButton rootId="quem-sustenta-a-midia" titulo="Quem sustenta a mídia?" rotulo="Ouvir publicação"/>
                  <p>Toda mídia precisa de recursos para existir. A questão é: de onde vêm esses recursos e a quais interesses ela deve servir?</p>
                  <p>A mídia comercial é sustentada, em grande parte, por anunciantes e grupos econômicos.</p>
                  <p>O Fora da Pauta propõe outro caminho: ser uma mídia de interesse social, sustentada pela própria sociedade.</p>
                  <p>Não queremos vender produtos, publicidade ou opiniões. Queremos produzir conhecimento, estimular a reflexão e contribuir para a educação cidadã.</p>
                  <p>Para isso, precisamos de pessoas que compreendam a importância de uma mídia independente e decidam, livre e espontaneamente, contribuir para sua existência.</p>
                  <p className="font-bold text-white">A contribuição deve ser anônima. Não queremos saber quem contribuiu ou deixou de contribuir. Todos merecem o mesmo respeito e o mesmo acesso ao conhecimento.</p>
                  <p>Quanto mais pessoas nos sustentarem, menor será nossa dependência de cada uma delas.</p>
                  <p className="font-bold text-white">Não queremos consumidores. Queremos cidadãos comprometidos com a construção de uma sociedade mais consciente.</p>
                  <p>O Fora da Pauta não pertence a quem o financia. Está a serviço da sociedade.</p>
                  <p className="text-lg font-bold text-[#F4C64D]">Financiado pela sociedade. A serviço da sociedade.</p>
                  <div data-editorial-ignore>
                    <Link href="/loja" className="block rounded-xl bg-[#F4C64D] px-5 py-4 text-center font-bold text-[#0C192B]">Ajude a sustentar uma mídia independente</Link>
                  </div>
                </article>
              </details>
            </li>
            {conteudos.map(({ nome, href }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-12 w-full items-center py-3 text-slate-200 hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">{nome}</Link>
              </li>
            ))}
          </ul>
        </section>
        <Link href="/#menu" className="mt-6 block text-center text-sm text-slate-200 underline underline-offset-4">Voltar ao início</Link>
      </div>
      <RodapeEcossistema base=""/>
    </main>
  );
}
