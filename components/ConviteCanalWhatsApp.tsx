"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const canal = "https://whatsapp.com/channel/0029VbDnV1V8aKvH9yaMRY13";
const chave = "fdp-convite-canal-whatsapp-v1";
const seteDias = 7 * 24 * 60 * 60 * 1000;
let memoria: string | null = null;

function lerEscolha() {
  try { return localStorage.getItem(chave) ?? memoria; }
  catch { return memoria; }
}
function guardarEscolha(valor: string) {
  memoria = valor;
  try { localStorage.setItem(chave, valor); } catch { /* escolha mantida nesta sessão de navegação */ }
}

export default function ConviteCanalWhatsApp() {
  const pathname = usePathname();
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!pathname || !/^\/editoriais(?:\/[^/]+)?\/?$/.test(pathname) ||
        /^\/editoriais\/(loja|qr-code)\/?$/.test(pathname)) return;
    const escolha = lerEscolha();
    if (escolha === "canal-aberto" || (escolha && Number(escolha) > Date.now())) return;
    const el = dialogo.current;
    if (!el || el.open || typeof el.showModal !== "function") return;
    el.showModal();
    return () => { if (el.open) el.close(); };
  }, [pathname]);

  function adiar() {
    guardarEscolha(String(Date.now() + seteDias));
    dialogo.current?.close();
  }
  function entrar() {
    guardarEscolha("canal-aberto");
    dialogo.current?.close();
  }

  return (
    <dialog ref={dialogo} aria-labelledby="convite-canal-titulo" aria-describedby="convite-canal-descricao"
      onCancel={event => { event.preventDefault(); adiar(); }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl border border-[#536579] bg-[#0C192B] p-6 text-center text-white shadow-xl backdrop:bg-black/70">
      <button type="button" autoFocus onClick={adiar} aria-label="Fechar convite"
        className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-2xl text-slate-300 focus-visible:outline focus-visible:outline-[#F4C64D]">×</button>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto mb-4 mt-3 h-11 w-11" fill="none" stroke="#F4C64D" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4M3 4 1 7M21 4l2 3"/>
      </svg>
      <h2 id="convite-canal-titulo" className="text-2xl font-bold">Receba nossos avisos</h2>
      <p id="convite-canal-descricao" className="mt-3 leading-relaxed text-slate-200">Saiba quando publicarmos novos editoriais.</p>
      <a href={canal} target="_blank" rel="noopener noreferrer" onClick={entrar}
        className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#167C42] px-3 py-3 font-bold text-white focus-visible:outline focus-visible:outline-[#F4C64D]">
        Entrar no canal do WhatsApp
      </a>
      <p className="mt-2 text-sm text-slate-300">É gratuito.</p>
      <button type="button" onClick={adiar} className="mx-auto mt-2 block min-h-11 px-4 text-sm text-slate-300 underline underline-offset-4 focus-visible:outline focus-visible:outline-[#F4C64D]">Agora não</button>
    </dialog>
  );
}
