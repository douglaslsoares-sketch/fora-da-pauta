import type { Metadata } from "next";
import Link from "next/link";
import { PaginaPoliticos } from "@/components/PaginaPoliticos";
import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";
import { ConsultaMunicipais } from "./ConsultaMunicipais";
export const metadata: Metadata = { title: "Políticos municipais — Londrina | Políticos", description: "Consulta piloto de representantes municipais, com datas, fontes oficiais e limites de cobertura." };
export default function Municipais() {
  return <PaginaPoliticos titulo="Políticos municipais">
    <div id="texto-municipais" data-publicacao-texto>
      <h2 className="text-xl font-semibold text-[#F4C64D]">Londrina (PR) · consulta piloto</h2>
      <p className="mt-2 leading-relaxed text-slate-200">Conheça os representantes municipais da legislatura 2025–2028. A identificação do Executivo tem como referência o gabinete municipal de 16/12/2026; a lista de vereadores é a da posse de 01/01/2025, não a composição atual da Câmara. Substituições, licenças, mudanças de legenda e atos de mandato ainda precisam de verificação.</p>
      <p className="mt-2 text-sm text-slate-300">Demais municípios, fichas individuais, votações e proposições municipais ainda não integrados. Base distinta das eleições gerais de 2026. Revisão: 01/01/2027.</p>
    </div>
    <div className="mt-3"><PublicacaoAudioButton rootId="texto-municipais" titulo="Políticos municipais — consulta piloto" rotulo="Ouvir resumo da consulta"/></div>
    <ConsultaMunicipais />
    <nav aria-label="Fiscalização" className="mt-6 divide-y divide-[#344760] border-y border-[#344760]">
      <Link className="block min-h-11 py-3 text-[#F4C64D] underline" href="/politicos/dinheiro-publico">Rastrear dinheiro público em Londrina</Link>
      <Link className="block min-h-11 py-3 text-[#F4C64D] underline" href="/politicos/investigacoes">Investigações especiais</Link>
    </nav>
  </PaginaPoliticos>;
}
