"use client";

import { useEffect, useRef, useState } from "react";
type Estado = "carregando" | "disponivel" | "ativo" | "bloqueado" | "incompativel" | "erro";
type Resposta = { publica?:string; ativo?:boolean; ok?:boolean; erro?:string };
const api="/api/avisos", chaveRecusa="fdp.avisos.publicacoes.decisao.v1";

function instalado() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & {standalone?:boolean}).standalone===true;
}
function suporta() {
  return "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
}
function registrarDecisao() { try { localStorage.setItem(chaveRecusa,"1"); } catch {} }
function jaDecidiu() { try { return localStorage.getItem(chaveRecusa)==="1"; } catch { return false; } }
function bytes(chave:string) {
  const b=chave.replace(/-/g,"+").replace(/_/g,"/");
  return Uint8Array.from(atob(b.padEnd(Math.ceil(b.length/4)*4,"=")),c=>c.charCodeAt(0));
}
async function chamar(acao:string,inscricao:PushSubscription):Promise<Resposta> {
  const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({acao,inscricao:inscricao.toJSON()})});
  const d=await r.json() as Resposta;
  if(!r.ok) throw Error(d.erro||"O canal de avisos está temporariamente indisponível.");
  return d;
}
function versao(worker:ServiceWorker|null) {
  if(!worker) return Promise.resolve(false);
  return new Promise<boolean>(resolve=>{
    const canal=new MessageChannel();
    const t=setTimeout(()=>{canal.port1.close();resolve(false)},700);
    canal.port1.onmessage=e=>{clearTimeout(t);canal.port1.close();resolve(e.data==="fdp-avisos-v1")};
    worker.postMessage("fdp-versao-avisos", [canal.port2]);
  });
}
async function prepararWorker() {
  const reg=await navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"});
  // Evita que um worker antigo trate um aviso de publicação como comentário.
  if(!await versao(reg.active)) {
    await reg.update().catch(()=>{});
    for(let i=0;i<10;i++) {
      if(await versao(reg.active)) return reg;
      await new Promise(r=>setTimeout(r,250));
    }
    throw Error("Atualize o aplicativo e tente novamente.");
  }
  return reg;
}

