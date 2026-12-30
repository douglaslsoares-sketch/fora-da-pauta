"use client";

import { useRef, useState } from "react";
import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";

export default function ArtigoAudioPlayer({ src, leitura }: { src: string; leitura?: {rootId:string; titulo:string} }) {
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState("");

  async function togglePlayback() {
    const audio = player.current;
    if (!audio) return;
    setError("");
    if (!audio.paused && !audio.ended) {
      audio.pause();
      return;
    }
    if (audio.ended) audio.currentTime = 0;
    if (audio.error) audio.load();
    try {
      await audio.play();
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Não foi possível reproduzir o áudio. Tente novamente.");
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <button
        type="button"
        onClick={togglePlayback}
        className="flex min-h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#F4C64D] px-4 py-3 text-lg font-bold text-[#0C192B] transition-colors hover:bg-[#FFD878] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]"
      >
        <span aria-hidden="true" className="text-xl leading-none">{playing ? "❚❚" : "▶"}</span>
        {playing ? "Pausar áudio" : ended ? "Ouvir novamente" : started ? "Continuar áudio" : "Ouvir artigo"}
      </button>
      <audio
        ref={player}
        controls
        preload="none"
        src={src}
        className="block w-full"
        aria-label="Controles de reprodução do artigo"
        onPlay={() => { setPlaying(true); setStarted(true); setEnded(false); setError(""); }}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setEnded(true); }}
        onError={() => { setPlaying(false); setError("Não foi possível carregar o áudio. Tente novamente."); }}
      >
        Seu navegador não oferece reprodução de áudio.
      </audio>
      {error && <><p className="text-sm text-slate-200" role="status">{error}</p>{leitura&&<PublicacaoAudioButton {...leitura} rotulo="Ouvir texto atualizado"/>}</>}
    </div>
  );
}
