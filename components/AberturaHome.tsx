"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";
import styles from "./AberturaHome.module.css";
import { LeituraVoz } from "@/components/LeituraVoz";

// A preferência permanente só é gravada mediante escolha explícita.
const chaveOcultar = "fdp.abertura-institucional.nao-exibir";
const chaveSessao = "fdp.abertura-institucional.pular-sessao";
const evento = "fdp-abertura-concluida";

function aberturaConcluida() {
  if (window.location.hash === "#menu") return true;
  try {
    if (window.localStorage.getItem(chaveOcultar) === "1") return true;
  } catch { /* A sessão ainda pode estar disponível. */ }
  try {
    return window.sessionStorage.getItem(chaveSessao) === "1";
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

export function AberturaHome({ children, texto }: { children: ReactNode; texto: string }) {
  const mostrarMenu = useSyncExternalStore(subscribe, aberturaConcluida, serverSnapshot);
  const audio = useRef<HTMLAudioElement>(null);
  const [estado, setEstado] = useState<"pronto" | "carregando" | "tocando" | "pausado" | "erro">("pronto");

  const [audioDisponivel, setAudioDisponivel] = useState<boolean | null>(null);
  const [erroPreferencia, setErroPreferencia] = useState(false);

  useEffect(() => {
    if (mostrarMenu) {
      audio.current?.pause();
      return;
    }
    const controller = new AbortController();
    const limite = window.setTimeout(() => {
      if (!controller.signal.aborted) { controller.abort(); setAudioDisponivel(false); }
    }, 2500);
    fetch("/api/institucional/audio", { method: "HEAD", cache: "no-store", signal: controller.signal })
      .then((resposta) => { if (!controller.signal.aborted) setAudioDisponivel(resposta.ok); })
      .catch(() => { if (!controller.signal.aborted) setAudioDisponivel(false); })
      .finally(() => window.clearTimeout(limite));
    return () => { window.clearTimeout(limite); controller.abort(); };
  }, [mostrarMenu]);

  function marcarSessao() {
    try {
      window.sessionStorage.setItem(chaveSessao, "1");
    } catch {
      // O endereço #menu permite continuar mesmo sem armazenamento de sessão.
    }
  }

  function entrar(naoExibir = false) {
    if (naoExibir) {
      try {
        window.localStorage.setItem(chaveOcultar, "1");
      } catch {
        setErroPreferencia(true);
        return;
      }
    }
    audio.current?.pause();
    marcarSessao();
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
      if (!aberturaConcluida()) { setEstado("erro"); setAudioDisponivel(false); }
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
            onEnded={() => entrar()}
            onError={() => { setEstado("erro"); setAudioDisponivel(false); }}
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
          {audioDisponivel === null && <button type="button" className={styles.ouvir} disabled>Preparando áudio…</button>}
          {audioDisponivel === false && !mostrarMenu && <LeituraVoz texto={texto} classeBotao={styles.ouvir} onConcluir={() => entrar()} />}
          <a className={styles.pular} href="/por-que-estamos-aqui" onClick={marcarSessao}>Ler a apresentação</a>
          <a
            className={styles.pular}
            href="#menu"
            onClick={(e) => {
              e.preventDefault();
              entrar();
            }}
          >
            Pular desta vez
          </a>
          <button type="button" className={`${styles.pular} cursor-pointer border-0 bg-transparent`} onClick={() => entrar(true)}>
            Não exibir novamente
          </button>
          {erroPreferencia && <p className={styles.erro} role="status">Não foi possível guardar sua preferência neste navegador. Você ainda pode pular desta vez.</p>}
        </div>
      </section>
      <div className={styles.conteudo}>{children}</div>
    </div>
  );
}
