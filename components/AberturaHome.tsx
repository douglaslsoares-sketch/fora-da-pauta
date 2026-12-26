"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";
import styles from "./AberturaHome.module.css";

const chave = "fdp.abertura-institucional.v2";
const evento = "fdp-abertura-concluida";

function aberturaConcluida() {
  if (window.location.hash === "#menu") return true;
  try {
    return window.localStorage.getItem(chave) === "1";
  } catch {
    return false;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);
  window.addEventListener("storage", callback);
  window.addEventListener(evento, callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
    window.removeEventListener("storage", callback);
    window.removeEventListener(evento, callback);
  };
}

function serverSnapshot() {
  return false;
}

export function AberturaHome({ children }: { children: ReactNode }) {
  const mostrarMenu = useSyncExternalStore(subscribe, aberturaConcluida, serverSnapshot);
  const audio = useRef<HTMLAudioElement>(null);
  const [estado, setEstado] = useState<"pronto" | "carregando" | "tocando" | "pausado" | "erro">("pronto");

  const [audioDisponivel, setAudioDisponivel] = useState(false);

  useEffect(() => {
    if (mostrarMenu) {
      audio.current?.pause();
      return;
    }
    const controller = new AbortController();
    fetch("/api/institucional/audio", { method: "HEAD", cache: "no-store", signal: controller.signal })
      .then((resposta) => { if (!controller.signal.aborted) setAudioDisponivel(resposta.ok); })
      .catch(() => { /* A apresentação escrita permanece disponível. */ });
    return () => controller.abort();
  }, [mostrarMenu]);

  function entrar() {
    audio.current?.pause();
    try {
      window.localStorage.setItem(chave, "1");
    } catch {
      // O endereço #menu também permite continuar sem armazenamento local.
    }
    const destino = new URL(window.location.href);
    destino.hash = "menu";
    window.history.replaceState(window.history.state, "", destino);
    window.dispatchEvent(new Event(evento));
    requestAnimationFrame(() => {
      const menu = document.getElementById("menu");
      menu?.focus({ preventScroll: true });
      menu?.scrollIntoView({ behavior: "instant", block: "start" });
    });
  }

  async function alternarAudio() {
    const elemento = audio.current;
    if (!elemento) return;
    if (!elemento.paused) {
      elemento.pause();
      return;
    }
    setEstado("carregando");
    try {
      if (elemento.error) elemento.load();
      await elemento.play();
    } catch {
      if (!aberturaConcluida()) setEstado("erro");
    }
  }

  return (
    <div className={styles.gate} data-fdp-abertura-gate data-menu={mostrarMenu ? "true" : "false"}>
      <section className={styles.abertura} aria-labelledby="titulo-abertura" data-fdp-abertura>
        <LogoForaDaPauta className={styles.logo} />
        <div className={styles.centro}>
          <h1 id="titulo-abertura">O que é o Fora da Pauta?</h1>
          {audioDisponivel && <>
          <audio
            ref={audio}
            src="/api/institucional/audio"
            preload="none"
            onPlaying={() => setEstado("tocando")}
            onPause={() => setEstado((atual) => atual === "erro" ? atual : "pausado")}
            onEnded={entrar}
            onError={() => setEstado("erro")}
          />
          <button
            type="button"
            className={styles.ouvir}
            disabled={estado === "carregando"}
            onClick={() => void alternarAudio()}
          >
            <span className={styles.simbolo} aria-hidden="true">{estado === "tocando" ? "Ⅱ" : "▶"}</span>
            {estado === "tocando" ? "Pausar" : estado === "pausado" ? "Continuar ouvindo" : estado === "carregando" ? "Carregando…" : "Ouvir"}
          </button>
          </>}
          <a className={audioDisponivel ? styles.pular : styles.ouvir} href="/por-que-estamos-aqui">Ler a apresentação</a>
          {estado === "erro" && (
            <p className={styles.erro} role="status">
              Não foi possível reproduzir o áudio.
            </p>
          )}
          <a
            className={styles.pular}
            href="#menu"
            onClick={(e) => {
              e.preventDefault();
              entrar();
            }}
          >
            Pular abertura
          </a>
        </div>
      </section>
      <div className={styles.conteudo}>{children}</div>
    </div>
  );
}
