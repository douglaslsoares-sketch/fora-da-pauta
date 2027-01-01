import type {Metadata} from "next";
import Link from "next/link";
import {GraficoValores} from "@/components/GraficoValores";

import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import detalhe from "@/data/politicos/prestacao-contas-londrina.json";
import pagamentos25 from "@/data/politicos/execucao-saude-londrina.json";
import pagamentos26 from "@/data/politicos/execucao-saude-londrina-2026.json";
import {ConsultaPagamentos} from "../ConsultaPagamentos";
import {EvidenciasAssistenciais} from "./EvidenciasAssistenciais";

export const metadata:Metadata={title:"Prestação de contas: Santa Casa de Londrina",description:"Rastreamento de nove propostas entre os pagamentos municipais de 2025 e 2026, documentos oficiais e pendências de comprovação da aplicação."};
const moeda=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const data=(s:string)=>s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4);
const soma=(a:{centavos:number}[])=>a.reduce((n,p)=>n+p.centavos,0);
const fontes=detalhe.fontes;
const link="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4";
const caixa="rounded-xl border border-[#344760] p-4";
const propostas=detalhe.propostas.map(p=>{
 const a=pagamentos25.vinculos.filter(v=>v.proposta===p.id).map(v=>({ano:2025,anoEmpenho:2025,centavos:v.centavos,pagamento:v.pagamento,empenho:v.empenho,data:v.data}));
 const b=pagamentos26.vinculos.filter(v=>v.proposta===p.id).flatMap(v=>v.pagamentos.map(p=>({...p,ano:2026,anoEmpenho:v.anoEmpenho,empenho:v.empenho})));
 return {...p,pagamentos:[...a,...b]};
});
const registros=propostas.flatMap(p=>p.pagamentos);
const total=soma(propostas),ano25=soma(registros.filter(p=>p.ano===2025)),ano26=soma(registros.filter(p=>p.ano===2026));
const todas26=soma(pagamentos26.pagamentos);
const textoPedido=`À Secretaria Municipal de Saúde de Londrina / Fundo Municipal de Saúde

Solicito acesso aos documentos de execução e fiscalização do contrato SMGP-0001/2024, ISCAL, CNPJ 78.614.971/0001-19, referentes às seguintes propostas do RAG 2025: ${propostas.map(p=>p.id).join("; ")}.

1. Para cada proposta, plano de aplicação, data e montante do recebimento de recursos pelo Fundo Municipal, identificação das respectivas ordens bancárias (com supressão de dados bancários protegidos), empenhos, liquidações e pagamentos ao prestador em 2025 e 2026.
2. Nos processos SEI 60.021816/2025-29, 60.028529/2025-40 e 60.028483/2025-69, cópias dos documentos públicos de fiscalização, prestação de contas, notas fiscais ou comprovantes equivalentes, relatórios de produção e validação das cirurgias, pareceres e decisões de aprovação, ressalva ou reprovação, com datas e saldos/devoluções por proposta.
3. Esclarecer a data do depósito municipal da proposta 3600067-7212-202500 (RAG: 16/09/2026; extrato municipal: pagamento em 16/12/2025), com indicação do documento que comprova a data correta.
4. Informar os relatórios de fiscalização e a produção efetivamente validada para os aditivos 16º, 17º e 18º de 2026 (SEI 60.007292/2026-44, 60.010939/2026-15 e 60.016175/2026-71), distinguindo previsão, realização e pagamento.
5. Esclarecer o total do quadro de litotripsia do RAG 2025 (pp. 139 e 255): R$ 193.156 impressos, ante a soma das linhas de R$ 229.964. Disponibilizar a memória de cálculo, relatórios validados e documentos contábeis por competência. No extrato de 2026, esclarecer os empenhos específicos e mistos de litotripsia, a descrição de 30 leitos no empenho 007956/2026, e a eventual prorrogação das consultas pediátricas mencionadas no empenho 012770/2026.
6. Relacionar os documentos que comprovam o repasse aos profissionais da assistência ao piso salarial da enfermagem de 2025, de forma agregada, sem identificar pacientes ou expor dados pessoais.

Solicito resposta em meio eletrônico, com arquivos abertos ou links diretos para os documentos públicos existentes. Caso alguma informação esteja protegida, solicito acesso à parte não sigilosa, com o fundamento da restrição. Caso algum documento não tenha sido produzido, informar a situação e o órgão responsável.`;

