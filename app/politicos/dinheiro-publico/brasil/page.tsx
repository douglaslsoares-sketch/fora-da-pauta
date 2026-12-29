import type {Metadata} from "next";
import Link from "next/link";
import {ConsultaTerritorio} from "./ConsultaTerritorio";

export const metadata:Metadata={
  title:"Emendas por município | Políticos",
  description:"Consulte os valores de emendas federais por localidade municipal registrada na CGU e confira os limites da cobertura."
};

export default function EmendasBrasil(){
  return <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href="/politicos/dinheiro-publico" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Voltar ao rastreamento do dinheiro público</Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Emendas federais por município</h1>
      <p className="mt-3 text-slate-200">Consulte a localidade de aplicação informada no orçamento federal. Saiba o que os registros permitem concluir e o que ainda precisa ser fiscalizado.</p>
      <p className="mt-4 rounded-lg border border-[#344760] p-3 text-sm text-slate-300">O parlamentar que indica o recurso não é necessariamente quem recebe ou executa. O valor federal pago não comprova aplicação na finalidade ou entrega. Para um exemplo de rastreamento financeiro aprofundado, consulte <Link href="/politicos/dinheiro-publico" className="font-semibold text-[#F4C64D] underline">Londrina</Link>.</p>
      <ConsultaTerritorio/>
      <p className="mt-8 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
    </div>
  </main>;
}
