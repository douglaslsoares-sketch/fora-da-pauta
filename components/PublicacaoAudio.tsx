"use client";

import { useState } from "react";

type LeituraProps = {
  rootId: string;
  titulo: string;
  rotulo?: string;
  expandir?: "marcados" | "todos";
};

// Cada template editorial aponta para o seu conteúdo público, nunca para formulários
// ou dados de sessão. A requisição de narração só começa após o clique.
export function PublicacaoAudioButton({
  rootId, titulo, rotulo = "Ouvir publicação", expandir = "marcados",
}: LeituraProps) {
  function iniciar() {
    const root = document.getElementById(rootId);
    if (!root) return;
    const selector = expandir === "todos" ? "details" : "details[data-leitura-expandir]";
    root.querySelectorAll<HTMLDetailsElement>(selector).forEach(secao => {
      if (!secao.closest("[data-editorial-ignore], form, nav")) secao.open = true;
    });
    window.dispatchEvent(new CustomEvent("fdp:audio-start", {
      detail: { rootSelector: "#" + CSS.escape(rootId), title: titulo },
    }));
  }
  return <button type="button" data-editorial-ignore data-publicacao-audio
    onClick={iniciar}
    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#F4C64D] px-4 py-2 text-sm font-bold text-[#0C192B] hover:bg-[#FFD878] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]">
    <span aria-hidden="true">▶</span>{rotulo}
  </button>;
}

// Preserva uma gravação já publicada e oferece a leitura atual se ela faltar/falhar.
// O conteúdo não é gravado nem solicitado ao servidor ao carregar a página.
export function AudioGravadoPublicacao({
  src, rootId, titulo, rotulo = "Ouvir publicação",
}: LeituraProps & { src?: string }) {
  const [falha, setFalha] = useState(false);
  return <div data-editorial-ignore className="space-y-2">
    {src && !falha ? <>
      <p className="text-sm font-semibold">{rotulo}</p>
      <audio controls preload="none" aria-label={rotulo} src={src} className="w-full" onError={() => setFalha(true)} />
      <p className="text-xs opacity-80">Narração sintetizada por IA.</p>
    </> : <>
      {falha && <p role="status" className="text-sm">Áudio gravado indisponível. Você pode ouvir o texto atual.</p>}
      <PublicacaoAudioButton rootId={rootId} titulo={titulo} rotulo={rotulo}/>
    </>}
  </div>;
}
