"use client";
import {useEffect,useRef,useState} from "react";

const opcoes=["marin","cedar","coral","nova","onyx","echo","sage","shimmer","ash","alloy"];
const sugeridas:Record<string,string[]>={Maria:["coral","nova","shimmer"],João:["cedar","onyx","echo"],Narradora:["marin","sage","coral"],Rádio:["ash","onyx","alloy"]};
const perfis:Record<string,string>={Maria:"maria",João:"joao",Narradora:"narradora",Rádio:"radio"};
export default function NovelaVoz({nome,valor}:{nome:string;valor:string}){
const recomendadas=sugeridas[nome]??["marin","cedar","coral"];
const [voz,setVoz]=useState(opcoes.includes(valor)?valor:"");
const [aviso,setAviso]=useState("");
const [ocupado,setOcupado]=useState(false);
const [url,setUrl]=useState("");
const atual=useRef("");
const ativo=useRef(true);
useEffect(()=>{ativo.current=true;return()=>{ativo.current=false;if(atual.current)URL.revokeObjectURL(atual.current);};},[]);
function limpar(){if(atual.current)URL.revokeObjectURL(atual.current);atual.current="";setUrl("");}
async function ouvir(){
if(!voz||ocupado)return;
if(!window.confirm("Ouvir esta voz? Se ainda não houver amostra salva, será feita uma geração de áudio pela API, que pode ter custo."))return;
setOcupado(true);setAviso("");limpar();
try{
const r=await fetch("/api/admin/novelas/vozes",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({voz,perfil:perfis[nome]??"outro"})});
if(!r.ok){const d=await r.json().catch(()=>null);throw Error(d?.erro??"Não foi possível obter o áudio.");}
const blob=await r.blob();if(!ativo.current)return;
const u=URL.createObjectURL(blob);atual.current=u;setUrl(u);setAviso("Amostra pronta. Use o player para ouvir.");
}catch(e){if(ativo.current)setAviso(e instanceof Error?e.message:"Falha no teste de voz.");}finally{if(ativo.current)setOcupado(false);}
}
return <div className="space-y-3"><label className="block text-sm font-semibold">Voz do personagem<select name="voz" value={voz} disabled={ocupado} onChange={e=>{setVoz(e.target.value);limpar();setAviso("");}} className="mt-2 block w-full rounded-lg border border-black/20 bg-white p-3 font-normal"><option value="">A definir</option><optgroup label="Sugestões para este personagem">{recomendadas.map(v=><option key={v} value={v}>{v[0].toUpperCase()+v.slice(1)}</option>)}</optgroup><optgroup label="Outras vozes">{opcoes.filter(v=>!recomendadas.includes(v)).map(v=><option key={v} value={v}>{v[0].toUpperCase()+v.slice(1)}</option>)}</optgroup></select></label>
{ocupado&&<input type="hidden" name="voz" value={voz}/>}
<button type="button" disabled={!voz||ocupado} onClick={ouvir} className="rounded-lg border border-black/20 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50">{ocupado?"Preparando amostra…":"Experimentar voz"}</button>
{aviso&&<p role="status" className="text-sm text-black/65">{aviso}</p>}
{url&&<audio controls preload="auto" src={url} className="w-full"/>}
<p className="text-xs text-black/60">Escolha uma voz, ouça a amostra e clique em Salvar personagem para manter essa escolha. A amostra é reutilizada nos próximos testes da mesma voz e perfil.</p></div>;
}
