"use client";
import {useState} from "react";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import dados from "@/data/politicos/execucao-saude-londrina.json";
const dinheiro=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const data=(v:string)=>v.slice(8,10)+"/"+v.slice(5,7)+"/"+v.slice(0,4);
const meses=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const controle="mt-1 block min-h-12 w-full min-w-0 rounded-lg border border-[#4C617C] bg-[#14253A] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
type Pagamento={pagamento:string;data:string;centavos:number;empenho:string;anoEmpenho:number;secao:string;categoria:string};
const categorias2025=["piso da enfermagem","6º aditivo","11º aditivo","14º aditivo","outras despesas"];
export function ConsultaPagamentos({ano=2025,pagamentos=dados.pagamentos,categorias=categorias2025}:{ano?:number;pagamentos?:Pagamento[];categorias?:string[]}={}){
 const rootId=ano===2025?"texto-pagamentos-londrina":"texto-pagamentos-londrina-"+ano;
 const [mes,setMes]=useState(""),[tipo,setTipo]=useState(""),[categoria,setCategoria]=useState(""),[busca,setBusca]=useState(""),[pagina,setPagina]=useState(1);
 const lista=pagamentos.filter(p=>(!mes||p.data.slice(5,7)===mes)&&(!tipo||p.secao===tipo)&&(!categoria||p.categoria===categoria)&&(!busca.trim()||p.empenho.includes(busca.trim())||p.pagamento.includes(busca.trim())));
 const total=lista.reduce((t,p)=>t+p.centavos,0),pp=10,max=Math.max(1,Math.ceil(lista.length/pp)),visiveis=lista.slice((pagina-1)*pp,pagina*pp);
 return <section className="mt-6 space-y-3" aria-labelledby="pag-titulo">
  <h2 id="pag-titulo" className="text-xl font-bold">Consultar pagamentos registrados</h2>
  <p className="text-sm text-slate-300">Exercício de {ano}, Fundo Municipal de Saúde. Consulte por data, número ou finalidade identificada.</p>
  <div data-editorial-ignore className="grid gap-3 sm:grid-cols-2">
   <label className="block min-w-0 text-sm font-medium">Mês do pagamento<select aria-label="Mês do pagamento" className={controle} value={mes} onChange={e=>{setMes(e.target.value);setPagina(1);}}><option value="">Todos os meses</option>{meses.map((m,i)=><option key={m} value={String(i+1).padStart(2,"0")}>{m}</option>)}</select></label>
   <label className="block min-w-0 text-sm font-medium">Origem orçamentária<select aria-label="Origem orçamentária" className={controle} value={tipo} onChange={e=>{setTipo(e.target.value);setPagina(1);}}><option value="">Todas</option><option value="orcamento">Empenhos de {ano}</option><option value="restos">Restos a pagar</option></select></label>
   <label className="block min-w-0 text-sm font-medium">Finalidade identificada<select aria-label="Finalidade identificada" className={controle} value={categoria} onChange={e=>{setCategoria(e.target.value);setPagina(1);}}><option value="">Todas</option>{categorias.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
   <label className="block min-w-0 text-sm font-medium">Buscar número<input aria-label="Buscar número" className={controle} value={busca} placeholder="Empenho ou pagamento" onChange={e=>{setBusca(e.target.value);setPagina(1);}}/></label>
  </div>
  <div id={rootId} className="rounded-xl border border-[#344760] bg-[#14253A] p-4 space-y-3">
   <h3 className="font-semibold">Pagamentos do recorte</h3>
   <p role="status" className="text-sm text-slate-300">{lista.length} {lista.length===1?"registro":"registros"} no recorte selecionado.</p>
   {lista.length>0?<><p className="break-words text-2xl font-bold tabular-nums text-[#F4C64D]">{dinheiro(total)}</p>
    <PublicacaoAudioButton rootId={rootId} titulo="Pagamentos contábeis à Santa Casa de Londrina" rotulo="Ouvir pagamentos do recorte"/>
    <ul className="divide-y divide-[#344760]">
     {visiveis.map(p=><li key={p.pagamento} className="py-3">
      <p className="font-semibold">{data(p.data)} · {dinheiro(p.centavos)}</p>
      <p className="text-sm text-slate-300">Empenho {p.empenho}/{p.anoEmpenho} · Pagamento {p.pagamento}</p>
      <p className="text-sm text-slate-300">{p.secao==="restos"?"Restos a pagar":"Orçamento de "+ano} · {p.categoria}</p>
     </li>)}
    </ul>
    <p className="text-sm text-slate-300">Página {pagina} de {max}. A soma refere-se a todos os registros filtrados, não apenas aos desta página.</p>
   </>:<p className="text-sm">Nenhum registro no recorte. Não equivale à ausência de pagamentos fora dele.</p>}
   <p className="text-xs leading-relaxed text-slate-300">A coluna Pago é a do relatório contábil, não um extrato bancário do hospital. A classificação selecionada cobre apenas os históricos reconhecidos; outras despesas não foram reclassificadas.</p>
  </div>
  {max>1&&<div data-editorial-ignore className="flex flex-wrap gap-3"><button type="button" disabled={pagina===1} onClick={()=>setPagina(p=>p-1)} className="min-h-11 rounded-lg border border-[#4C617C] px-4 text-[#F4C64D] disabled:opacity-40">Anterior</button><button type="button" disabled={pagina===max} onClick={()=>setPagina(p=>p+1)} className="min-h-11 rounded-lg border border-[#4C617C] px-4 text-[#F4C64D] disabled:opacity-40">Próxima</button></div>}
 </section>;
}
