"use client";
import {useEffect,useRef,useState} from "react";
type Plano={assinatura:string;partes:{pronta:boolean;pausa:number}[];aprovado:boolean};
const endpoint="/api/admin/novelas/audio";
async function dados(r:Response){const d=await r.json().catch(()=>null);if(!r.ok||!d)throw Error(d?.erro??"Falha na comunicação.");return d;}
function wav(partes:ArrayBuffer[],pausas:number[]){
partes=partes.map(p=>{const s=new Int16Array(p);const limite= Math.min(s.length,7200);let a=0,b=s.length;while(a<limite&&Math.abs(s[a])<180)a++;while(b>Math.max(a,s.length-limite)&&Math.abs(s[b-1])<180)b--;return b>a?p.slice(Math.max(0,a-600)*2,Math.min(s.length,b+600)*2):p;});
const total=partes.reduce((n,p,i)=>n+p.byteLength+Math.round(24*pausas[i])*2,0);
if(total>30000000||partes.some(p=>p.byteLength%2))throw Error("Áudio longo demais ou inválido.");
const bytes=new Uint8Array(total+44),d=new DataView(bytes.buffer);
const tag=(i:number,s:string)=>{for(let j=0;j<s.length;j++)bytes[i+j]=s.charCodeAt(j);};
tag(0,"RIFF");d.setUint32(4,total+36,true);tag(8,"WAVE");tag(12,"fmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,24000,true);d.setUint32(28,48000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);tag(36,"data");d.setUint32(40,total,true);
let pos=44;partes.forEach((p,i)=>{pos+=Math.round(24*pausas[i])*2;bytes.set(new Uint8Array(p),pos);pos+=p.byteLength;});
return new Blob([bytes],{type:"audio/wav"});
}
export default function NovelaAudio({numero,titulo}:{numero:number;titulo:string}){
const [plano,setPlano]=useState<Plano|null>(null),[ocupado,setOcupado]=useState(false),[aviso,setAviso]=useState(""),[url,setUrl]=useState(""),[teste,setTeste]=useState(false);
const objeto=useRef(""),cancelar=useRef(false),montado=useRef(true),emCurso=useRef(false);
useEffect(()=>{montado.current=true;return()=>{montado.current=false;cancelar.current=true;if(objeto.current)URL.revokeObjectURL(objeto.current);};},[]);
function limpar(){if(objeto.current)URL.revokeObjectURL(objeto.current);objeto.current="";setUrl("");}
async function consultar(){const p=await dados(await fetch(endpoint+"?numero="+numero,{cache:"no-store"})) as Plano;if(montado.current)setPlano(p);return p;}
async function post(p:Plano,acao:string,parte?:number){return dados(await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({numero,assinatura:p.assinatura,acao,parte})}));}
async function executar(acao:"consultar"|"gerar"|"ouvir"|"aprovar"|"teste"){
if(emCurso.current)return;
if(acao==="teste"&&!window.confirm("Gerar somente as primeiras seis falas para avaliar a naturalidade? A API pode cobrar pelas novas falas."))return;
if(acao==="gerar"&&!window.confirm("Gerar as falas que faltam da versão salva? A API de voz pode cobrar pelas novas gerações."))return;
if(acao==="aprovar"&&!window.confirm("Você ouviu e aprova esta versão das vozes? Isso não publica o capítulo."))return;
emCurso.current=true;cancelar.current=false;setOcupado(true);setAviso("");if(acao!=="aprovar"){limpar();setTeste(false);}
try{
let p=await consultar();
if(acao==="gerar"||acao==="teste"){
const total=acao==="teste"?Math.min(6,p.partes.length):p.partes.length;
for(let i=0;i<total;i++){
if(cancelar.current)break;
if(!p.partes[i].pronta){setAviso("Gerando fala "+(i+1)+" de "+p.partes.length+"…");await post(p,"gerar",i);p={...p,partes:p.partes.map((f,j)=>j===i?{...f,pronta:true}:f)};if(montado.current)setPlano(p);}
}
await consultar();if(acao==="teste"&&!cancelar.current){const trechos:ArrayBuffer[]=[];for(let i=0;i<total;i++){if(cancelar.current)return;const q=new URLSearchParams({numero:String(numero),parte:String(i),assinatura:p.assinatura});const r=await fetch(endpoint+"?"+q,{cache:"no-store"});if(!r.ok)throw Error("Não foi possível carregar a amostra.");trechos.push(await r.arrayBuffer());}if(!montado.current||cancelar.current)return;const u=URL.createObjectURL(wav(trechos,p.partes.slice(0,total).map(f=>f.pausa)));objeto.current=u;setUrl(u);setTeste(true);setAviso("Teste de interpretação pronto. Ouça as primeiras falas.");}else setAviso(cancelar.current?"Geração interrompida. As falas salvas serão reaproveitadas.":"Falas geradas. Clique em Ouvir.");
}else if(acao==="ouvir"){
if(!p.partes.every(f=>f.pronta))throw Error("Gere primeiro todas as falas.");
const partes:ArrayBuffer[]=[];
for(let i=0;i<p.partes.length;i++){
if(cancelar.current)return;
setAviso("Montando áudio: "+(i+1)+" de "+p.partes.length);
const q=new URLSearchParams({numero:String(numero),parte:String(i),assinatura:p.assinatura});
const r=await fetch(endpoint+"?"+q,{cache:"no-store"});if(!r.ok)throw Error("Não foi possível carregar a fala "+(i+1)+".");
partes.push(await r.arrayBuffer());
}
const atual=await consultar();if(atual.assinatura!==p.assinatura)throw Error("O roteiro mudou. Monte o áudio novamente.");
if(!montado.current||cancelar.current)return;
const u=URL.createObjectURL(wav(partes,p.partes.map(f=>f.pausa)));objeto.current=u;setUrl(u);setAviso("Áudio de diálogos pronto para revisão.");
}else if(acao==="aprovar"){
if(teste||!plano||plano.assinatura!==p.assinatura||!url)throw Error("Ouça a versão atual antes de aprovar.");
await post(p,"aprovar");await consultar();setAviso("Versão das vozes aprovada. Nada publicado.");
}else setAviso("Situação atualizada.");
}catch(e){if(montado.current){setAviso(e instanceof Error?e.message:"Falha na operação.");try{await consultar();}catch{}}}finally{emCurso.current=false;if(montado.current)setOcupado(false);}
}
const prontas=plano?.partes.filter(p=>p.pronta).length??0;
const btn="rounded-lg border border-black/20 bg-white px-4 py-3 text-sm font-semibold disabled:opacity-50";
return <div className="mt-5 rounded-lg border border-black/10 bg-[#eeeee9] p-4 space-y-3"><h3 className="font-bold">Áudio — {titulo}</h3><p className="text-sm text-black/65">Usa o roteiro salvo e as vozes permanentes. As indicações de cena não são narradas; por enquanto viram pausas. Sem trilha nem efeitos reais.</p><div className="flex flex-wrap gap-2"><button type="button" className={btn} disabled={ocupado} onClick={()=>executar("consultar")}>Consultar áudio</button><button type="button" className={btn} disabled={ocupado} onClick={()=>executar("teste")}>Testar conversa</button><button type="button" className={btn} disabled={ocupado} onClick={()=>executar("gerar")}>Gerar áudio</button><button type="button" className={btn} disabled={ocupado||!plano||prontas!==plano.partes.length} onClick={()=>executar("ouvir")}>Ouvir</button><button type="button" className={btn} disabled={ocupado||!url||teste||plano?.aprovado} onClick={()=>executar("aprovar")}>Aprovar áudio</button>{ocupado&&<button type="button" className={btn} onClick={()=>{cancelar.current=true;setAviso("Interrompendo após o trecho atual…");}}>Interromper</button>}</div>{plano&&<p className="text-sm">{prontas} de {plano.partes.length} falas prontas · {plano.aprovado?"Vozes aprovadas":"Aguardando aprovação"}</p>}{aviso&&<p role="status" className="text-sm">{aviso}</p>}{url&&<><audio controls src={url} className="w-full"/><a href={url} download={teste?"teste-conversa.wav":"novela-dialogos.wav"} className="inline-block text-sm font-semibold underline">Baixar áudio WAV</a></>}<p className="text-xs text-black/60">Salve alterações no roteiro antes de gerar. Vozes sintetizadas por IA. A aprovação é apenas interna.</p></div>;
}
