import type {Metadata} from "next";
import Link from "next/link";
import {ConsultaInvestigacoes} from "./ConsultaInvestigacoes";
import {casos,revisadoEm,formatarData} from "@/lib/politicos/investigacoes-especiais";

export const metadata:Metadata={
  title:"Investigações especiais",
  description:"Acompanhe casos documentados sobre a aplicação do dinheiro público no Brasil."
};

export default function Investigacoes(){
  const totalUfs=new Set(casos.flatMap(c=>c.ufs)).size;
  return <main className="bg-[#0C192B] px-5 pb-8 pt-4 text-white sm:px-8 sm:pt-7">
    <div className="mx-auto max-w-2xl">
      <Link href="/politicos" className="inline-flex min-h-11 items-center text-sm font-medium text-[#F4C64D] underline underline-offset-4">Voltar para Políticos</Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Investigações especiais</h1>
      <p className="mt-2 text-slate-200">O dinheiro público chegou a quem precisava? Acompanhe casos e documentos no Brasil.</p>
      <p className="mt-3 text-sm text-slate-300">{casos.length} casos · {totalUfs} UFs · cobertura inicial. Atualização: {formatarData(revisadoEm)}.</p>
      <ConsultaInvestigacoes/>
      <details className="mt-7 border-y border-[#344760] py-1">
        <summary className="min-h-11 cursor-pointer py-3 font-medium text-[#F4C64D]">Como investigamos</summary>
        <ul className="space-y-3 pb-4 pl-5 text-sm leading-relaxed text-slate-200 list-disc">
          <li>Partimos de fontes públicas identificadas, com datas e vínculos documentais. A consulta é nacional, mas ainda não reúne todos os casos.</li>
          <li>Separamos o que foi registrado, as suspeitas oficialmente apuradas e as perguntas ainda sem resposta. Nenhuma ficha atribui culpa por mera indicação política, parentesco ou exercício de cargo.</li>
          <li>Valores de contratos, repasses, estimativas de prejuízo e medidas cautelares têm significados diferentes. Não os somamos. Bloqueio não significa dinheiro recuperado.</li>
          <li>Registramos manifestações públicas das instituições envolvidas, corrigimos os registros com novas evidências e respeitamos o sigilo e a presunção de inocência.</li>
          <li>Denúncias podem ser encaminhadas às autoridades pelo <a className="text-[#F4C64D] underline" href="https://falabr.cgu.gov.br/" target="_blank" rel="noopener noreferrer">Fala.BR</a>. Não divulgue dados pessoais sensíveis.</li>
        </ul>
      </details>
      <Link href="/politicos/dinheiro-publico/brasil" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-[#F4C64D] underline">Rastreamento do dinheiro público</Link>
      <p className="mt-4 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
    </div>
  </main>;
}
