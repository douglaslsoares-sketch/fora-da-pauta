import type {Metadata} from "next";
import Link from "next/link";
import {GraficoValores} from "@/components/GraficoValores";

import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import dados from "@/data/politicos/execucao-saude-londrina.json";
import {ConsultaPagamentos} from "./ConsultaPagamentos";
export const metadata:Metadata={title:"Contratos e pagamentos da saúde",description:"Rastreie os pagamentos contábeis do Fundo Municipal de Saúde de Londrina à ISCAL, com vínculos a contratos e emendas e distinção entre pagamentos e prestação de contas."};
const moeda=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const date=(s:string)=>s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4);
const o=dados.totais.orcamento,r=dados.totais.restos;
const total=o.pagoLiquidoDeEstornos+r.pagoLiquidoDeEstornos;
const docs=new Map(dados.documentos.map(d=>[d.id,d]));
const sourceClass="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4";
export default function ContratosSaude(){
 return <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8">
  <div className="mx-auto max-w-3xl">
   <Link href="/politicos/dinheiro-publico/saude" className={sourceClass}>Voltar ao dinheiro público na saúde</Link>
   <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Contratos e pagamentos da saúde</h1>
   <p className="mt-2 text-slate-300">Piloto de Londrina, PR · Santa Casa (ISCAL) · Exercício 2025</p>
   <section id="texto-execucao-saude" className="mt-5 space-y-5">
    <div className="rounded-xl border border-[#344760] bg-[#14253A] p-4">
     <h2 className="text-xl font-bold">Pagamentos registrados pelo Fundo Municipal de Saúde</h2>
     <p className="mt-3 text-3xl font-bold tabular-nums text-[#F4C64D] break-words">{moeda(total)}</p>
     <p className="mt-1 text-sm text-slate-300">{dados.pagamentos.length} registros contábeis de pagamento, sem estornos de pagamento no extrato. CNES {dados.cnes} · CNPJ {dados.cnpj}.</p>
     <GraficoValores titulo="Composição dos pagamentos registrados em 2025" linhas={[{id:"orcamento",rotulo:"Empenhos de 2025 pagos",valor:o.pago},{id:"restos",rotulo:"Restos a pagar pagos em 2025",valor:r.pago}]} nota="Fonte: extrato contábil do Fundo Municipal de Saúde de Londrina, ISCAL. Não são parcelas do valor investigado."/>
     <p className="mt-3 text-sm leading-relaxed text-slate-300">Inclui despesas de várias naturezas e exercícios anteriores pagas em 2025. O valor Pago é contábil e não comprova quanto foi creditado em conta. Retenções são informadas separadamente na fonte. Não é o valor de uma emenda, de um único contrato ou de uma investigação.</p>
     <div className="mt-4"><PublicacaoAudioButton rootId="texto-execucao-saude" titulo="Contratos e pagamentos da Santa Casa de Londrina" rotulo="Ouvir resumo da execução"/></div>
    </div>
    <section className="rounded-xl border border-[#344760] p-4">
     <h2 className="text-lg font-bold">Piso salarial da enfermagem</h2>
     <p className="mt-2 break-words text-2xl font-bold text-[#F4C64D]">{moeda(dados.piso.centavos)}</p>
     <p className="mt-2 text-sm text-slate-300">{dados.piso.registros} pagamentos registrados, identificados pelos históricos dos empenhos. É o mesmo total indicado no RAG 2025, inclusive saldos anteriores. Isso não prova que cada profissional recebeu a parcela correta e não identifica o montante da denúncia relatada informalmente.</p>
     <a className={sourceClass} href={dados.piso.rag} target="_blank" rel="noopener noreferrer">RAG Saúde de Londrina 2025 · p. 223, quadro 27</a>
    </section>
    <section className="rounded-xl border border-[#344760] p-4">
     <h2 className="text-lg font-bold">Seis emendas com pagamentos vinculados</h2>
     <p className="mt-2 break-words text-2xl font-bold text-[#F4C64D]">{moeda(dados.vinculos.filter(v=>v.documento==="aditivo14").reduce((n,v)=>n+v.centavos,0))}</p>
     <p className="mt-2 text-sm text-slate-300">Os seis valores do 14º aditivo coincidem com seis pagamentos registrados em 16/12/2025. As notas fiscais, a aplicação dos recursos e a aprovação das contas ainda precisam de documentos próprios.</p>
     <p className="mt-2 text-sm text-slate-300">No RAG, a data do depósito municipal de uma das propostas (3600067-7212-202500) aparece como 16/09/2026, apesar de o extrato registrar pagamento ao prestador em 16/12/2025. Não corrigimos a data por inferência: precisa ser esclarecida na fonte.</p>
     <a className={sourceClass} href={docs.get("aditivo14")!.fonte} target="_blank" rel="noopener noreferrer">Jornal Oficial 5648, p. 13 — 14º aditivo</a>
    </section>
   </section>
   <div className="mt-6 rounded-xl border border-[#4C617C] bg-[#14253A] p-4">
    <h2 className="text-lg font-bold">Acompanhamento em 2026</h2><p className="mt-2 text-sm text-slate-300">Localizamos pagamentos posteriores da parcela de R$ 750 mil e de duas emendas complementares. Veja a conciliação das nove propostas e o que ainda falta comprovar.</p><Link className={sourceClass} href="/politicos/dinheiro-publico/saude/contratos/prestacao-de-contas">Prestação de contas e pagamentos de 2026</Link>
   </div>
   <ConsultaPagamentos/>
   <section className="mt-6">
    <h2 className="text-xl font-bold">Vínculos verificados com emendas e programas</h2>
    <p className="mt-2 text-sm text-slate-300">Seleção documental, já incluída no total pago acima. Não somar novamente.</p>
    <ul className="mt-3 space-y-3">{dados.vinculos.map(v=><li key={v.pagamento} className="rounded-xl border border-[#344760] p-4 text-sm">
     <p className="font-bold text-lg">{moeda(v.centavos)} · {date(v.data)}</p>
     <p className="mt-2 break-words">Proposta: {v.proposta}{v.emenda&&<span> · Emenda {v.emenda}</span>}</p>
     <p className="mt-1 text-slate-300">Empenho {v.empenho}/2025 · Pagamento {v.pagamento}</p>
     <p className="mt-1 text-slate-300">Pagamento registrado pelo Fundo Municipal de Saúde.</p>
     {"ressalva" in v&&<p className="mt-2 text-slate-300">{v.ressalva}</p>}
     <a href={docs.get(v.documento)!.fonte} target="_blank" rel="noopener noreferrer" className={sourceClass}>{docs.get(v.documento)!.titulo} · {docs.get(v.documento)!.local}</a>
    </li>)}</ul>
    <aside className="mt-3 rounded-xl border border-[#4C617C] p-4 text-sm text-slate-300">
     <p className="font-semibold text-white">Parcela sem pagamento localizado no extrato de 2025</p>
     <p className="mt-2">{moeda(dados.parcelaSemRegistro.centavos)} · empenho {dados.parcelaSemRegistro.empenho}/2025, da proposta {dados.parcelaSemRegistro.proposta}. O 11º aditivo prevê cirurgias condicionadas à produção até janeiro/2026. O relatório de 2025 não contém liquidação ou pagamento dessa parcela; A consulta de 2026 identificou dois pagamentos referentes a esse mesmo empenho, totalizando R$ 750 mil. <Link className={sourceClass} href="/politicos/dinheiro-publico/saude/contratos/prestacao-de-contas">Conferir os registros de 2026</Link>.</p>
    </aside>
   </section>
   <section className="mt-6">
    <h2 className="text-xl font-bold">Contrato e alterações selecionadas</h2>
    <p className="mt-2 text-sm text-slate-300">Processos PAL/SMGP-0486/2023 e IN/SMGP-0114/2023. Os valores documentais não são somáveis: incluem previsão plurianual, acréscimos, reajustes e remanejamentos.</p>
    <ul className="mt-3 space-y-3">{dados.documentos.map(d=><li key={d.id} className="rounded-xl border border-[#344760] p-4">
     <p className="text-xs font-medium text-[#F4C64D]">{date(d.assinatura)} · {d.tipo}</p>
     <h3 className="mt-1 font-bold">{d.titulo}</h3>
     {d.centavos!==null&&<p className="mt-1 break-words text-lg font-bold tabular-nums">{moeda(d.centavos)}</p>}
     <p className="mt-2 text-sm text-slate-300">{d.resumo}</p><p className="mt-1 break-words text-xs text-slate-300">SEI {d.sei}</p>
     <a href={d.fonte} target="_blank" rel="noopener noreferrer" className={sourceClass}>{d.local}</a>
    </li>)}</ul>
   </section>
   <details className="mt-6 border-t border-[#344760] pt-2">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[#F4C64D]">Etapas contábeis, saldos e metodologia</summary>
    {[["Empenhos do exercício de 2025",o],["Restos a pagar de exercícios anteriores",r]].map(([label,t])=>{const a=t as typeof o;return <div key={String(label)} className="mt-3 rounded-xl border border-[#344760] p-4 text-sm">
     <h3 className="font-bold">{String(label)}</h3>
     <dl className="mt-2 space-y-2">{[["Empenhado ou inscrito (bruto)",a.empenhadoOuInscrito],["Estorno de empenho ou cancelamento",a.estornoEmpenhoOuCancelamento],["Despesa após estornos",a.despesaLiquidaDeEstornos],["Liquidado após estornos",a.liquidacaoLiquidaDeEstornos],["Pago após estornos",a.pagoLiquidoDeEstornos],["Retido informado (coluna distinta)",a.retidoInformado],["Saldo a liquidar",a.saldoALiquidar],["Saldo a pagar",a.saldoAPagar]].map(([k,v])=><div key={String(k)} className="flex flex-wrap justify-between gap-1"><dt>{String(k)}</dt><dd className="font-medium tabular-nums">{moeda(Number(v))}</dd></div>)}</dl>
    </div>})}
    <p className="mt-3 text-sm text-slate-300">A soma das linhas foi reconciliada com os subtotais e saldos do extrato. O saldo não indica, sozinho, dívida exigível, atraso, desvio ou prejuízo. O relatório da AMS, consultado em separado, não trouxe linhas para esse fornecedor. O recorte não inclui transferências diretas de outros entes ou todos os exercícios.</p>
    <p className="mt-2 text-sm text-slate-300">Consulta realizada em 31/12/2026 às 04:01. {dados.fonte.filtros} Os arquivos originais contêm dados bancários e campos não necessários ao controle social; publicamos somente dados contábeis selecionados e agregados.</p>
    <a href={dados.fonte.url} target="_blank" rel="noopener noreferrer" className={sourceClass}>Reproduzir consulta no Portal da Transparência de Londrina</a>
    <p className="break-all text-xs text-slate-400">SHA-256 do extrato FMS: {dados.fonte.fms.sha256}</p>
    <p className="mt-1 break-all text-xs text-slate-400">SHA-256 do extrato AMS: {dados.fonte.ams.sha256}</p>
   </details>
   <section className="mt-6 rounded-xl border border-[#344760] p-4">
    <h2 className="text-lg font-bold">O que falta esclarecer</h2>
    <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-slate-300">
     <li>Documentação de liquidação, notas fiscais, comprovantes de crédito e prestações de contas por proposta.</li>
     <li>Pagamento individualizado do piso da enfermagem, com preservação dos dados pessoais.</li>
     <li>Confirmação da data divergente no RAG e do registro de produção cirúrgica do 11º aditivo em 2026.</li>
    </ul>
    <p className="mt-3 text-sm text-slate-300">A trilha contábil não comprova o desvio de recursos nem vincula essas cifras à investigação criminal. Ausência de documento não significa irregularidade.</p>
   </section>
   <Link href="/politicos/dinheiro-publico/saude/prestadores" className={sourceClass}>Documentos de repasses aos prestadores de Londrina</Link>
   <Link href="/politicos/dinheiro-publico/saude/producao" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline">Produção hospitalar aprovada pelo SUS</Link>
   <Link href="/politicos/investigacoes/santa-casa-londrina" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline">Investigação especial: Santa Casa de Londrina (trilha distinta)</Link>
   <p className="mt-4 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
  </div>
 </main>;
}
