"use client";
import {useEffect,useRef} from "react";

type Evento="visita"|"leitura"|"audio"|"compartilhar";
function origem(){
 const nomes:Record<string,string>={instagram:"Instagram",facebook:"Facebook",x:"X",twitter:"X",tiktok:"TikTok",youtube:"YouTube",whatsapp:"WhatsApp",google:"Google",qr:"QR Code",qrcode:"QR Code"};
 const fonte=new URLSearchParams(location.search).get("utm_source")?.toLowerCase()||"";
 if(nomes[fonte])return nomes[fonte];
 if(!document.referrer)return "Direto ou desconhecido";
 try{
  const h=new URL(document.referrer).hostname.toLowerCase();
  const pertence=(d:string)=>h===d||h.endsWith("."+d);
  if(pertence("foradapauta.org"))return "Site interno";
  if(pertence("instagram.com"))return "Instagram";
  if(pertence("facebook.com")||pertence("fb.com"))return "Facebook";
  if(pertence("x.com")||pertence("twitter.com")||h==="t.co")return "X";
  if(pertence("tiktok.com"))return "TikTok";
  if(pertence("youtube.com")||h==="youtu.be")return "YouTube";
  if(pertence("whatsapp.com")||h==="wa.me")return "WhatsApp";
  if(pertence("google.com")||pertence("google.com.br"))return "Google";
  if(pertence("bing.com")||pertence("duckduckgo.com"))return "Busca";
  return "Outros";
 }catch{return "Direto ou desconhecido";}
}
export default function EditorialAudiencia({slug}:{slug:string}){
 const dados=useRef<{slug:string;visita:string;sessao:string;origem:string}|null>(null);
 useEffect(()=>{
  if(!dados.current||dados.current.slug!==slug){
   let sessao=crypto.randomUUID();
   let origemAtual=origem();
   try{
    const anterior=JSON.parse(sessionStorage.getItem("fdp-audiencia-sessao")||"null");
    const entrada=JSON.parse(sessionStorage.getItem("fdp-site-sessao")||"null");
    if(entrada&&typeof entrada.origem==="string"&&Date.now()-entrada.ultimo<30*60*1000&&!new URLSearchParams(location.search).get("utm_source")&&(origemAtual==="Site interno"||origemAtual==="Direto ou desconhecido"))origemAtual=entrada.origem;
    if(anterior&&typeof anterior.id==="string"&&Date.now()-anterior.ultimo<30*60*1000){sessao=anterior.id;if(["Instagram","Facebook","X","TikTok","YouTube","WhatsApp","Google","Busca","QR Code","Outros"].includes(anterior.origem)&&!new URLSearchParams(location.search).get("utm_source")&&(origemAtual==="Site interno"||origemAtual==="Direto ou desconhecido"))origemAtual=anterior.origem;}
    sessionStorage.setItem("fdp-audiencia-sessao",JSON.stringify({id:sessao,ultimo:Date.now(),origem:origemAtual}));
   }catch{}
   dados.current={slug,visita:crypto.randomUUID(),sessao,origem:origemAtual};
  }
  const atual=dados.current;
  function enviar(evento:Evento){
   void fetch("/api/editoriais/audiencia",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...atual,evento}),keepalive:true,credentials:"same-origin"}).catch(()=>{});
  }
  let iniciou=false;
  function visivel(){if(!iniciou&&document.visibilityState==="visible"){iniciou=true;enviar("visita");}}
  function clique(e:MouseEvent){
   const alvo=e.target instanceof Element?e.target.closest("a,button"):null;
   if(alvo?.getAttribute("href")==="#texto")enviar("leitura");
   if(alvo?.getAttribute("href")?.startsWith("https://wa.me/?text="))enviar("compartilhar");
  }
  function audio(e:Event){if(e.target instanceof HTMLAudioElement&&e.target.closest("main"))enviar("audio");}
  visivel();
  document.addEventListener("visibilitychange",visivel);
  document.addEventListener("click",clique,true);
  document.addEventListener("playing",audio,true);
  return ()=>{document.removeEventListener("visibilitychange",visivel);document.removeEventListener("click",clique,true);document.removeEventListener("playing",audio,true);};
 },[slug]);
 return null;
}
