"use client";

import { useState, type ReactNode } from "react";
import { alternativaWhatsApp, compartilharWhatsApp } from "@/lib/compartilhamento-whatsapp";

export function BotaoCompartilharWhatsApp({ mensagem, className, children, antesDeCompartilhar }: {
  mensagem: string;
  className?: string;
  children: ReactNode;
  antesDeCompartilhar?: () => boolean;
}) {
  return <a href={alternativaWhatsApp(mensagem)} className={className} onClick={(evento) => {
    if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    if (antesDeCompartilhar?.() === false) return;
    void compartilharWhatsApp(mensagem).catch(() => { window.location.href = alternativaWhatsApp(mensagem); });
  }}>{children}</a>;
}

export function AlternativasCompartilhamentoWhatsApp({ mensagem }: { mensagem: string }) {
  const [estado, setEstado] = useState("");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem);
      setEstado("Mensagem copiada. Cole no WhatsApp Messenger.");
    } catch {
      setEstado("Selecione e copie a mensagem abaixo manualmente.");
    }
  }

  async function escolherAplicativo() {
    if (typeof navigator.share !== "function") {
      setEstado("Copie a mensagem e cole no WhatsApp Messenger.");
      return;
    }
    try {
      await navigator.share({ text: mensagem });
      setEstado("");
    } catch (erro) {
      if (!(erro instanceof DOMException && erro.name === "AbortError")) {
        setEstado("Copie a mensagem e cole no WhatsApp Messenger.");
      }
    }
  }

  return <div className="mt-5 space-y-3">
    <textarea aria-label="Mensagem para compartilhar" readOnly value={mensagem} rows={5}
      onFocus={(evento) => evento.currentTarget.select()}
      className="w-full rounded-xl border border-[#344760] bg-[#14253A] p-3 text-base text-white" />
    <button type="button" onClick={() => void escolherAplicativo()}
      className="block min-h-12 w-full rounded-xl bg-[#25d366] px-4 py-3 font-bold text-[#092235]">
      Escolher WhatsApp Messenger
    </button>
    <button type="button" onClick={() => void copiar()}
      className="block min-h-12 w-full rounded-xl border border-[#F4C64D] px-4 py-3 font-semibold text-[#F4C64D]">
      Copiar mensagem
    </button>
    <p role="status" className="text-sm text-slate-200">{estado}</p>
  </div>;
}
