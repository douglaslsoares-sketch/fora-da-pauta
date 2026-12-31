import type {Metadata} from "next";
import Link from "next/link";
import {ConsultaPrestadores} from "./ConsultaPrestadores";
export const metadata:Metadata={title:"Repasses aos prestadores de saúde",description:"Documentos de repasses a hospitais e outros prestadores do SUS, no piloto de Londrina."};
export default function PrestadoresSaude(){
  return <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href="/politicos/dinheiro-publico/saude" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Voltar aos repasses federais de saúde</Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Do município ao prestador</h1>
      <p className="mt-2 text-slate-300">Acompanhe o destino do dinheiro do SUS nos hospitais e entidades. Cobertura inicial: Londrina, PR.</p>
      <Link href="/politicos/dinheiro-publico/saude/producao" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Consultar a produção hospitalar aprovada pelo SUS (Brasil, 2025)</Link>
      <Link href="/politicos/dinheiro-publico/saude/contratos" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Contratos e pagamentos da saúde — piloto de Londrina</Link>
      <ConsultaPrestadores/>
      <p className="mt-4 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
    </div>
  </main>;
}
