import type { Metadata } from "next";
import { CandidateSelector } from "@/components/CandidateSelector";
import { PaginaPoliticos } from "@/components/PaginaPoliticos";
export const metadata: Metadata = { title: "Pesquisar políticos | Políticos" };
export default function PesquisarPoliticos() {
  return <PaginaPoliticos titulo="Pesquisar políticos">
    <p className="mb-5 text-base leading-7 text-slate-200">Escolha um estado ou cargo, ou pesquise pelo nome, partido ou número. Os resultados incluem candidaturas de 2026, não apenas pessoas eleitas.</p>
    <p className="mb-4 text-sm leading-5 text-slate-300">Prefeitos, vice-prefeitos e vereadores ainda não estão incluídos na pesquisa.</p>
    <div className="rounded-2xl bg-white p-4 text-slate-900 sm:p-6">
      <CandidateSelector resultBasePath="/politicos" />
    </div>
  </PaginaPoliticos>;
}
