import type {Metadata} from "next";
import Link from "next/link";
import {IlustracaoEditorial} from "@/components/IlustracaoEditorial";
import {ConsultaSaude} from "./ConsultaSaude";
export const metadata:Metadata={title:"Repasses para a saúde | Políticos",description:"Consulte os repasses federais fundo a fundo do SUS por município e grupo de financiamento."};
export default function SaudeDinheiroPublico(){
  return <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href="/politicos/dinheiro-publico/brasil/consultas" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Voltar às consultas do rastreamento</Link>
      <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Dinheiro público na saúde</h1>
      <p className="mt-2 text-slate-300">Repasses do Fundo Nacional de Saúde aos municípios.</p>
      <Link href="/politicos/dinheiro-publico/saude/prestadores" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Do município ao prestador — consulte o piloto de Londrina</Link>
      <Link href="/politicos/dinheiro-publico/saude/producao" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Produção hospitalar aprovada pelo SUS — consulta nacional de 2025</Link>
      <Link href="/politicos/dinheiro-publico/saude/contratos" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Contratos e pagamentos da saúde — piloto de Londrina</Link>
      <ConsultaSaude/>
      <div className="mx-auto max-w-md"><IlustracaoEditorial tema="recursos-saude"/></div>
      <Link href="/politicos/investigacoes" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-[#F4C64D] underline">Investigações especiais</Link>
      <p className="mt-4 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
    </div>
  </main>;
}