export default function CanalAvisos({previa=false,modo="instalacao"}:{previa?:boolean;modo?:"instalacao"|"administracao"}) {
  const [estado,setEstado]=useState<Estado>("carregando");
  const [ocupado,setOcupado]=useState(false);
  const [mensagem,setMensagem]=useState("");
  const [convite,setConvite]=useState(false);
  const reg=useRef<ServiceWorkerRegistration|null>(null);
  const publica=useRef("");
  const emAndamento=useRef(false);
  const instaladoAgora=useRef(false);
  const modal=useRef<HTMLDialogElement>(null);

  useEffect(()=>{
    if(previa)return;
    let vivo=true, iniciou=false;
    async function iniciar() {
      if(iniciou||!vivo)return;
      iniciou=true;
      if(!suporta()) { if(vivo)setEstado("incompativel");return; }
      if(Notification.permission==="denied"){if(vivo)setEstado("bloqueado");return;}
      try {
        const r=await fetch(api,{cache:"no-store"});
        const d=await r.json() as Resposta;
        if(!r.ok||!d.publica)throw Error(d.erro||"Canal temporariamente indisponível.");
        const sw=await prepararWorker();
        publica.current=d.publica;reg.current=sw;
        const sub=await sw.pushManager.getSubscription();
        const ativa=sub&&Notification.permission==="granted"?(await chamar("consultar",sub)).ativo:false;
        if(!vivo)return;
        setEstado(ativa?"ativo":"disponivel");
        if(ativa)registrarDecisao();
      }catch{if(vivo)setEstado("erro");}
    }
    // Quem já recebe avisos pode interrompê-los também ao voltar pelo navegador,
    // inclusive depois de desinstalar o aplicativo. Não pede nova permissão.
    async function verificarInscricaoExistente() {
      if(!suporta()||Notification.permission!=="granted")return;
      try {
        const sw=await navigator.serviceWorker.getRegistration("/");
        const sub=await sw?.pushManager.getSubscription();
        if(!vivo||iniciou||!sw||!sub)return;
        const ativa=(await chamar("consultar",sub)).ativo;
        if(!vivo||iniciou)return;
        if(ativa){reg.current=sw;registrarDecisao();setEstado("ativo");}
      }catch{}
    }
    if(modo==="administracao"||(instalado()&&!jaDecidiu()))void iniciar();
    else void verificarInscricaoExistente();
    function aposInstalar(){
      if(modo!=="instalacao")return;
      instaladoAgora.current=true;
      if(!jaDecidiu())void iniciar();
    }
    function fecharSeDecidido(e:StorageEvent){if(e.key===chaveRecusa&&jaDecidiu())setConvite(false);}
    window.addEventListener("appinstalled",aposInstalar);
    window.addEventListener("storage",fecharSeDecidido);
    return()=>{vivo=false;window.removeEventListener("appinstalled",aposInstalar);window.removeEventListener("storage",fecharSeDecidido)};
  },[previa,modo]);

  useEffect(()=>{
    if(previa||modo!=="instalacao")return;
    function oferecer(){
      if(estado==="disponivel"&&(instalado()||instaladoAgora.current)&&(window.location.pathname==="/"||window.location.hash==="#menu")&&!jaDecidiu())setConvite(true);
    }
    oferecer();window.addEventListener("hashchange",oferecer);
    return()=>window.removeEventListener("hashchange",oferecer);
  },[estado,previa,modo]);
  useEffect(()=>{
    if(convite&&estado==="disponivel"&&!modal.current?.open)modal.current?.showModal();
    else if(modal.current?.open&&(!convite||estado!=="disponivel"))modal.current.close();
  },[convite,estado]);
  function fecharConvite(){registrarDecisao();setConvite(false);setMensagem("");}

  async function ativar() {
    if(emAndamento.current||!reg.current||!publica.current)return;
    emAndamento.current=true;setOcupado(true);setMensagem("");
    registrarDecisao();
    try {
      // Pedido somente com gesto real do visitante. Não aproveita a permissão de comentários como consentimento.
      const permissao=Notification.permission==="granted"?"granted":await Notification.requestPermission();
      if(permissao!=="granted"){
        setEstado(permissao==="denied"?"bloqueado":"disponivel");
        setMensagem(modo==="administracao"?"Avisos não ativados.":"");
        setConvite(false);
        return;
      }
      let sub=await reg.current.pushManager.getSubscription();
      if(!sub)sub=await reg.current.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(publica.current)});
      await chamar("ativar",sub);
      setEstado("ativo");setConvite(false);setMensagem(modo==="administracao"?"Você receberá avisos das próximas publicações.":"");
    }catch(e){setMensagem(e instanceof Error?e.message:"Não foi possível ativar. Tente novamente.")}
    finally{setOcupado(false);emAndamento.current=false;}
  }
  async function alterar(acao:"desativar"|"teste"){
    if(emAndamento.current||!reg.current)return;
    emAndamento.current=true;setOcupado(true);setMensagem("");
    try{
      const sub=await reg.current.pushManager.getSubscription();
      if(!sub){setEstado("disponivel");throw Error("Inscrição do aparelho não encontrada. Ative novamente.");}
      await chamar(acao,sub);
      if(acao==="desativar"){
        // Não cancela a inscrição do navegador: ela pode servir aos avisos de comentários.
        setEstado("disponivel");registrarDecisao();setMensagem("Avisos de novas publicações desativados.");
      }else setMensagem("Aviso de teste encaminhado ao serviço de notificações do seu aparelho.");
    }catch(e){setMensagem(e instanceof Error?e.message:"Não foi possível concluir a solicitação.")}
    finally{setOcupado(false);emAndamento.current=false;}
  }

  // Convite único na instalação; depois, apenas o cancelamento discreto para
  // inscrições ativas. Diagnóstico permanece na área administrativa protegida.
  if(modo==="instalacao")return previa?null:<>
    {estado==="ativo"&&<div className="text-center">
      <button type="button" disabled={ocupado} onClick={()=>void alterar("desativar")} className="min-h-11 text-xs text-slate-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D] disabled:opacity-60">{ocupado?"Desativando…":"Desativar avisos"}</button>
      {mensagem&&<p role="status" className="text-xs leading-relaxed text-slate-300">{mensagem}</p>}
    </div>}
    {estado!=="ativo"&&!convite&&mensagem&&<p role="status" className="text-center text-xs leading-relaxed text-slate-300">{mensagem}</p>}
    <dialog ref={modal} onCancel={e=>{e.preventDefault();if(!ocupado)fecharConvite()}} aria-labelledby="titulo-convite-avisos" className="fixed m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-2xl border border-[#344760] bg-[#14253A] p-6 text-white shadow-2xl backdrop:bg-black/65">
      <h2 id="titulo-convite-avisos" className="text-xl font-bold text-[#F4C64D]">Deseja receber nossos avisos?</h2>
      <p className="mt-3 text-base leading-relaxed text-slate-200">Receba as novas publicações diretamente no celular, mesmo com o aplicativo fechado.</p>
      {convite&&mensagem&&<p role="status" className="mt-3 text-sm leading-relaxed text-slate-200">{mensagem}</p>}
      <button autoFocus type="button" disabled={ocupado} onClick={()=>void ativar()} className="mt-6 min-h-12 w-full rounded-xl bg-[#F4C64D] px-4 py-3 font-bold text-[#0C192B] disabled:opacity-60">{ocupado?"Ativando…":"Sim, quero receber"}</button>
      <button type="button" disabled={ocupado} onClick={fecharConvite} className="mt-2 min-h-11 w-full text-sm text-slate-200">Não, obrigado</button>
    </dialog></>;

  return <section aria-label="Teste individual do canal de avisos" className="space-y-3">
    <p className="text-sm text-slate-200">Verifique os avisos apenas neste aparelho.</p>
    {previa?<><button type="button" disabled className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#F4C64D] px-4 py-3 font-bold text-[#0C192B] opacity-70">Ativar avisos</button><p className="text-xs text-slate-300">Na prévia, a ativação está desabilitada. Utilize o site oficial.</p></>:estado==="ativo"?<>
      <p className="rounded-xl border border-[#4a8058] bg-[#142D25] px-4 py-3 text-center font-semibold text-[#C4F0CC]">✓ Avisos ativados neste aparelho</p>
      <div className="flex flex-wrap justify-center gap-x-4">
        <button type="button" disabled={ocupado} onClick={()=>void alterar("teste")} className="min-h-11 font-semibold text-[#F4C64D] underline underline-offset-4">Testar aviso</button>
        <button type="button" disabled={ocupado} onClick={()=>void alterar("desativar")} className="min-h-11 text-sm text-slate-200 underline underline-offset-4">Desativar</button>
      </div>
    </>:estado==="disponivel"?<button type="button" disabled={ocupado} onClick={()=>void ativar()} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#F4C64D] px-4 py-3 font-bold text-[#0C192B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D] disabled:opacity-60">{ocupado?"Ativando…":"Ativar avisos"}</button>
    :estado==="carregando"?<p className="text-sm text-slate-300" role="status">Preparando canal de avisos…</p>
    :estado==="bloqueado"?<p className="text-sm leading-relaxed text-slate-200">Os avisos estão bloqueados. Permita notificações nas configurações do navegador ou do celular e reabra a plataforma.</p>
    :estado==="incompativel"?<p className="text-sm leading-relaxed text-slate-200">Este navegador não oferece avisos diretos. No iPhone, adicione o site à tela inicial e abra o aplicativo por lá.</p>
    :<div><p className="text-sm text-slate-200">Canal de avisos temporariamente indisponível.</p><button className="min-h-11 text-[#F4C64D] underline" onClick={()=>location.reload()}>Tentar novamente</button></div>}
    {mensagem&&<p role="status" className="text-sm leading-relaxed text-slate-200">{mensagem}</p>}
  </section>;
}
