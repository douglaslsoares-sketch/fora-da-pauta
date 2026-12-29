"use client";

import { useState, useSyncExternalStore } from "react";

// Durante a renderização inicial do servidor, o editor fica desabilitado
// para não aceitar texto antes dos eventos React estarem conectados.
const inscrever = () => () => {};
const prontoCliente = () => true;
const prontoServidor = () => false;

export function RecadoPoliticoRascunho() {
  const pronto = useSyncExternalStore(inscrever, prontoCliente, prontoServidor);
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto.trim());
      setAviso("Recado copiado. Cole-o no canal oficial. Nenhuma mensagem foi enviada.");
    } catch {
      setAviso("Não foi possível copiar automaticamente. Selecione e copie o texto manualmente.");
    }
  }
  return <section className="mt-7 rounded-xl border border-[#344760] bg-[#24334b] p-5">
    <h2 className="text-lg font-bold">Prepare seu recado</h2>
    <p className="mt-2 text-sm leading-relaxed text-slate-200">Escreva uma pergunta, solicitação de informação ou cobrança fundamentada. Copie o texto e utilize o canal oficial, quando disponível. O rascunho não será enviado nem salvo pelo site.</p>
    <label htmlFor="rascunho-recado" className="mt-4 block font-semibold">Seu recado</label>
    <textarea id="rascunho-recado" disabled={!pronto} value={texto} onChange={e => {setTexto(e.target.value); setAviso("");}} rows={5} maxLength={2000}
      className="mt-2 w-full rounded-lg bg-white p-3 text-base text-black" placeholder={pronto ? "Escreva seu recado..." : "Preparando editor…"} />
    <p className="mt-1 text-right text-xs text-slate-300">{texto.length}/2000</p>
    <button type="button" disabled={!pronto || !texto.trim()} onClick={() => void copiar()} className="mt-4 min-h-12 w-full rounded-lg bg-[#F4C64D] px-4 py-3 font-bold text-[#0C192B] disabled:opacity-50">Copiar recado</button>
    {aviso && <p role="status" className="mt-3 text-sm text-slate-200">{aviso}</p>}
  </section>;
}
