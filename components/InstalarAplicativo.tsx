"use client";

import { useEffect, useState } from "react";

type EventoInstalacao = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstalarAplicativo({ tema = "escuro", oculto = false, nome = "Fora da Pauta", comAvisos = false, compacto = false }: { tema?: "escuro" | "claro"; oculto?: boolean; nome?: string; comAvisos?: boolean; compacto?: boolean }) {
  const [evento, setEvento] = useState<EventoInstalacao | null>(null);
  const [instalado, setInstalado] = useState(false);
  const [instrucoes, setInstrucoes] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const jaInstalado = window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === true);
    setInstalado(jaInstalado);
    const disponivel = (event: Event) => {
      event.preventDefault();
      setEvento(event as EventoInstalacao);
    };
    const instaladoAgora = () => { setInstalado(true); setEvento(null); setInstrucoes(false); };
    window.addEventListener("beforeinstallprompt", disponivel);
    window.addEventListener("appinstalled", instaladoAgora);
    return () => {
      window.removeEventListener("beforeinstallprompt", disponivel);
      window.removeEventListener("appinstalled", instaladoAgora);
    };
  }, []);

  async function instalar() {
    if (!evento) { setInstrucoes((anterior) => !anterior); return; }
    await evento.prompt();
    const escolha = await evento.userChoice;
    setEvento(null);
    if (escolha.outcome !== "accepted") setInstrucoes(true);
  }

  if (instalado || oculto) return null;
  return (
    <div className={compacto ? "w-full" : "mt-7 w-full"}>
      <button type="button" onClick={() => void instalar()}
        className={compacto ? "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-base font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]" : `mx-auto flex min-h-12 items-center justify-center px-3 py-2 text-center font-semibold underline underline-offset-4 ${tema === "claro" ? "text-black" : "text-white"}`}>
        {compacto && <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg>}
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
