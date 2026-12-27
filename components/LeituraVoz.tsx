"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Estado = "pronto" | "carregando" | "tocando" | "pausado" | "erro";

// Trechos curtos evitam interrupções em motores de voz que limitam a duração.
export function dividirLeitura(texto: string): string[] {
  const trechos: string[] = [];
  for (const frase of texto.trim().split(/(?<=[.!?])\s+|\n+/u)) {
    let atual = "";
    for (const palavra of frase.trim().split(/\s+/u).filter(Boolean)) {
      if (atual && atual.length + palavra.length + 1 > 190) {
        trechos.push(atual);
        atual = palavra;
      } else {
        atual += (atual ? " " : "") + palavra;
      }
    }
    if (atual) trechos.push(atual);
  }
  return trechos;
}

export function LeituraVoz({ texto, classeBotao, onConcluir }: {
  texto: string;
  classeBotao?: string;
  onConcluir?: () => void;
}) {
  const trechos = useMemo(() => dividirLeitura(texto), [texto]);
  const [estado, setEstado] = useState<Estado>("pronto");
  const [mensagem, setMensagem] = useState("");
  const geracao = useRef(0);
  const indice = useRef(0);
  const ativo = useRef(false);
  const fala = useRef<SpeechSynthesisUtterance | null>(null);
  const espera = useRef<number | null>(null);
  const concluir = useRef(onConcluir);
  useEffect(() => { concluir.current = onConcluir; }, [onConcluir]);

  useEffect(() => {
    // Alguns navegadores carregam sua lista de vozes de forma assíncrona.
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
    return () => {
      geracao.current++;
      if (espera.current !== null) window.clearTimeout(espera.current);
      if (ativo.current && "speechSynthesis" in window) window.speechSynthesis.cancel();
      ativo.current = false;
      fala.current = null;
    };
  }, []);

  function limparEspera() {
    if (espera.current !== null) window.clearTimeout(espera.current);
    espera.current = null;
  }

  function cancelar() {
    geracao.current++;
    limparEspera();
    if (ativo.current && "speechSynthesis" in window) window.speechSynthesis.cancel();
    ativo.current = false;
    fala.current = null;
  }

  function erro(textoErro: string) {
    cancelar();
    setMensagem(textoErro);
    setEstado("erro");
  }

  function narrarTrecho(posicao: number, versao: number) {
    if (versao !== geracao.current) return;
    limparEspera();
    if (posicao >= trechos.length) {
      indice.current = 0;
      ativo.current = false;
      fala.current = null;
      setEstado("pronto");
      concluir.current?.();
      return;
    }

    indice.current = posicao;
    const sintese = window.speechSynthesis;
    const proximo = new SpeechSynthesisUtterance(trechos[posicao]);
    const vozes = sintese.getVoices();
    const idioma = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace("_", "-");
    const voz = vozes.find(v => idioma(v) === "pt-br" && v.localService)
      ?? vozes.find(v => idioma(v) === "pt-br")
      ?? vozes.find(v => idioma(v).startsWith("pt") && v.localService)
      ?? vozes.find(v => idioma(v).startsWith("pt"));
    if (voz) proximo.voice = voz;
    proximo.lang = voz?.lang ?? "pt-BR";
    proximo.rate = 0.95;
    fala.current = proximo;
    ativo.current = true;

    proximo.onstart = () => {
      if (versao !== geracao.current) return;
      limparEspera();
      setEstado("tocando");
    };
    proximo.onend = () => {
      if (versao !== geracao.current) return;
      limparEspera();
      narrarTrecho(posicao + 1, versao);
    };
    proximo.onerror = () => {
      if (versao !== geracao.current) return;
      erro("Não foi possível iniciar a leitura em voz. Verifique a voz em português e o volume do dispositivo, ou tente novamente.");
    };
    espera.current = window.setTimeout(() => {
      if (versao === geracao.current) erro("O navegador não iniciou a leitura. Verifique se há uma voz em português instalada e tente novamente.");
    }, 10000);
    try {
      sintese.speak(proximo);
    } catch {
      if (versao === geracao.current) erro("Não foi possível iniciar a leitura em voz neste navegador.");
    }
  }

  function alternar() {
    if (estado === "tocando" || estado === "carregando") {
      // Cancelar e retomar o trecho atual também funciona em navegadores móveis
      // nos quais pause/resume da Web Speech API não é confiável.
      cancelar();
      setEstado("pausado");
      return;
    }
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setMensagem("Este navegador não dispõe de leitura em voz. Abra a página em um navegador com suporte à síntese de voz.");
      setEstado("erro");
      return;
    }
    if (!trechos.length) return;
    setMensagem("");
    setEstado("carregando");
    const versao = ++geracao.current;
    narrarTrecho(indice.current, versao);
  }

  function parar() {
    cancelar();
    indice.current = 0;
    setMensagem("");
    setEstado("pronto");
  }

  const emUso = estado === "tocando" || estado === "carregando" || estado === "pausado";
  const rotulo = estado === "tocando" || estado === "carregando" ? "Pausar áudio"
    : estado === "pausado" ? "Continuar ouvindo" : estado === "erro" ? "Tentar ouvir novamente" : "Ouvir a apresentação";

  return <div className="flex w-full flex-col items-center gap-2 text-center">
    <button type="button" className={classeBotao ?? "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#F4C64D] px-5 py-3 font-semibold text-[#F4C64D] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]"} onClick={alternar}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {estado === "tocando" || estado === "carregando" ? <><path d="M9 5v14M15 5v14"/></> : <path d="m8 5 12 7-12 7V5Z"/>}
      </svg>
      {rotulo}
    </button>
    {emUso && <button type="button" className="min-h-11 px-3 text-sm font-medium text-slate-300 underline underline-offset-4" onClick={parar}>Parar áudio</button>}
    {estado === "carregando" && <p role="status" className="text-sm text-slate-300">Preparando a leitura em voz…</p>}
    {estado === "erro" && <p role="status" className="max-w-sm text-sm leading-5 text-slate-200">{mensagem}</p>}
  </div>;
}
