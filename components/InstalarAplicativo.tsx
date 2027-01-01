"use client";

import { useEffect, useState } from "react";

type EventoInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type NavegadorInstalacao = Navigator & {
  standalone?: boolean;
  getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; url?: string; id?: string }>>;
};

export function InstalarAplicativo({
  tema = "escuro", oculto = false, nome = "Fora da Pauta", comAvisos = false,
  compacto = false, corIcone = "#F4C64D", redirecionarParaInicio = false,
}: {
  tema?: "escuro" | "claro"; oculto?: boolean; nome?: string; comAvisos?: boolean;
  compacto?: boolean; corIcone?: string; redirecionarParaInicio?: boolean;
}) {
  const [evento, setEvento] = useState<EventoInstalacao | null>(null);
  // Evita exibir a instalação antes de verificar o modo de abertura do aplicativo.
  const [instalado, setInstalado] = useState<boolean | null>(null);
  const [instrucoes, setInstrucoes] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const nav = navigator as NavegadorInstalacao;
    const modo = window.matchMedia("(display-mode: standalone)");
    const chave = "fdp.instalado.v1:" + nome;
    const principal = nome === "Fora da Pauta";
    let vivo = true;
    let revisao = 0;
    function manifestoPrincipal() {
      const href = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href;
      return !!href && new URL(href).pathname === "/manifest.webmanifest";
    }
    function registrado() {
      try { return localStorage.getItem(chave) === "1"; } catch { return false; }
    }
    function lembrar(valor: boolean) {
      try { if (valor) localStorage.setItem(chave, "1"); else localStorage.removeItem(chave); } catch {}
    }
    function confirmar(gravar: boolean) {
      ++revisao;
      if (gravar) lembrar(true);
      setInstalado(true);
      setEvento(null);
      setInstrucoes(false);
    }
    async function verificar() {
      const atual = ++revisao;
      if (modo.matches || nav.standalone === true) {
        confirmar(!principal || manifestoPrincipal());
        return;
      }
      const salvo = registrado();
      if (principal && typeof nav.getInstalledRelatedApps === "function") {
        try {
          const apps = await nav.getInstalledRelatedApps();
          if (!vivo || atual !== revisao) return;
          if (apps.some(app => app.platform === "webapp")) {
            confirmar(true);
            return;
          }
        } catch { /* Navegadores sem detecção confiável usam o registro local e o modo de exibição. */ }
      }
      if (vivo && atual === revisao) setInstalado(salvo);
    }
    const disponivel = (event: Event) => {
      // Uma oferta de instalação da página de um módulo pode ser de outro PWA.
      if (principal && !manifestoPrincipal()) return;
      event.preventDefault();
      ++revisao;
      lembrar(false); // O navegador voltou a oferecer a instalação (por exemplo, após desinstalar).
      setInstalado(false);
      setEvento(event as EventoInstalacao);
    };
    const instaladoAgora = () => {
      if (!principal || manifestoPrincipal()) confirmar(true);
    };
    const rever = () => { if (document.visibilityState === "visible") void verificar(); };
    const sincronizar = (e: StorageEvent) => { if (e.key === chave) void verificar(); };
    window.addEventListener("beforeinstallprompt", disponivel);
    window.addEventListener("appinstalled", instaladoAgora);
    window.addEventListener("storage", sincronizar);
    document.addEventListener("visibilitychange", rever);
    modo.addEventListener("change", rever);
    void verificar();
    return () => {
      vivo = false;
      window.removeEventListener("beforeinstallprompt", disponivel);
      window.removeEventListener("appinstalled", instaladoAgora);
      window.removeEventListener("storage", sincronizar);
      document.removeEventListener("visibilitychange", rever);
      modo.removeEventListener("change", rever);
    };
  }, [nome]);

  async function instalar() {
    if (redirecionarParaInicio) {
      window.location.assign("/?acao=instalar#menu");
      return;
    }
    if (!evento) { setInstrucoes(anterior => !anterior); return; }
    try {
      await evento.prompt();
      const escolha = await evento.userChoice;
      setEvento(null);
      if (escolha.outcome !== "accepted") setInstrucoes(true);
    } catch {
      setEvento(null);
      setInstrucoes(true);
    }
  }

  if (instalado !== false || oculto) return null;
  return (
    <div className={compacto ? "w-full" : "mt-7 w-full"}>
      <button type="button" onClick={() => void instalar()}
        className={compacto ? "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-base font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF7043]" : `mx-auto flex min-h-12 items-center justify-center px-3 py-2 text-center font-semibold underline underline-offset-4 ${tema === "claro" ? "text-black" : "text-white"}`}>
        {compacto && <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke={corIcone} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg>}
        Instalar o {nome}
      </button>
      {instrucoes ? (
        <p className={`mt-3 text-sm leading-6 ${tema === "claro" ? "text-black/70" : "text-white/80"}`} role="status">
          Para colocar o {nome} na tela inicial, abra o menu do navegador e escolha
          “Instalar aplicativo” ou “Adicionar à tela inicial”.
          No iPhone, use Compartilhar e depois “Adicionar à Tela de Início”.
          {comAvisos?" Ao abrir o aplicativo instalado, escolha se deseja receber nossos avisos.":""}
        </p>
      ) : null}
    </div>
  );
}
