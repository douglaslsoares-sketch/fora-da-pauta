"use client";

import {useState} from "react";
import {useSearchParams} from "next/navigation";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import type {MunicipioTerritorio} from "@/lib/eleicoes/indice-territorio";
import Link from "next/link";

const busca="/politicos/dinheiro-publico/brasil";
function Rascunho({municipio,codigo}:{municipio:MunicipioTerritorio;codigo:string}){
  const local=municipio.nome+" ("+municipio.uf+")";
  const inicial=`Solicito esclarecimentos sobre a emenda federal de código ${codigo}, referente a ${local}.

1. Qual é a finalidade prevista e qual órgão é responsável pela execução?
2. Quais são os valores autorizados, empenhados, liquidados e pagos, incluindo os restos a pagar pagos separadamente?
3. Quais instituições receberam os recursos e por meio de quais instrumentos?
4. Qual é a situação da execução? Onde posso consultar os documentos que demonstram a aplicação dos recursos e a entrega à população, quando houver?

Agradeço a indicação dos documentos e das fontes oficiais correspondentes.`;
  const [texto,setTexto]=useState(inicial);
  const [aviso,setAviso]=useState("");
  const [copiando,setCopiando]=useState(false);
  async function copiar(){
    setCopiando(true);setAviso("");
    try{
      await navigator.clipboard.writeText(texto.trim());
      setAviso("Solicitação copiada. Nada foi enviado.");
    }catch{setAviso("Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.");}
    finally{setCopiando(false);}
  }
  return <div className="mx-auto max-w-xl">
    <div className="border-b border-[#344760] pb-4">
      <p className="font-bold text-[#F4C64D]">{local}</p>
      <p className="mt-1 text-sm text-slate-300">Emenda federal {codigo}</p>
    </div>
    <p className="mt-4 text-sm leading-relaxed text-slate-200">Confira a identificação na <a href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">fonte oficial</a>. Edite a solicitação e copie-a para o canal do órgão responsável.</p>
    <label htmlFor="pedido-esclarecimentos" className="mt-4 block font-semibold">Sua solicitação</label>
    <textarea id="pedido-esclarecimentos" className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-base leading-relaxed text-[#0C192B] focus-visible:outline-2 focus-visible:outline-[#F4C64D]" rows={13} maxLength={4000} value={texto} onChange={e=>{setTexto(e.target.value);setAviso("");}}/>
    <button type="button" disabled={!texto.trim()||copiando} onClick={()=>void copiar()} className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg bg-[#FF7043] px-4 py-3 font-bold text-[#0C192B] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7043]">{copiando?"Copiando…":"Copiar solicitação"}</button>
    {aviso&&<p role="status" className="mt-2 text-sm text-slate-200">{aviso}</p>}
    <a className="mt-3 flex min-h-12 w-full items-center justify-center rounded-lg border border-[#F4C64D] px-4 py-3 font-semibold text-[#F4C64D] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[#F4C64D]" href="https://falabr.cgu.gov.br/" target="_blank" rel="noopener noreferrer">Abrir Fala.BR</a>
    <p className="mt-3 text-xs leading-relaxed text-slate-300">No canal oficial, escolha o órgão federal responsável pelo recurso. O Fora da Pauta não envia nem armazena sua solicitação.</p>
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
    {municipio&&valido?<Rascunho key={ibge+":"+codigo} municipio={municipio} codigo={codigo}/>:<div className="text-center"><p className="text-sm text-slate-300">Selecione uma emenda no rastreamento para preparar sua solicitação.</p><Link href={busca} className="mt-4 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Consultar emendas</Link></div>}
  </PaginaPoliticos>;
}
