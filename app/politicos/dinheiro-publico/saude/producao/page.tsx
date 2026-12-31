import type {Metadata} from "next";
import Link from "next/link";
import {ConsultaProducao} from "./ConsultaProducao";
export const metadata:Metadata={title:"Produção hospitalar aprovada pelo SUS | Políticos",description:"Consulte a produção hospitalar aprovada no SIH/SUS em 2025 por estado, município, estabelecimento e mês de processamento."};
export default function ProducaoHospitalar(){
 return <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8">
  <div className="mx-auto max-w-3xl">
   <Link href="/politicos/dinheiro-publico/saude" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Voltar aos repasses federais de saúde</Link>
   <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Produção hospitalar aprovada pelo SUS</h1>
   <p className="mt-2 text-slate-300">Brasil · 2025 · Consulte por hospital e mês de processamento.</p>
      <Link href="/politicos/dinheiro-publico/saude/contratos" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Contratos e pagamentos da saúde — piloto de Londrina</Link>
   <ConsultaProducao/>
   <Link href="/politicos/dinheiro-publico/saude/prestadores" className="mt-4 block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline">Documentos de repasses aos prestadores de Londrina</Link>
   <Link href="/politicos/investigacoes/santa-casa-londrina" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline">Investigação especial: Santa Casa de Londrina (trilha distinta)</Link>
   <p className="mt-4 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
  </div>
 </main>;
}
