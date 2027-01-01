"use client";
import {useEffect,useRef} from "react";
import {usePathname} from "next/navigation";
const nomes:Record<string,string>={instagram:"Instagram",facebook:"Facebook",x:"X",twitter:"X",tiktok:"TikTok",youtube:"YouTube",whatsapp:"WhatsApp",google:"Google",qr:"QR Code",qrcode:"QR Code"};
function origemExterna(){
 const fonte=new URLSearchParams(location.search).get("utm_source")?.toLowerCase()||"";
 if(Object.prototype.hasOwnProperty.call(nomes,fonte))return nomes[fonte];
 try{
  const h=new URL(document.referrer).hostname.toLowerCase();
  const tem=(d:string)=>h===d||h.endsWith("."+d);
  if(tem("foradapauta.org")||h===location.hostname)return "";
  if(tem("instagram.com"))return "Instagram";
  if(tem("facebook.com")||tem("fb.com"))return "Facebook";
  if(tem("x.com")||tem("twitter.com")||h==="t.co")return "X";
  if(tem("tiktok.com"))return "TikTok";
  if(tem("youtube.com")||h==="youtu.be")return "YouTube";
  if(tem("whatsapp.com")||h==="wa.me")return "WhatsApp";
  if(tem("google.com")||tem("google.com.br"))return "Google";
  if(tem("bing.com")||tem("duckduckgo.com"))return "Busca";
  return "Outros";
 }catch{return "";}
}
export default function SiteAudiencia(){
 const path=usePathname();
 const primeira=useRef(true);
 const ultimo=useRef<{id:string;origem:string;ultimo:number}|null>(null);
 useEffect(()=>{
  if(!path||/^\/(admin|api|pergunta)(\/|$)/.test(path))return;
  const agora=Date.now();
  let anterior=ultimo.current;
  try{const a=JSON.parse(sessionStorage.getItem("fdp-site-sessao")||"null");if(a&&typeof a.id==="string"&&typeof a.origem==="string"&&typeof a.ultimo==="number")anterior=a;}catch{}
  const novaOrigem=primeira.current?origemExterna():(nomes[new URLSearchParams(location.search).get("utm_source")?.toLowerCase()||""]||"");
  primeira.current=false;
  const ativa=anterior&&agora-anterior.ultimo<1800000;
  const dados=ativa&&(!novaOrigem||novaOrigem===anterior!.origem)?{...anterior!,ultimo:agora}:{id:crypto.randomUUID(),origem:novaOrigem||"Direto ou desconhecido",ultimo:agora};
  ultimo.current=dados;
  try{sessionStorage.setItem("fdp-site-sessao",JSON.stringify(dados));}catch{}
  let enviado=false;
  function registrar(){
   if(enviado||document.visibilityState!=="visible")return;
   enviado=true;
   void fetch("/api/audiencia/home-qr",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessao:dados.id,origem:dados.origem}),keepalive:true,credentials:"same-origin"}).catch(()=>{});
  }
  registrar();
  document.addEventListener("visibilitychange",registrar);
  return ()=>document.removeEventListener("visibilitychange",registrar);
 },[path]);
 return null;
}
