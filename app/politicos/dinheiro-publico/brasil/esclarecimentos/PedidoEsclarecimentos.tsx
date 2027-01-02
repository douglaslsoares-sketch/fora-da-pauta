"use client";

import {useEffect,useState} from "react";
import {useSearchParams} from "next/navigation";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import type {MunicipioTerritorio} from "@/lib/eleicoes/indice-territorio";
import {carregarPacote} from "@/lib/eleicoes/rastreamento-pacote";
import {destinosEsclarecimentos,textoEsclarecimento,linkWhatsAppPedido,portal,type Destino,type Etapa} from "@/lib/eleicoes/destinos-esclarecimentos";
import Link from "next/link";
import {SituacaoCanal} from "@/components/SituacaoCanal";
import {canalInforma,canalEsicLondrina,canalWhatsLondrina} from "@/lib/canais-oficiais";

const busca="/politicos/dinheiro-publico/brasil";
const etapas:[Etapa,string,string][]=[
  ["repasse","Repasse federal","Quanto foi liberado, quando e para quem?"],
  ["aplicacao","Aplicação do recurso","Como foi utilizado e o que chegou à população?"]
];
const linkClass="text-[#F4C64D] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
function Fonte(){return <a href={portal} target="_blank" rel="noopener noreferrer" className={linkClass}>fonte oficial</a>;}
function Rascunho({etapa,destino,texto,setTexto,voltar}:{etapa:Etapa;destino:Destino;texto:string;setTexto:(s:string)=>void;voltar:()=>void}){
  const [aviso,setAviso]=useState("");
  const [copiando,setCopiando]=useState(false);
  const whatsapp=destino.whatsapp;
  const linkEnvio=linkWhatsAppPedido(destino,texto);
  async function copiar(abrindoFederal=false){
    setCopiando(true);setAviso("");
    try{
      await navigator.clipboard.writeText(texto.trim());
      setAviso(abrindoFederal?"Solicitação copiada. Cole-a no formulário oficial. Nada foi enviado.":"Solicitação copiada. Nada foi enviado.");
    }catch{setAviso("Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.");}
    finally{setCopiando(false);}
  }
  return <>
    <p className="mt-4 text-sm text-[#F4C64D] font-semibold">{etapa==="repasse"?"Repasse federal":"Aplicação do recurso"}</p>
    <p className="mt-2 text-sm text-slate-300">A quem encaminhar</p>
    <h2 className="mt-1 text-lg font-bold">{destino.nome}</h2>
    <p className="mt-2 text-sm leading-relaxed text-slate-200">{destino.nota} Consulte a <Fonte/>.</p>
    {!!destino.recebedores?.length&&<div className="mt-2 text-sm text-slate-300"><p>Recebedores registrados:</p><ul className="list-disc pl-5">{destino.recebedores.map(nome=><li key={nome}>{nome}</li>)}</ul></div>}
    {etapa==="repasse"?<SituacaoCanal id={canalInforma} compacto/>:whatsapp?<SituacaoCanal id={canalWhatsLondrina} compacto/>:null}
    <label htmlFor="pedido-esclarecimentos" className="mt-5 block font-semibold">Sua solicitação</label>
    <textarea id="pedido-esclarecimentos" className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-base leading-relaxed text-[#0C192B] focus-visible:outline-2 focus-visible:outline-[#F4C64D]" rows={12} maxLength={4000} value={texto} onChange={e=>{setTexto(e.target.value);setAviso("");}}/>
    {whatsapp&&<>
      {linkEnvio?<a className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg bg-[#FF7043] px-4 py-3 font-bold text-[#0C192B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7043]" href={linkEnvio} target="_blank" rel="noopener noreferrer">Enviar à Prefeitura</a>:<button type="button" disabled className="mt-3 min-h-12 w-full rounded-lg bg-[#FF7043] px-4 py-3 font-bold text-[#0C192B] opacity-50">Enviar à Prefeitura</button>}
      <p className="mt-2 text-sm leading-relaxed text-slate-200">Abre o WhatsApp da <a className={linkClass} href={whatsapp.fonte} target="_blank" rel="noopener noreferrer">Ouvidoria de Londrina</a>, {whatsapp.exibicao}, com o texto pronto. Confirme o envio e peça o protocolo. A Ouvidoria verá seu número e poderá solicitar sua identificação.</p>
    </>}
    {whatsapp?<details className="mt-4 border-y border-[#344760] py-2">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[#F4C64D]">Prefiro usar o formulário e-SIC</summary>
      <SituacaoCanal id={canalEsicLondrina} compacto/>
      <button type="button" disabled={!texto.trim()||copiando} onClick={()=>void copiar()} className="mt-2 flex min-h-12 w-full items-center justify-center rounded-lg border border-[#FF7043] px-4 py-3 font-semibold text-[#FF7043] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#FF7043]">{copiando?"Copiando…":"Copiar solicitação"}</button>
      {aviso&&<p role="status" className="mt-2 text-sm text-slate-200">{aviso}</p>}
      <a className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg border border-[#FF7043] px-4 py-3 font-semibold text-[#FF7043] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[#FF7043]" href={destino.url} target="_blank" rel="noopener noreferrer">{destino.botao}</a>
      <p className="mt-3 mb-2 text-sm leading-relaxed text-slate-200">{destino.passos}</p>
    </details>:etapa==="repasse"?<>
      {texto.trim()?<a className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg bg-[#FF7043] px-4 py-3 font-bold text-[#0C192B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7043]" href={destino.url} target="_blank" rel="noopener noreferrer" onClick={()=>void copiar(true)}>Copiar e abrir Informa.BR</a>:<button type="button" disabled className="mt-3 min-h-12 w-full rounded-lg bg-[#FF7043] px-4 py-3 font-bold text-[#0C192B] opacity-50">Copiar e abrir Informa.BR</button>}
      {aviso&&<p role="status" className="mt-2 text-sm text-slate-200">{aviso}</p>}
      <p className="mt-2 text-sm leading-relaxed text-slate-200">{destino.passos}</p>
      <p className="mt-2 text-xs text-slate-300">Se o serviço oficial estiver indisponível, volte a esta tela e tente novamente. O protocolo é gerado somente pelo Informa.BR.</p>
      <button type="button" disabled={!texto.trim()||copiando} onClick={()=>void copiar()} className="mt-2 min-h-11 text-sm font-semibold text-[#F4C64D] underline disabled:opacity-50">{copiando?"Copiando…":"Apenas copiar solicitação"}</button>
    </>:<>
      <button type="button" disabled={!texto.trim()||copiando} onClick={()=>void copiar()} className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg bg-[#FF7043] px-4 py-3 font-bold text-[#0C192B] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7043]">{copiando?"Copiando…":"Copiar solicitação"}</button>
      {aviso&&<p role="status" className="mt-2 text-sm text-slate-200">{aviso}</p>}
      <a className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg border border-[#FF7043] px-4 py-3 font-semibold text-[#FF7043] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[#FF7043]" href={destino.url} target="_blank" rel="noopener noreferrer">{destino.botao}</a>
      <p className="mt-3 text-sm leading-relaxed text-slate-200">{destino.passos}</p>
    </>}
    <p className="mt-2 text-xs text-slate-300">O Fora da Pauta não envia automaticamente nem armazena sua solicitação.</p>
    <button type="button" onClick={voltar} className="mt-5 min-h-11 text-sm font-semibold text-[#F4C64D] underline">Escolher outro pedido</button>
  </>;
}
function ConsultaPedido({municipio,codigo}:{municipio:MunicipioTerritorio;codigo:string}){
  const [destinos,setDestinos]=useState<Record<Etapa,Destino>|null>(null);
  const [estado,setEstado]=useState<"carregando"|"pronto"|"ausente"|"erro">("carregando");
  const [etapa,setEtapa]=useState<Etapa|null>(null);
  const [rascunhos,setRascunhos]=useState<Record<Etapa,string>>(()=>({repasse:textoEsclarecimento(municipio,codigo,"repasse"),aplicacao:textoEsclarecimento(municipio,codigo,"aplicacao")}));
  useEffect(()=>{
    const ctrl=new AbortController();
    carregarPacote(municipio.uf,ctrl.signal).then(pack=>{
      if(ctrl.signal.aborted)return;
      const det=pack.municipios[municipio.ibge];
      const d=det?destinosEsclarecimentos(municipio,codigo,det):null;
      setDestinos(d);setEstado(d?"pronto":"ausente");
    }).catch(()=>{if(!ctrl.signal.aborted)setEstado("erro");});
    return ()=>ctrl.abort();
  },[municipio,codigo]);
  return <div className="mx-auto max-w-xl">
    <div className="border-b border-[#344760] pb-4">
      <p className="font-bold text-[#F4C64D]">{municipio.nome} ({municipio.uf})</p>
      <p className="mt-1 text-sm text-slate-300">Emenda federal {codigo}</p>
    </div>
    {estado==="carregando"&&<p role="status" className="mt-5 text-sm text-slate-300">Identificando os destinatários…</p>}
    {(estado==="erro"||estado==="ausente")&&<p role="status" className="mt-5 text-sm text-slate-300">{estado==="ausente"?"Esta emenda não foi localizada para o município nesta base.":"Não foi possível validar os registros. Volte ao rastreamento e tente novamente."}</p>}
    {destinos&&estado==="pronto"&&(etapa?<Rascunho key={etapa} etapa={etapa} destino={destinos[etapa]} texto={rascunhos[etapa]} setTexto={s=>setRascunhos(r=>({...r,[etapa]:s}))} voltar={()=>setEtapa(null)}/>:<>
      <h2 className="mt-6 mb-2 font-bold">O que você quer esclarecer?</h2>
      <div className="divide-y divide-[#344760] border-y border-[#344760]">
        {etapas.map(([id,titulo,desc])=><button type="button" key={id} onClick={()=>setEtapa(id)} className="w-full flex items-center gap-3 text-left py-4 min-h-14 focus-visible:outline-2 focus-visible:outline-[#FF7043]">
          <span className="flex-1"><span className="block font-bold text-[#FF7043]">{titulo}</span><span className="mt-1 block text-sm text-slate-200">{desc}</span><span className="mt-1 block text-sm text-slate-300">{destinos[id].nome}</span></span><span aria-hidden="true" className="text-[#FF7043] text-xl">›</span>
        </button>)}
      </div>
    </>)}
  </div>;
}

export function PedidoEsclarecimentos({municipios}:{municipios:MunicipioTerritorio[]}){
  const params=useSearchParams();
  const ibge=params.get("municipio")??"";
  const codigo=params.get("emenda")??"";
  const municipio=/^\d{7}$/.test(ibge)?municipios.find(m=>m.ibge===ibge):undefined;
  const valido=!!municipio&&/^\d{12}$/.test(codigo);
  const voltar=valido?busca+"?municipio="+encodeURIComponent(ibge)+"&emenda="+encodeURIComponent(codigo):busca;
  return <PaginaPoliticos titulo="Pedir esclarecimentos" voltarHref={voltar}>
    {municipio&&valido?<ConsultaPedido key={ibge+":"+codigo} municipio={municipio} codigo={codigo}/>:<div className="text-center"><p className="text-sm text-slate-300">Selecione uma emenda no rastreamento para preparar sua solicitação.</p><Link href={busca} className="mt-4 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Consultar emendas</Link></div>}
  </PaginaPoliticos>;
}
