import Link from "next/link";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import {SituacaoCanal} from "@/components/SituacaoCanal";
import {canaisOficiais} from "@/lib/canais-oficiais";
export const metadata={title:"Fiscalização dos canais de atendimento"};
export default function Page(){
  return <PaginaPoliticos titulo="Fiscalização dos canais de atendimento" voltarHref="/demais-conteudos">
    <div className="mx-auto max-w-xl">
      <p className="text-sm leading-relaxed text-slate-200">Acompanhe o acesso aos canais públicos e as falhas identificadas pelo Fora da Pauta. A existência de um canal não garante o atendimento.</p>
      <p className="mt-2 text-sm text-slate-300">Cobertura inicial: Informa.BR e Ouvidoria de Londrina. As verificações técnicas não substituem testes de envio, protocolo e resposta.</p>
      <div className="mt-3">{canaisOficiais.map(c=><SituacaoCanal key={c.id} id={c.id}/>)}</div>
      <p className="mt-5 text-sm text-slate-200">Encontrou um problema? Informe qual canal, data e etapa da falha, sem incluir dados pessoais. Relatos serão avaliados antes de publicação.</p>
      <Link className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg bg-[#FF7043] px-4 py-3 font-bold text-[#0C192B] focus-visible:outline-2 focus-visible:outline-[#FF7043]" href="/espaco-de-escuta?origem=%2Fpoliticos%2Fcanais-atendimento">Relatar problema</Link>
    </div>
  </PaginaPoliticos>;
}
