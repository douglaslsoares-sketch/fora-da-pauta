import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import extrato from "@/data/politicos/evidencias-assistenciais-londrina.json";
import resultado from "@/data/politicos/resultados-assistenciais-londrina.json";

const moeda=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const dia=(s:string)=>s.split("-").reverse().join("/");
const link="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4";
type Movimento={numero:string;data:string;centavos:number};
type Bloco={empenho:string;competencia:string|null;centavosEmpenhados:number;classificacao:string;pagamentos:Movimento[];estornos:Movimento[]};
const pagos=(bs:Bloco[])=>bs.reduce((n,b)=>n+b.pagamentos.reduce((s,p)=>s+p.centavos,0),0);
const g=extrato.grupos;
const rag=resultado.ragLitotripsia;
const totalRag=rag.meses.reduce((n,m)=>n+m.centavos,0);
const pacientes=rag.meses.reduce((n,m)=>n+m.pacientes,0);
const meses=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

function Registros({blocos}:{blocos:Bloco[]}){
 return <ul className="space-y-3 text-sm">{blocos.map(b=><li key={b.empenho} className="border-t border-[#344760] pt-2">
  <p className="font-semibold break-words">Empenho {b.empenho}/2026 · {b.competencia??"Competência não identificada"}</p>
  <p className="text-slate-300">Empenhado: {moeda(b.centavosEmpenhados)}{b.classificacao==="misto"?" (inclui outros serviços)":""}</p>
  {b.estornos.map(e=><p key={e.numero} className="text-slate-300">Estorno de empenho {e.numero}, {dia(e.data)}: {moeda(e.centavos)}</p>)}
  {b.pagamentos.length?b.pagamentos.map(p=><p key={p.numero}>Pagamento {p.numero} · {dia(p.data)} · {moeda(p.centavos)}</p>):<p className="text-slate-300">Sem pagamento registrado nesse empenho na captura.</p>}
 </li>)}</ul>;
}
export function EvidenciasAssistenciais(){
 return <section id="texto-evidencias-assistenciais" className="space-y-4 scroll-mt-8" aria-labelledby="entrega-titulo">
  <h2 id="entrega-titulo" className="text-xl font-bold">O que chegou à população?</h2>
  <p className="text-sm text-slate-300">Relatos oficiais de produção e pagamentos municipais registrados até 31/12/2026. Não são provas da execução individual das emendas ou do recurso apurado na Operação Hemostasia. Os pagamentos abaixo já integram o total do extrato; não somar novamente.</p>
  <PublicacaoAudioButton rootId="texto-evidencias-assistenciais" titulo="Resultados assistenciais e pagamentos da Santa Casa" rotulo="Ouvir resultados assistenciais"/>
  {resultado.relatos.map(r=><article key={r.aditivo} className="rounded-xl border border-[#344760] p-4 space-y-2">
   <h3 className="font-bold">{r.aditivo} aditivo · {r.titulo}</h3>
   <p className="text-sm text-slate-300">{r.texto}</p>
   <a href={r.fonte} className={link} target="_blank" rel="noopener noreferrer">{r.rotulo}</a>
   {"fonteComplementar" in r&&<a href={r.fonteComplementar} className={"block "+link} target="_blank" rel="noopener noreferrer">{r.rotuloComplementar}</a>}
   {r.aditivo==="16º"&&<>
    <p className="text-sm font-semibold text-[#F4C64D]">Pagamento específico ainda não isolado</p>
    <p className="text-sm text-slate-300">Dois empenhos exclusivos de R$ 69.832 cada não registram pagamento; outros oito agregam a litotripsia a serviços hospitalares. Não atribuímos o valor total desses empenhos ao mutirão. É necessária a discriminação das liquidações por procedimento, inclusive dos estornos; não se conclui que nenhum atendimento foi pago.</p>
    <details data-leitura-expandir><summary className="cursor-pointer min-h-11 py-2 text-sm text-[#F4C64D]">Ver os dez empenhos e pagamentos</summary><Registros blocos={g.litotripsia}/></details>
   </>}
   {r.aditivo==="17º"&&<>
    <p className="text-xl font-bold tabular-nums text-[#F4C64D]">{moeda(pagos(g.leitos18))}</p>
    <p className="text-sm text-slate-300">Três pagamentos em seis empenhos cujo histórico menciona a previsão de 18 leitos. A quantidade efetiva de diárias validadas ainda precisa de confirmação.</p>
    <details data-leitura-expandir><summary className="cursor-pointer min-h-11 py-2 text-sm text-[#F4C64D]">Ver empenhos de 18 leitos</summary><Registros blocos={g.leitos18}/></details>
    <p className="text-sm text-slate-300">Há outro registro à ISCAL de {moeda(pagos(g.leitos30))}, empenho 007956/2026, cujo histórico menciona 30 leitos. Não foi incluído no recorte de 18 leitos: é preciso esclarecer se houve expansão, outra finalidade ou erro no histórico antes de vinculá-lo ao 17º aditivo.</p>
    <details data-leitura-expandir><summary className="cursor-pointer min-h-11 py-2 text-sm text-[#F4C64D]">Ver registro dos 30 leitos</summary><Registros blocos={g.leitos30}/></details>
   </>}
   {r.aditivo==="18º"&&<>
    <p className="text-xl font-bold tabular-nums text-[#F4C64D]">{moeda(pagos(g.pediatria))}</p>
    <p className="text-sm text-slate-300">Seis pagamentos em cinco empenhos com a descrição de consultas pediátricas. Inclui R$ 2.400 com competência novembro, além do período inicialmente estimado; solicitar eventual prorrogação. O valor não permite deduzir, sozinho, o número de consultas ou a aprovação da produção.</p>
    <details data-leitura-expandir><summary className="cursor-pointer min-h-11 py-2 text-sm text-[#F4C64D]">Ver os pagamentos de pediatria</summary><Registros blocos={g.pediatria}/></details>
   </>}
  </article>)}
  <article className="rounded-xl border border-[#344760] bg-[#14253A] p-4 space-y-2">
   <h3 className="font-bold">Uma diferença no relatório de litotripsia de 2025</h3>
   <p className="text-sm text-slate-300">O quadro de produção do RAG registra {pacientes} pacientes; as quantidades mensais conferem com o total publicado. Já os valores mensais não conferem com o total impresso nas páginas 139 e 255.</p>
   <dl className="space-y-2 text-sm">
    <div className="flex flex-wrap justify-between gap-1"><dt>Total impresso</dt><dd className="font-semibold">{moeda(rag.totalPublicado)}</dd></div>
    <div className="flex flex-wrap justify-between gap-1"><dt>Soma das 12 linhas</dt><dd className="font-semibold">{moeda(totalRag)}</dd></div>
    <div className="flex flex-wrap justify-between gap-1 border-t border-[#344760] pt-2"><dt>Diferença a esclarecer</dt><dd className="font-bold text-[#F4C64D]">{moeda(totalRag-rag.totalPublicado)}</dd></div>
   </dl>
   <p className="text-sm text-slate-300">A divergência aritmética está na tabela publicada, não demonstra que o valor foi pago a mais, perdido ou desviado. A minuta de pedido abaixo solicita a memória de cálculo e o total correto.</p>
   <details data-leitura-expandir><summary className="cursor-pointer min-h-11 py-2 text-sm text-[#F4C64D]">Conferir as 12 linhas do relatório</summary><ul className="space-y-1 text-sm">{rag.meses.map(m=><li key={m.mes} className="flex flex-wrap justify-between gap-2"><span>{meses[m.mes-1]} · {m.pacientes} pacientes</span><span>{moeda(m.centavos)}</span></li>)}</ul></details>
   <a href={rag.fonte} target="_blank" rel="noopener noreferrer" className={link}>RAG 2025, p. 139</a><a href={rag.segundaPagina} target="_blank" rel="noopener noreferrer" className={"ml-3 "+link}>p. 255</a><a href={rag.outraVersao} target="_blank" rel="noopener noreferrer" className={link}>Outra versão publicada, p. 139</a>
  </article>
 </section>;
}