export default function PrestacaoContasSaude(){
 return <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8"><div className="mx-auto max-w-3xl space-y-5">
  <Link href="/politicos/dinheiro-publico/saude/contratos" className={link}>Voltar a contratos e pagamentos</Link>
  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Prestação de contas: Santa Casa de Londrina</h1>
  <p className="text-sm text-slate-300">ISCAL · Contrato SMGP-0001/2024 · Atualizado em 31/12/2026</p>
  <section id="texto-prestacao-contas-saude" className="space-y-4">
   <div className={caixa+" bg-[#14253A]"}>
    <h2 className="text-xl font-bold">Nove propostas conciliadas entre 2025 e 2026</h2>
    <p className="mt-2 break-words text-3xl font-bold tabular-nums text-[#F4C64D]">{moeda(total)}</p>
    <p className="mt-2 text-sm leading-relaxed text-slate-300">Valor das nove propostas listadas no quadro do RAG 2025 (p. 194–195) para o CNES 2580055, conciliado com {registros.length} registros de pagamento do Fundo Municipal de Saúde à ISCAL. Não é todo o dinheiro destinado ao hospital nem significa comprovação do uso dos recursos. Estas propostas não foram vinculadas documentalmente aos recursos de equiparação SUS/TUNEP investigados na Operação Hemostasia.</p>
    <GraficoValores titulo="Pagamentos vinculados às nove propostas" linhas={[{id:"2025",rotulo:"Registrado como pago em 2025",valor:ano25},{id:"2026",rotulo:"Registrado como pago em 2026",valor:ano26}]} nota="Fonte: extratos do Fundo Municipal de Saúde e conciliação das nove propostas. Não compara todo o orçamento anual nem comprova a aplicação."/>
    <p className="mt-3 text-sm text-slate-300">Seis propostas, de R$ 4,1 milhões, também coincidem com o anexo da Portaria GM/MS 7.599/2025. A portaria autoriza o recurso ao Fundo Municipal; a data do crédito federal ainda depende da ordem bancária. Nos outros três casos, o RAG identifica a portaria, mas não confirmamos independentemente o respectivo item federal.</p>
    <div className="mt-3"><PublicacaoAudioButton rootId="texto-prestacao-contas-saude" titulo="Prestação de contas da Santa Casa de Londrina" rotulo="Ouvir resumo da prestação de contas"/></div>
    <a className={link} href={fontes.rag194} target="_blank" rel="noopener noreferrer">RAG 2025, p. 194–195</a><a className={"ml-3 "+link} href={fontes.portaria7599} target="_blank" rel="noopener noreferrer">Portaria federal 7.599/2025</a>
   </div>
   <div className={caixa}>
    <h2 className="text-lg font-bold">O que encontramos em 2026</h2>
    <p className="mt-2 text-sm text-slate-300">Os R$ 750 mil do empenho 009393/2025, que não tinham liquidação ou pagamento no extrato de 2025, foram pagos como restos a pagar em duas parcelas. Outros R$ 300.013 foram registrados em dois empenhos de 2026; os históricos os apresentam como complementares ao empenho 9393/2025 e vinculados a cirurgias.</p>
    <ul className="mt-3 space-y-2 text-sm">{pagamentos26.vinculos.flatMap(v=>v.pagamentos.map(p=><li key={p.pagamento} className="border-t border-[#344760] pt-2"><span className="font-bold">{moeda(p.centavos)} · {data(p.data)}</span><p className="text-slate-300">Empenho {v.empenho}/{v.anoEmpenho} · Pagamento {p.pagamento} · Proposta {v.proposta}</p></li>))}</ul>
    <p className="mt-3 text-sm text-slate-300">A liquidação e o pagamento contábil foram identificados. Não tivemos acesso aos documentos de produção que fundamentaram essas liquidações.</p>
   </div>
   <div className={caixa}>
    <h2 className="text-lg font-bold">Uma data ainda precisa de esclarecimento</h2>
    <p className="mt-2 text-sm text-slate-300">Proposta 3600067-7212-202500, de R$ 500 mil: o RAG registra depósito ao município em 16/09/2026, enquanto o pagamento ao prestador aparece em 16/12/2025. A mesma data consta em duas versões do RAG. Nenhuma foi corrigida por inferência. É preciso obter o documento do crédito federal.</p>
    <a className={link} href={fontes.rag195} target="_blank" rel="noopener noreferrer">RAG final, p. 195</a><a className={"ml-3 "+link} href={fontes.ragAnterior195} target="_blank" rel="noopener noreferrer">Outra versão publicada</a>
   </div>
   <div className={caixa}>
    <h2 className="text-lg font-bold">O Conselho Municipal de Saúde aprovou as contas?</h2>
    <p className="mt-2 text-sm text-slate-300">Em 18/03/2026, o Conselho manifestou-se pela aprovação das contas globais do Fundo Municipal de Saúde referentes a 2025, com ressalvas relacionadas ao CISMEPAR e ao financiamento da atenção primária. Essa deliberação não constitui aprovação individualizada da aplicação das nove propostas da ISCAL, nem aponta desvio desses recursos.</p>
    <a className={link} href={fontes.conselho} target="_blank" rel="noopener noreferrer">Ata oficial nº 378, p. 2</a>
   </div>
  </section>
  <details className="border-t border-[#344760] pt-2">
   <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[#F4C64D]">Conferir as nove propostas individualmente</summary>
   <ul className="space-y-3">{propostas.map(p=><li key={p.id} className={caixa+" space-y-2"}>
    <h3 className="font-bold break-words">{p.id} · {moeda(p.centavos)}</h3>
    <p className="text-sm text-slate-300">{p.tipo}{p.emenda&&" · emenda "+p.emenda} · {p.aplicacao}</p>
    <p className="text-sm text-slate-300">Habilitação: {p.portaria}{p.federalVerificado?" — item conferido no anexo federal":" — indicada no RAG"}. Depósito ao município informado no RAG: {data(p.depositoRag)}.</p>
    <a className={link} href={p.paginaRag===194?fontes.rag194:fontes.rag195} target="_blank" rel="noopener noreferrer">Fonte: RAG p. {p.paginaRag}</a>
    {p.federalVerificado&&<a className={"ml-3 "+link} href={fontes.portaria7599} target="_blank" rel="noopener noreferrer">Portaria federal</a>}
    <ul className="space-y-1 text-sm">{p.pagamentos.map(v=><li key={v.ano+":"+v.pagamento}>{data(v.data)} · {moeda(v.centavos)} · Empenho {v.empenho}/{v.anoEmpenho}, pagamento {v.pagamento}</li>)}</ul>
    <p className="text-sm font-medium text-[#F4C64D]">Aplicação final: comprovantes não localizados nesta rodada.</p>
   </li>)}</ul>
  </details>
  <section className={caixa+" bg-[#14253A]"}>
   <h2 className="text-xl font-bold">Todos os pagamentos do FMS em 2026</h2>
   <p className="mt-2 break-words text-3xl font-bold tabular-nums text-[#F4C64D]">{moeda(todas26)}</p>
   <p className="mt-2 text-sm text-slate-300">Total de todas as naturezas: {pagamentos26.pagamentos.length} registros de {data(pagamentos26.primeiroPagamento)} a {data(pagamentos26.ultimoPagamento)}, incluindo os {moeda(ano26)} acima. Recorte do extrato capturado em 31/12/2026 às 05:13, antes de eventual fechamento posterior. Não somar os subconjuntos ao total. Não equivale ao crédito bancário líquido.</p>
   <dl className="mt-3 space-y-1 text-sm"><div className="flex flex-wrap justify-between gap-1"><dt>Empenhos de 2026 pagos</dt><dd>{moeda(pagamentos26.totais.orcamento.pago)}</dd></div><div className="flex flex-wrap justify-between gap-1"><dt>Restos a pagar pagos</dt><dd>{moeda(pagamentos26.totais.restos.pago)}</dd></div></dl>
   <a className={link} href={pagamentos26.fonte.url} target="_blank" rel="noopener noreferrer">Extrato municipal de origem</a>
   <details className="mt-2"><summary className="cursor-pointer py-2 text-sm text-[#F4C64D]">Metodologia e verificação</summary><p className="text-sm text-slate-300">{pagamentos26.fonte.filtros} Soma reconciliada com os totais e saldos do relatório; as liquidações de 2025 carregadas em restos a pagar permanecem na seção correspondente. Consulta exclusiva ao FMS. Dados bancários do CSV não publicados. Classificação de finalidade por histórico e identificação de proposta.</p><p className="mt-2 break-all text-xs text-slate-400">SHA-256: {pagamentos26.fonte.fms.sha256}</p></details>
  </section>
  <ConsultaPagamentos ano={2026} pagamentos={pagamentos26.pagamentos} categorias={["piso da enfermagem","11º aditivo — parcela para cirurgias","Emendas complementares para cirurgias","outras despesas"]}/>
  <section className="space-y-3">
   <h2 className="text-xl font-bold">Metas contratuais de 2026 a confrontar com a entrega</h2>
   <p className="text-sm text-slate-300">Estes três aditivos são selecionados por preverem resultados mensuráveis. Não equivalem a pagamento ou resultado confirmado e não são somados às nove propostas acima.</p>
   {detalhe.metas2026.map(m=><article key={m.aditivo} className={caixa+" space-y-2"}><h3 className="font-bold">{m.aditivo} aditivo · {data(m.data)}</h3><p className="font-semibold">{m.valor}</p><p className="text-sm text-slate-300">{m.meta}</p><p className="text-sm"><span className="font-semibold">Documento necessário:</span> {m.evidencia}</p><p className="text-xs text-slate-300">SEI {m.sei}</p><a className={link} href={m.fonte} target="_blank" rel="noopener noreferrer">{m.rotulo}</a></article>)}
  </section>
  <EvidenciasAssistenciais/>
  <section className={caixa+" space-y-2"}>
   <h2 className="text-xl font-bold">Pedido de acesso à informação</h2>
   <p className="text-sm text-slate-300">Minuta pronta para encaminhamento pelo cidadão. Ainda não protocolada pelo Fora da Pauta. Não é denúncia de crime: solicita documentos e esclarecimentos.</p>
   <details><summary className="cursor-pointer min-h-11 py-2 font-semibold text-[#F4C64D]">Ver texto do pedido</summary><p className="whitespace-pre-wrap break-words text-sm text-slate-300">{textoPedido}</p></details>
   <a className={link} href={fontes.sic} target="_blank" rel="noopener noreferrer">Portal municipal — Ouvidoria / Acesso à Informação</a>
   <a className={link} href={fontes.sei} target="_blank" rel="noopener noreferrer">Pesquisa Pública SEI</a>
   <p className="text-sm text-slate-300">A consulta ao processo SEI exigiu verificação humana; a consulta detalhada ao Fundo Nacional de Saúde também não abriu. Não foi possível obter os documentos de aplicação final nesta rodada. Ausência de acesso não equivale à inexistência ou à irregularidade.</p>
  </section>
  <Link href="/politicos/investigacoes/santa-casa-londrina" className={link}>Investigação especial: Santa Casa de Londrina</Link>
  <p className="text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
 </div></main>;
}
