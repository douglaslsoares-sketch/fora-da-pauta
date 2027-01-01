import type {Metadata} from "next";
import Link from "next/link";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
export const metadata:Metadata={title:"Outras consultas do rastreamento"};
const consultas=[
  ["Radar de fiscalização","/politicos/dinheiro-publico/brasil/radar"],
  ["Repasses federais para a saúde","/politicos/dinheiro-publico/saude"],
  ["Investigações especiais","/politicos/investigacoes"],
  ["Cobertura, metodologia e fontes","/politicos/dinheiro-publico/brasil/metodologia"],
  ["Outros recursos públicos","/politicos/dinheiro-publico/brasil/outros-recursos"],
];
export default function OutrasConsultas(){
  return <PaginaPoliticos titulo="Outras consultas" voltarHref="/politicos/dinheiro-publico/brasil">
    <nav aria-label="Consultas do rastreamento" className="mt-5 divide-y divide-[#344760] border-y border-[#344760]">
      {consultas.map(([titulo,href])=><Link key={href} href={href} className="flex min-h-14 items-center justify-between gap-3 py-4 text-base text-slate-100 hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-[#F4C64D]">{titulo}<span aria-hidden="true" className="text-[#F4C64D]">›</span></Link>)}
    </nav>
  </PaginaPoliticos>;
}
