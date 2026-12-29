"use client";

import { useState, type FormEvent } from "react";

const opcoes = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "em_parte", rotulo: "Em parte" },
  { valor: "nao", rotulo: "Não" },
] as const;
type Compreensao = (typeof opcoes)[number]["valor"];

export function FeedbackTextoPoliticos() {
  const [compreensao, setCompreensao] = useState<Compreensao | null>(null);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [recebido, setRecebido] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando || (!compreensao && !comentario.trim())) return;
    setEnviando(true);
    setErro("");
    try {
      const resposta = await fetch("/api/politicos/avaliacoes/texto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ compreensao, comentario }),
      });
      const dados = await resposta.json().catch(() => ({})) as { recebido?: boolean; erro?: string };
      if (!resposta.ok || !dados.recebido) throw Error(dados.erro || "Não foi possível enviar sua opinião.");
      setRecebido(true);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível enviar sua opinião.");
    } finally {
      setEnviando(false);
    }
  }

  if (recebido) return (
    <section role="status" className="rounded-xl border border-[#F4C64D]/60 bg-[#14253A] p-5">
      <h2 className="text-lg font-bold text-[#F4C64D]">✓ Obrigado pela sua participação!</h2>
      <p className="mt-2 text-sm leading-6 text-slate-200">Sua opinião foi recebida e vai nos ajudar a aperfeiçoar o Políticos.</p>
    </section>
  );

  return (
    <form onSubmit={enviar} className="space-y-5 rounded-xl border border-[#344760] bg-[#14253A] p-4 sm:p-5">
      <fieldset disabled={enviando}>
        <legend className="font-bold leading-6 text-white">Você entendeu a proposta do Políticos?</legend>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {opcoes.map(opcao => (
            <label key={opcao.valor} className={`flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-sm font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#F4C64D] ${compreensao === opcao.valor ? "border-[#F4C64D] bg-[#F4C64D]/10 text-[#F4C64D]" : "border-[#344760] bg-[#0C192B] text-white"}`}>
              <input type="radio" name="compreensao" value={opcao.valor} checked={compreensao === opcao.valor} onChange={() => setCompreensao(opcao.valor)} className="h-4 w-4 shrink-0 accent-[#F4C64D]" />
              {opcao.rotulo}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="feedback-comentario" className="block font-bold leading-6 text-white">O que podemos melhorar?</label>
        <textarea id="feedback-comentario" value={comentario} onChange={e => setComentario(e.target.value)} maxLength={1200} rows={5} disabled={enviando}
          placeholder="Conte o que deu certo, o que ficou confuso ou o que você gostaria de encontrar."
          className="mt-3 block w-full resize-y rounded-lg border border-[#344760] bg-[#0C192B] p-3 text-base leading-6 text-white placeholder:text-slate-400 focus:outline-2 focus:outline-[#F4C64D]" />
        <p className="mt-1 text-right text-xs text-slate-400">{comentario.length}/1200</p>
      </div>
      <p className="text-sm leading-5 text-slate-300">Não precisa se identificar. Sua resposta fica disponível somente para a equipe responsável. Evite incluir dados pessoais.</p>
      {erro && <p role="alert" className="text-sm font-semibold text-red-200">{erro}</p>}
      <button type="submit" disabled={enviando || (!compreensao && !comentario.trim())} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#F4C64D] px-4 py-3 font-bold text-[#0C192B] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
        {enviando ? "Enviando..." : "Enviar opinião"}
      </button>
    </form>
  );
}
