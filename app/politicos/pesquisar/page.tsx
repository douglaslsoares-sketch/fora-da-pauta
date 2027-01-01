import type { Metadata } from "next";
import Link from "next/link";
import { CandidateSelector } from "@/components/CandidateSelector";
import { PaginaPoliticos } from "@/components/PaginaPoliticos";
export const metadata: Metadata = { title: "Pesquisar políticos | Políticos" };
export default function PesquisarPoliticos() {
  return <PaginaPoliticos titulo="Pesquisar políticos">
    <p className="mb-5 text-base leading-7 text-slate-200">Escolha um estado ou cargo, ou pesquise pelo nome, partido ou número. Os resultados incluem candidaturas de 2026, não apenas pessoas eleitas, e representantes municipais de Londrina (PR).</p>
    <p className="mb-4 text-sm leading-5 text-slate-300">A cobertura municipal ainda é parcial. <Link href="/politicos/municipais" className="font-semibold text-[#F4C64D] underline underline-offset-4">Consultar políticos municipais (piloto Londrina).</Link></p>
    <div className="rounded-2xl bg-white p-4 text-slate-900 sm:p-6">
      <CandidateSelector resultBasePath="/politicos" />
    </div>
  </PaginaPoliticos>;
}
