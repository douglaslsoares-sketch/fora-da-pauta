"use client";
import {useEffect,useRef,useState} from "react";
export default function ContrapontoAudio(props:{id:string;versao:string}){return <><PainelAudio {...props}/><PainelAudio {...props} parte="declaracao"/><PainelAudio {...props} parte="documento"/></>;}
function PainelAudio({id,versao,parte}:{id:string;versao:string;parte?:"declaracao"|"documento"}){
const [ocupado,setOcupado]=useState(false),[aviso,setAviso]=useState(""),[url,setUrl]=useState("");
const player=useRef<HTMLAudioElement>(null);
const iniciar=useRef(false);
useEffect(()=>{if(url&&iniciar.current&&player.current){iniciar.current=false;player.current.play().catch(()=>setAviso("Áudio disponível. Se o navegador bloquear a reprodução automática, pressione Play."));}},[url]);
async function testar(){
if(ocupado)return;setOcupado(true);setAviso("");
try{const r=await fetch("/api/admin/contraponto/audio?acao=conexao",{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.erro||"Falha na conexão.");setAviso("Conexão confirmada: "+d.voz+" — "+d.modelo+". Nenhuma narração gerada.");}catch(e){setAviso(e instanceof Error?e.message:"Falha na conexão.");}finally{setOcupado(false);}
}
async function executar(gerar:boolean){
if(ocupado)return;if(!gerar&&url&&player.current){player.current.currentTime=0;player.current.play().catch(()=>setAviso("Pressione Play para ouvir."));return;}if(gerar&&!window.confirm("Gerar a narração do texto salvo com a voz Roberta? A API pode ter custo."))return;
setOcupado(true);setAviso("");setUrl("");
try{if(gerar){const r=await fetch("/api/admin/contraponto/audio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,versao,parte,acao:"gerar",confirmacao:"GERAR AUDIO"})});const d=await r.json();if(!r.ok)throw Error(d.erro||"Falha na geração.");}
const r=await fetch("/api/admin/contraponto/audio?id="+encodeURIComponent(id)+(parte?"&parte="+parte:""),{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.erro);if(!d.atual){setAviso("Não há áudio atualizado. Salve o texto e gere a narração.");return;}iniciar.current=!gerar;setUrl("/api/contraponto/audio/"+id+"?v="+encodeURIComponent(d.gerado_em)+(parte?"&parte="+parte:""));setAviso("Narração da versão salva disponível — voz "+(d.voz||"anterior")+".");
}catch(e){setAviso(e instanceof Error?e.message:"Falha na operação.");}finally{setOcupado(false);}
}
return <div className="mt-4 rounded-lg bg-[#eeeee9] p-4"><p className="mb-2 text-sm font-semibold">{parte==="declaracao"?"Como surgiu a mentira?":parte==="documento"?"O que é fato?":"Narração principal"} — voz Roberta</p><p className="mb-3 text-xs">Salve o texto antes de gerar ou ouvir. A geração pode ter custo; nenhuma publicação é automática.</p><div className="flex flex-wrap gap-2">{!parte&&<button type="button" disabled={ocupado} onClick={testar} className="rounded-lg border bg-white px-4 py-3">Testar conexão</button>}<button type="button" disabled={ocupado} onClick={()=>executar(true)} className="rounded-lg bg-[#0C192B] px-4 py-3 text-white disabled:opacity-50">{ocupado?"Processando…":"Gerar áudio"}</button><button type="button" disabled={ocupado} onClick={()=>executar(false)} className="rounded-lg border bg-white px-4 py-3">Ouvir áudio salvo</button>{!parte&&<a href={"/admin/contraponto/previa/"+id} target="_blank" rel="noopener noreferrer" className="rounded-lg border bg-white px-4 py-3">Visualizar</a>}</div>{aviso&&<p role="status" className="mt-3 text-sm">{aviso}</p>}{url&&<audio ref={player} controls preload="none" src={url} className="mt-3 w-full"/>}</div>;
}
