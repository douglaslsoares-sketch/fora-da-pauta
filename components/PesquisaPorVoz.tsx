"use client";
import { useEffect, useRef, useState } from "react";
type ResultadoVoz = ArrayLike<{transcript:string}> & {isFinal?:boolean};
type Reconhecimento = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: {results: ArrayLike<ResultadoVoz>})=>void)|null; onerror: ((e: {error?:string})=>void)|null; onend: (()=>void)|null; start():void; abort():void };
export function PesquisaPorVoz({onTexto, onParcial, onInicio, onFim, compacto=false, alvo="representante"}:{onTexto:(texto:string)=>void; onParcial?:(texto:string)=>void; onInicio?:()=>void; onFim?:()=>void; compacto?:boolean; alvo?:"representante"|"municipio"|"emenda"}) {
  const municipio=alvo==="municipio";
  const emenda=alvo==="emenda";
  const campo=municipio?"campo do município":emenda?"campo de emendas":"campo de pesquisa";
  const ref=useRef<Reconhecimento|null>(null);
  const cancelado=useRef(false);
  const [ouvindo,setOuvindo]=useState(false);
  const [aviso,setAviso]=useState("");
  useEffect(()=>()=>{if(ref.current){ref.current.onend=null;ref.current.onerror=null;ref.current.onresult=null;ref.current.abort();}},[]);
  function iniciar(){
    if(ouvindo){cancelado.current=true;ref.current?.abort();setOuvindo(false);onFim?.();return;}
    const w=window as unknown as {SpeechRecognition?:new()=>Reconhecimento;webkitSpeechRecognition?:new()=>Reconhecimento};
    const Classe=w.SpeechRecognition||w.webkitSpeechRecognition;
    if(!Classe){setAviso(`Pesquisa por voz indisponível neste navegador. Use o ${campo}.`);return;}
    setAviso("");
    cancelado.current=false;
    try {
      const r=new Classe();ref.current=r;r.lang="pt-BR";r.continuous=false;r.interimResults=!!onParcial;
      let ultimo="", finalizado=false, falhou=false;
      r.onresult=e=>{
        if(ref.current!==r||cancelado.current)return;
        const resultados=Array.from(e.results);
        const texto=resultados.map(item=>item[0]?.transcript??"").join(" ").trim();
        if(!texto)return;
        ultimo=texto;
        if(resultados.every(item=>item.isFinal!==false)){finalizado=true;onTexto(texto);}
        else onParcial?.(texto);
      };
      r.onerror=e=>{
        if(ref.current!==r)return;
        falhou=true;setOuvindo(false);onFim?.();
        if(cancelado.current||e.error==="aborted")return;
        const mensagens:Record<string,string>={
          "not-allowed":"O microfone não foi autorizado. Permita o acesso ou abra o site no Chrome.",
          "service-not-allowed":"O navegador não liberou o reconhecimento de voz. Abra o site no Chrome.",
          "audio-capture":"O microfone não está disponível. Verifique se outro aplicativo está usando o microfone.",
          "no-speech":"Não ouvi nenhuma fala. Toque em Voz e fale novamente.",
          "network":"O serviço de reconhecimento não conseguiu se conectar. Verifique a internet ou tente pelo Chrome.",
          "language-not-supported":"O reconhecimento de voz em português não está disponível neste navegador.",
        };
        setAviso(`${mensagens[e.error??""]??"Não foi possível reconhecer a voz. Tente novamente."} Você também pode usar o ${campo}.`);
      };
      r.onend=()=>{
        if(ref.current!==r)return;
        setOuvindo(false);ref.current=null;onFim?.();
        if(!cancelado.current&&!falhou&&!finalizado){
          if(ultimo)onTexto(ultimo);
          else setAviso(`Não ouvi nenhuma fala. Tente novamente ou use o ${campo}.`);
        }
      };
      setOuvindo(true);r.start();onInicio?.();
    }catch{ref.current=null;setOuvindo(false);onFim?.();setAviso(`Não foi possível iniciar o microfone. Use o ${campo}.`);}
  }
  if(compacto) return <div className="contents">
    <button type="button" onClick={iniciar} aria-pressed={ouvindo} aria-label={ouvindo?"Cancelar pesquisa por voz":municipio?"Pesquisar município por voz":emenda?"Pesquisar emendas por voz":"Pesquisar por voz"} className={`col-start-2 row-start-1 flex min-h-14 min-w-[74px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D] ${ouvindo?"bg-[#F4C64D] text-[#0C192B]":"bg-[#24364B] text-[#F4C64D] hover:bg-[#304965]"}`}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>
      {ouvindo?"Parar":"Voz"}
    </button>
    {(ouvindo||aviso)&&<p role="status" className="col-span-2 text-sm leading-5 text-slate-200">{ouvindo?emenda?"Ouvindo… Fale o autor, a finalidade ou a instituição.":`Ouvindo… Fale o nome ${municipio?"do município":"do representante"}.`:aviso}</p>}
  </div>;
  return <div className="mb-3"><button type="button" onClick={iniciar} aria-pressed={ouvindo} className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#24364B] px-4 py-3 font-medium text-white"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg>{ouvindo?"Ouvindo… Toque para cancelar":"Pesquisar por voz"}</button>{aviso&&<p role="status" className="mt-2 text-sm text-white">{aviso}</p>}<p className="my-2 text-center text-sm text-slate-300">ou</p></div>;
}
