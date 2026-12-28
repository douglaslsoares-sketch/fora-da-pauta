"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 30_000);
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Bom dia!";
  if (hour >= 12 && hour < 18) return "Boa tarde!";
  return "Boa noite!";
}

function getServerGreeting() {
  return "Boas-vindas!";
}

export function SaudacaoVisitante() {
  const greeting = useSyncExternalStore(subscribe, getGreeting, getServerGreeting);
  return (
    <section aria-label="Boas-vindas" className="mb-5 border-l-2 border-[#F4C64D] pl-3 sm:pl-4">
      <p className="text-lg font-semibold text-[#F4C64D]">{greeting}</p>
      <p className="mt-1 text-sm leading-relaxed text-white">
        Que bom ter você aqui! Este espaço também é seu.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
        Conhecer é importante. Entender é fundamental.{" "}
        <span className="font-semibold text-[#F4C64D]">Agir é necessário.</span>
      </p>
    </section>
  );
}
