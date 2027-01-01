import type { Metadata } from "next";
import Link from "next/link";
import { PaginaPoliticos } from "@/components/PaginaPoliticos";
import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";
import { ConsultaMunicipais } from "./ConsultaMunicipais";
import {municipios,dataMunicipal} from "@/lib/politicos/municipais";
export const metadata: Metadata = { title: "Políticos municipais — Londrina | Políticos", description: "Consulta piloto de representantes municipais, com composição, atividade parlamentar, fontes oficiais e limites de cobertura." };
export default function Municipais() {
  const cidade=municipios[0];
  return <PaginaPoliticos titulo="Políticos municipais">
    <ConsultaMunicipais>
    <details className="mt-6 rounded-xl border border-[#344760] p-4">
      <summary className="cursor-pointer font-semibold text-[#F4C64D]">Sobre os dados da consulta</summary>
    <div className="mt-3" id="texto-municipais" data-publicacao-texto>
      <h2 className="text-xl font-semibold text-[#F4C64D]">Londrina (PR) · consulta piloto</h2>
      <p className="mt-2 leading-relaxed text-slate-200">Consulte o prefeito, o vice-prefeito e os 19 vereadores que constavam como em exercício na Câmara em {dataMunicipal(cidade.composicaoCamaraReferencia)}. A identificação do Executivo tem como referência o gabinete municipal de 16/12/2026. Cada ficha diferencia a legenda da eleição de 2024 da registrada na Câmara e apresenta os registros legislativos disponíveis de 2026.</p>
      <p className="mt-2 text-sm text-slate-300">Consulta em {dataMunicipal(cidade.consultaEm)}. Mudanças de mandato posteriores à data de referência ainda precisam ser confirmadas; histórico de suplências, votos individuais estruturados, valores efetivamente pagos e demais municípios ainda não estão integralmente incorporados.</p>
    </div>
    <div className="mt-3"><PublicacaoAudioButton rootId="texto-municipais" titulo="Políticos municipais — consulta piloto" rotulo="Ouvir resumo da consulta"/></div>
    </details>
    <nav aria-label="Fiscalização" className="mt-6 divide-y divide-[#344760] border-y border-[#344760]">
      <Link className="block min-h-11 py-3 text-[#F4C64D] underline" href="/politicos/municipais/despesas">Despesas e transparência da Câmara de Londrina</Link>
      <Link className="block min-h-11 py-3 text-[#F4C64D] underline" href="/politicos/dinheiro-publico">Rastrear dinheiro público em Londrina</Link>
      <Link className="block min-h-11 py-3 text-[#F4C64D] underline" href="/politicos/investigacoes">Investigações especiais</Link>
    </nav>
    </ConsultaMunicipais>
  </PaginaPoliticos>;
}
