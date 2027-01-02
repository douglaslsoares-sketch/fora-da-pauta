"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { BotaoCompartilharWhatsApp } from "@/components/BotaoCompartilharWhatsApp";
import { InstalarAplicativo } from "@/components/InstalarAplicativo";
import {useContextoAgir} from "@/components/ContextoAgir";

const acao = "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-base font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7043]";

export function RodapeEcossistema({base}:{base:string}) {
  const path = usePathname();
  const {emenda:contextoEmenda}=useContextoAgir();
  const emenda=path==="/politicos/dinheiro-publico/brasil"?contextoEmenda:null;
  const apresentacao = base === "" && path === "/";
  const [url, setUrl] = useState("https://foradapauta.org"+base);
  const [qr, setQr] = useState(false);
  const [post, setPost] = useState<{capa:string;titulo:string;resumo:string;link:string}|null>(null);
  const [aberto, setAberto] = useState(false);
  const acoesId = useId();
  const botaoAja = useRef<HTMLButtonElement>(null);
  const editorial = base === "/editoriais" && /^\/editoriais\/[^/]+$/.test(path) && !["/editoriais/publicados","/editoriais/loja","/editoriais/qr-code"].includes(path);

  function preparar() {
    const meta = (p:string) => document.querySelector<HTMLMetaElement>(`meta[property="${p}"]`)?.content || "";
    const titulo = meta("og:title");
    const capa = meta("og:image");
    const resumo = meta("og:description").trim();
    const revisao = Date.parse(meta("article:published_time"));
    const versao = Number.isFinite(revisao) ? `4-${revisao.toString(36)}` : "4";
    const link = "https://www.foradapauta.org"+path+"?utm_source=whatsapp&v="+encodeURIComponent(versao);
    setPost({capa,titulo:titulo.trim(),resumo,link});
  }

  useEffect(() => {
    const sync = (abrirInstalacao = false) => {
      const perfil = window.location.pathname === "/politicos" ? new URLSearchParams(window.location.search).get("perfil") : null;
      setUrl("https://foradapauta.org"+window.location.pathname+(perfil ? "?perfil="+encodeURIComponent(perfil) : ""));
      setQr(false);
      setPost(null);
      setAberto(abrirInstalacao && base === "" && new URLSearchParams(window.location.search).get("acao") === "instalar" && window.location.hash === "#menu");
    };
    const mudarContexto = () => sync();
    sync(true);
    window.addEventListener("contexto-publico",mudarContexto);
    window.addEventListener("popstate",mudarContexto);
    return () => {
      window.removeEventListener("contexto-publico",mudarContexto);
      window.removeEventListener("popstate",mudarContexto);
    };
  },[path,base]);

  return (
    <footer data-editorial-ignore className="fixed inset-x-0 bottom-0 z-40 bg-[#0C192B] text-white"
      onKeyDown={(evento) => {
        if(evento.key === "Escape" && aberto && !qr && !post) {
          evento.preventDefault();
          setAberto(false);
          botaoAja.current?.focus();
        }
      }}>
      <div className="flex w-full flex-col-reverse">
        <button ref={botaoAja} type="button" aria-expanded={aberto} aria-controls={acoesId}
          onClick={() => setAberto(anterior => !anterior)}
          className="flex min-h-14 w-full items-center justify-center gap-3 bg-[#FF7043] px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] text-lg font-extrabold tracking-wide text-[#0C192B] hover:bg-[#FF8A65] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#0C192B]">
          Agir
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={aberto?"m6 9 6 6 6-6":"m6 15 6-6 6 6"}/></svg>
        </button>

        <nav id={acoesId} hidden={!aberto} aria-label="Ações" className="mx-auto max-h-[50dvh] w-full max-w-[320px] space-y-1 overflow-y-auto overscroll-contain px-4 py-3">
          {emenda&&<Link href={{pathname:"/politicos/dinheiro-publico/brasil/esclarecimentos",query:{municipio:emenda.ibge,emenda:emenda.codigo}}} onClick={()=>setAberto(false)} className={acao}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FF7043" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/><path d="M9 8h6M9 12h8"/></svg>
            <span className="min-w-0"><span className="block">Pedir esclarecimentos</span><span className="mt-0.5 block text-xs font-normal leading-4 text-slate-300">Emenda {emenda.codigo} · {emenda.municipio} ({emenda.uf})</span></span>
          </Link>}
          <BotaoCompartilharWhatsApp mensagem={url} antesDeCompartilhar={editorial?()=>{preparar();return false}:undefined} className={acao}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FF7043" strokeWidth="1.8" aria-hidden="true" className="shrink-0"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8 11 8-5M8 13l8 5"/></svg>Compartilhar
          </BotaoCompartilharWhatsApp>
          <button type="button" onClick={()=>setQr(true)} className={acao}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FF7043" strokeWidth="1.8" aria-hidden="true" className="shrink-0"><rect x="2" y="2" width="8" height="8"/><rect x="14" y="2" width="8" height="8"/><rect x="2" y="14" width="8" height="8"/><path d="M5 5h2v2H5zM17 5h2v2h-2zM5 17h2v2H5zM14 14h4v4h-4zM22 14v4M14 22h4M22 22h-1"/></svg>Apresentar QR Code
          </button>
          <Link href={"/pergunte?origem="+encodeURIComponent(path)} onClick={()=>setAberto(false)} className={acao}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FF7043" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2M12 17h.01"/></svg><span>Pergunte</span></Link>
          <Link href={"/espaco-de-escuta?origem="+encodeURIComponent(path)} onClick={()=>setAberto(false)} className={acao}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FF7043" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg><span>Manifeste-se</span></Link>
          <Link href={base==="/editoriais"||base==="/politicos"?base+"/loja":"/loja"} onClick={()=>setAberto(false)} className={acao}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FF7043" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path strokeLinecap="round" d="M19.5 12.57 12 20l-7.5-7.43C-3 5.3 7.8-1.8 12 5.8c4.2-7.6 15-0.5 7.5 6.77Z"/><path strokeLinecap="round" d="m12 5.8-4.1 4.1a1.8 1.8 0 0 0 2.55 2.55l2.2-2.2 5.3 5.3M7 15l2-2m1 4 2-2m1 4 2-2"/></svg><span>Ajude a sustentar uma mídia independente</span>
          </Link>

          <InstalarAplicativo compacto comAvisos corIcone="#FF7043" redirecionarParaInicio={!apresentacao} />
        </nav>
      </div>
      {qr&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-5"><section role="dialog" aria-modal="true" aria-label={apresentacao?"QR Code da apresentação":"QR Code do conteúdo"} className="w-full max-w-sm rounded-2xl bg-[#0C192B] p-5 text-center"><h2 className="mb-3 text-lg font-bold">{apresentacao?"QR Code da apresentação":"QR Code deste conteúdo"}</h2><img src={apresentacao?"/qr/fora-da-pauta.svg":"https://api.qrserver.com/v1/create-qr-code/?size=300x300&data="+encodeURIComponent(url)} alt={apresentacao?"QR Code para abrir a apresentação do Fora da Pauta":"QR Code do conteúdo atual"} className="mx-auto w-full max-w-[300px] bg-white p-3"/><p className="my-3 break-all text-xs">{apresentacao?"https://foradapauta.org/":url}</p><button onClick={()=>setQr(false)} className="rounded-xl bg-[#F4C64D] px-6 py-3 font-bold text-[#0C192B]">Fechar</button></section></div>}{post&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"><section role="dialog" aria-modal="true" aria-label="Compartilhar editorial" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[#0C192B] p-5"><header className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-bold">Compartilhar editorial</h2><button type="button" onClick={()=>setPost(null)} aria-label="Fechar" className="flex h-10 w-10 items-center justify-center text-2xl">×</button></header>{post.capa&&<img src={post.capa} alt="Capa do editorial" className="w-full rounded-lg" referrerPolicy="no-referrer"/>}<div className="my-4 break-words text-sm"><p className="mb-3 font-bold">{post.titulo}</p><p className="mb-3 whitespace-pre-wrap">{post.resumo}</p><p className="break-all">{post.link}</p></div><BotaoCompartilharWhatsApp mensagem={post.link} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#168C46] px-4 py-3 font-bold text-white">Compartilhar no WhatsApp</BotaoCompartilharWhatsApp></section></div>}
    </footer>
  );
}
