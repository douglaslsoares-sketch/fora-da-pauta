import type {Metadata} from "next";
import Link from "next/link";
import {ConsultaTerritorio} from "./ConsultaTerritorio";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import {montarIndiceTerritorio} from "@/lib/eleicoes/indice-territorio";

export const metadata:Metadata={
  title:"Rastreamento do dinheiro público",
  description:"Rastreie emendas federais por município, autoria, recebedores, instrumentos e movimentação financeira publicada."
};

export default function EmendasBrasil(){
  return <PaginaPoliticos titulo="Rastreamento do dinheiro público" largura="ampla">
    <p className="text-center text-sm text-slate-300">Emendas federais · cobertura parcial.</p>
    <ConsultaTerritorio indice={montarIndiceTerritorio()}/>
    <div className="mt-8 flex justify-center">
      <Link href="/politicos/dinheiro-publico/brasil/consultas" className="inline-flex min-h-11 items-center text-sm text-slate-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]">Outras consultas</Link>
    </div>
  </PaginaPoliticos>;
}
