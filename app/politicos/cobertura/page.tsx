import Link from "next/link";
import type { Metadata } from "next";
import resumo from "@/data/eleicoes/gerado/resumo-fiscalizacao.json";
import { UNIDADES_FEDERATIVAS } from "@/lib/eleicoes/fontes-estaduais";

export const metadata: Metadata = {
  title: "Cobertura de fiscalização | Políticos",
  description: "O que já está documentado no Fora da Pauta: registros parlamentares, lacunas e fontes oficiais.",
};
const grupos = [
  ["deputado-federal", "Deputados federais"],
  ["senador", "Senadores"],
  ["deputado-estadual", "Deputados estaduais"],
  ["deputado-distrital", "Deputados distritais"],
] as const;
const n = (v: number) => v.toLocaleString("pt-BR");
const data = (v: string | null) => v ? v.split("-").reverse().join("/") : "Não informada";
const fontes = [
  ["Câmara dos Deputados — pesquisa de parlamentares", "https://www.camara.leg.br/deputados/quem-sao"],
  ["Senado Federal — votações nominais", "https://www12.senado.leg.br/dados-abertos/legislativo/plenario/votacoes-nominais"],
  ["Diário Oficial da União — atos governamentais", "https://www.gov.br/pt-br/servicos/acessar-o-diario-oficial-da-uniao"],
  ["Assembleia do Paraná — documentação de dados abertos", "https://transparencia.assembleia.pr.leg.br/servicos/dados-abertos"],
  ["Câmara Legislativa do DF — dados abertos", "https://dados.cl.df.gov.br/"],
] as const;

export default function CoberturaFiscalizacao() {
  return (
    <main className="bg-[#0C192B] px-5 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Link href="/politicos" className="inline-flex min-h-11 items-center text-sm font-medium text-[#F4C64D] underline">Voltar para Políticos</Link>
        <header className="mb-6">
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Cobertura de fiscalização</h1>
          <p className="mt-3 text-slate-200">Saiba quais informações já estão documentadas e o que ainda precisa ser ampliado. A ausência de registros nesta iniciativa não é prova de ausência de atuação política.</p>
          <p className="mt-3 text-sm text-slate-400">Retrato do inventário em {data(resumo.dataAuditoria)}. A consulta de cada ficha pode conter registros acrescentados depois deste recorte.</p>
        </header>
        <section aria-labelledby="cobertura-geral" className="rounded-2xl border border-[#344760] bg-[#14253A] p-5">
          <h2 id="cobertura-geral" className="text-xl font-bold">Pessoas eleitas em 2026</h2>
          <p className="mt-3 text-4xl font-bold tabular-nums text-[#F4C64D]">{n(resumo.comAtuacao)}<span className="text-xl text-slate-200"> de {n(resumo.eleitos)}</span></p>
          <p className="mt-1 text-sm text-slate-300">Com pelo menos um registro de votação ou proposição, inclusive de mandatos anteriores. Não indica posse, mandato atual, produtividade ou presença.</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#344760] pt-4">
            <div><dt className="text-sm text-slate-300">Registros de votação</dt><dd className="text-2xl font-bold">{n(resumo.totalVotos)}</dd></div>
            <div><dt className="text-sm text-slate-300">Registros de proposição</dt><dd className="text-2xl font-bold">{n(resumo.totalProposicoes)}</dd></div>
          </dl>
          <p className="mt-3 text-sm text-slate-300">As contagens são de registros por pessoa, não de votações ou projetos únicos em todo o país. Alguns campos, como voto individual ou ementa, podem estar ausentes.</p>
        </section>
        <section className="mt-8" aria-labelledby="por-cargo">
          <h2 id="por-cargo" className="text-xl font-bold">Cobertura por cargo disputado</h2>
          <p className="mt-2 text-sm text-slate-300">Pessoas com pelo menos um registro; não significa cobertura completa.</p>
          <div className="mt-4 space-y-5">
            {grupos.map(([cargo, titulo]) => {
              const g = resumo.porCargo[cargo];
              return <div key={cargo}>
                <div className="flex items-baseline justify-between gap-2"><h3 className="font-semibold">{titulo}</h3><span className="shrink-0 text-sm tabular-nums text-[#F4C64D]">{n(g.comRegistros)} de {n(g.total)}</span></div>
                <progress className="mt-2 block h-2 w-full accent-[#F4C64D]" value={g.comRegistros} max={g.total} aria-label={`Cobertura: ${titulo}`}/>
                <p className="mt-1 text-sm text-slate-300">{n(g.comVotos)} com registros de votação · {n(g.comProposicoes)} com proposições</p>
              </div>;
            })}
          </div>
          <p className="mt-5 rounded-lg bg-[#14253A] p-4 text-sm text-slate-200">A fiscalização de presidente e governadores requer documentos próprios do Executivo: atos, despesas, contratos, execução e resultados de políticas públicas. Votos e proposições legislativas não medem essa atuação.</p>
        </section>
        <section className="mt-8 rounded-xl border border-[#344760] bg-[#14253A] p-4">
          <h2 className="text-xl font-bold">Políticos municipais</h2>
          <p className="mt-2 text-sm text-slate-300">Piloto municipal integrado à busca e à lista de políticos seguidos, com registros distintos das candidaturas de 2026: Londrina, com prefeito e vice identificados pelo gabinete em 16/12/2026 e 19 vereadores da lista de exercício de 31/12/2026. Fichas individuais incluem as contagens de proposições de 2026 e links oficiais para votações, presenças e despesas. Votos estruturados, pagamentos individuais, histórico de suplência e demais municípios ainda precisam de integração.</p>
          <Link href="/politicos/municipais" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Consultar piloto municipal</Link>
        </section>
        <section className="mt-8 rounded-xl border border-[#344760] bg-[#14253A] p-4">
          <h2 className="text-xl font-bold">Fiscalização do dinheiro público</h2>
          <p className="mt-2 text-sm text-slate-300">Consulta nacional de emendas federais por município, com detalhamento das linhas validadas, vínculos a recebedores, convênios, parcerias e movimentação financeira quando localizada. Londrina tem análise adicional de documentos e medições. Outras transferências federais, orçamentos estaduais e municipais, e a comprovação de entrega precisam ser ampliados.</p>
          <Link href="/politicos/dinheiro-publico" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Consultar aprofundamento de Londrina</Link>
          <Link href="/politicos/dinheiro-publico/brasil" className="block min-h-11 pt-2 text-sm font-semibold text-[#F4C64D] underline">Consultar municípios do Brasil</Link>
        </section>
        <section aria-labelledby="fontes" className="mt-8">
          <h2 id="fontes" className="text-xl font-bold">Consulte também as fontes oficiais</h2>
          <p className="mt-2 text-sm text-slate-300">Esses diretórios institucionais podem conter informações ainda não incorporadas ao Políticos.</p>
          <ul className="mt-3 divide-y divide-[#344760]">
            {fontes.map(([titulo,url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="block py-3 text-[#F4C64D] underline">{titulo}</a></li>)}
          </ul>
          <details className="mt-4 rounded-xl border border-[#344760] p-4">
            <summary className="cursor-pointer font-semibold text-[#F4C64D]">Portais legislativos das 27 unidades federativas</summary>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[...UNIDADES_FEDERATIVAS].sort((a,b)=>a.estado.localeCompare(b.estado,"pt-BR")).map(u=><li key={u.uf}><a href={u.portal} target="_blank" rel="noopener noreferrer" className="text-slate-100 underline">{u.estado} ({u.uf})</a></li>)}
            </ul>
          </details>
        </section>
        <p className="mt-8 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
      </div>
    </main>
  );
}
