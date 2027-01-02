"use client";

import {useEffect,useState} from "react";
import {obterCanal,historicoCanal,descricaoEstado,dataObservacao,type ObservacaoCanal} from "@/lib/canais-oficiais";
const base="/politicos/canais-atendimento";
const classeLink="text-[#F4C64D] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
function metodo(o:ObservacaoCanal){return o.metodo==="http"?"Verificação técnica":o.metodo==="teste-celular"?"Teste no celular":"Verificação por navegação";}
export function SituacaoCanal({id,compacto=false}:{id:string;compacto?:boolean}){
  const canal=obterCanal(id);
  const [dados,setDados]=useState<ObservacaoCanal[]|null>(null);
  const [estado,setEstado]=useState<"carregando"|"pronto"|"erro">("carregando");
  const [persistido,setPersistido]=useState<boolean|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    setDados(null);setEstado("carregando");setPersistido(null);
    fetch("/api/canais-oficiais?id="+encodeURIComponent(id),{signal:controller.signal}).then(async r=>{
      if(!r.ok)throw Error("HTTP");
      const j=await r.json();
      if(j.id!==id||!Array.isArray(j.historico))throw Error("Resposta inválida");
      if(!controller.signal.aborted){setDados(j.historico);setPersistido(j.historicoTecnicoDisponivel===true);setEstado("pronto");}
    }).catch(()=>{if(!controller.signal.aborted)setEstado("erro");});
    return ()=>controller.abort();
  },[id]);
  if(!canal)return null;
  const historico=dados??historicoCanal(id);
  const funcional=historico.find(o=>o.metodo!=="http");
  const tecnica=historico.find(o=>o.metodo==="http");
  const falhaTecnica=tecnica?.estado==="falha-observada"&&(!funcional||Date.parse(tecnica.verificadoEm)>=Date.parse(funcional.verificadoEm));
  const alerta=falhaTecnica?tecnica:funcional?.estado==="falha-observada"?funcional:undefined;
  const informacao=alerta??funcional??tecnica;
  if(compacto)return <aside aria-label={"Situação do canal "+canal.nome} className={alerta?"mt-4 border-l-4 border-[#FF7043] bg-[#14253A] px-3 py-3":"mt-3 text-sm text-slate-300"}>
    {alerta?<><p className="font-bold text-[#FF8A65]">Alerta: falha de acesso observada</p><p className="mt-1 text-sm text-slate-200">{canal.nome} · {dataObservacao(alerta.verificadoEm)}</p><p className="mt-1 text-sm text-slate-200">{alerta.detalhe}</p><p className="mt-1 text-xs text-slate-300">A situação pode ter mudado desde a verificação.</p></>:<p>{canal.nome}: {informacao?descricaoEstado(informacao.estado):"ainda sem verificação"}{informacao?" · "+dataObservacao(informacao.verificadoEm):""}. {funcional?.estado==="acesso-observado"?"Protocolo e resposta não verificados.":""}</p>}
    {estado==="erro"&&<p className="mt-1 text-xs text-slate-300">Não foi possível atualizar esta consulta. Veja o registro anterior.</p>}
    <a href={base+"#"+id} target="_blank" rel="noopener noreferrer" className={"mt-2 inline-flex min-h-11 items-center text-sm "+classeLink}>Ver histórico do canal</a>
  </aside>;
  return <section id={id} className="scroll-mt-5 border-b border-[#344760] py-5">
    <h2 className="text-lg font-bold">{canal.nome}</h2>
    <p className="mt-1 text-sm text-slate-300">{canal.esfera} · {canal.responsavel}</p>
    {informacao&&<div className={"mt-3 border-l-4 pl-3 "+(alerta?"border-[#FF7043]":"border-[#4C617C]")}>
      <p className={"font-semibold "+(alerta?"text-[#FF8A65]":"text-white")}>{descricaoEstado(informacao.estado)}</p>
      <p className="mt-1 text-xs text-slate-300">{metodo(informacao)} · {dataObservacao(informacao.verificadoEm)}</p>
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{informacao.detalhe}</p>
      {alerta&&<p className="mt-2 text-xs text-slate-300">Registro de uma falha observada no horário indicado; não prova que ela persiste nem permite atribuir intenção ao órgão.</p>}
    </div>}
    {tecnica&&tecnica!==informacao&&<p className="mt-3 text-sm text-slate-300">Última verificação técnica · {dataObservacao(tecnica.verificadoEm)}: {tecnica.detalhe}</p>}
    {!canal.urlVerificacao&&<p className="mt-2 text-sm text-slate-300">O atendimento pelo WhatsApp não pode ser verificado automaticamente sem enviar mensagem.</p>}
    {estado==="carregando"&&<p role="status" className="mt-2 text-xs text-slate-300">Consultando verificações…</p>}
    {estado==="erro"&&<p role="status" className="mt-2 text-sm text-slate-300">Não foi possível atualizar a consulta do Fora da Pauta. Isso não indica falha do órgão.</p>}
    {persistido===false&&canal.urlVerificacao&&estado==="pronto"&&<p className="mt-2 text-xs text-slate-300">Histórico de verificações automáticas ainda não disponível; registros de navegação preservados.</p>}
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
      <a className={"inline-flex min-h-11 items-center text-sm font-semibold "+classeLink} href={canal.url} target="_blank" rel="noopener noreferrer">Abrir canal oficial</a>
      <a className={"inline-flex min-h-11 items-center text-sm "+classeLink} href={canal.fonte} target="_blank" rel="noopener noreferrer">Fonte do canal</a>
    </div>
    <details className="mt-2">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[#F4C64D]">Histórico de verificações</summary>
      {!historico.length?<p className="mt-2 text-sm text-slate-300">Ainda não há registros.</p>:<ul className="divide-y divide-[#344760]">{historico.slice(0,31).map((o,i)=><li key={o.verificadoEm+":"+o.metodo+":"+i} className="py-3 text-sm"><p className="font-semibold">{descricaoEstado(o.estado)}</p><p className="text-xs text-slate-300">{metodo(o)} · {dataObservacao(o.verificadoEm)}</p><p className="mt-1 text-slate-200">{o.detalhe}</p><a className={"mt-1 inline-flex min-h-11 items-center text-xs "+classeLink} href={o.fonte} target="_blank" rel="noopener noreferrer">Endereço verificado</a></li>)}</ul>}
    </details>
  </section>;
}
