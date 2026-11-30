"use client";
import {useEffect,useRef} from "react";
export function HomeQr(){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const fonte=new URLSearchParams(location.search).get("utm_source")?.toLowerCase();
  const nomes:Record<string,string>={instagram:"Instagram",facebook:"Facebook",x:"X",twitter:"X",tiktok:"TikTok",youtube:"YouTube",whatsapp:"WhatsApp",google:"Google",qr:"QR Code",qrcode:"QR Code"};
  const origem=fonte?nomes[fonte]:undefined;
  if(!origem)return;
  let id=crypto.randomUUID();
  try{
   const anterior=JSON.parse(sessionStorage.getItem("fdp-audiencia-sessao")||"null");
   if(anterior&&typeof anterior.id==="string"&&Date.now()-anterior.ultimo<1800000)id=anterior.id;
   sessionStorage.setItem("fdp-audiencia-sessao",JSON.stringify({id,ultimo:Date.now(),origem}));
  }catch{}
  if(origem==="QR Code")void fetch("/api/audiencia/home-qr",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessao:id}),keepalive:true,credentials:"same-origin"}).catch(()=>{});
 },[]);
 return <div className="flex justify-center"><button type="button" aria-label="Mostrar QR Code do Fora da Pauta" onClick={()=>dialog.current?.showModal()} className="flex min-h-14 flex-col items-center justify-center gap-1 px-4 text-xs text-slate-300 hover:text-white focus-visible:outline focus-visible:outline-[#F4C64D]"><svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="#F4C64D" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="2" width="8" height="8"/><rect x="14" y="2" width="8" height="8"/><rect x="2" y="14" width="8" height="8"/><path d="M5 5h2v2H5zM17 5h2v2h-2zM5 17h2v2H5zM14 14h4v4h-4zM22 14v4M14 22h4M22 22h-1"/></svg>QR Code</button><dialog ref={dialog} aria-label="QR Code do Fora da Pauta" className="fixed inset-0 m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-2xl bg-[#0C192B] p-5 text-center text-white backdrop:bg-black/80"><h2 className="mb-3 text-lg font-bold">ForaDaPauta.org</h2><img src="/marca/qr-home.svg" width="300" height="300" alt="QR Code para acessar o Fora da Pauta" className="mx-auto h-auto w-full max-w-[300px] bg-white"/><p className="my-3 text-sm">Aponte a câmera do celular.</p><button type="button" onClick={()=>dialog.current?.close()} className="rounded-xl bg-[#F4C64D] px-6 py-3 font-bold text-[#0C192B]">Fechar</button></dialog></div>
}
