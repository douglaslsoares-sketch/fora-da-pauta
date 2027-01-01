"use client";

import { useEffect, useState } from "react";
import { canalWhatsApp } from "@/components/AssinaturaInstitucional";
import Link from "next/link";
import { CandidateSelector } from "@/components/CandidateSelector";
import { CandidateFollowLiveSearch } from "@/components/CandidateFollowLiveSearch";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import { CabecalhoInterno } from "@/components/CabecalhoInterno";
import { CabecalhoPoliticos } from "@/components/CabecalhoPoliticos";
import { PoliticosMarca } from "@/components/PoliticosMarca";

const chaveConvite = "fdp:politicos:convite-whatsapp";

type Pessoa = {
  id: string;
  nomeUrna: string;
  cargoLabel?: string;
  uf?: string;
  siglaPartido?: string;
  situacaoEleitoral?: string;
  municipio?: string;
};
type Resultado = { ids?: string[]; erro?: string };

export function AcompanhamentoSite({ modo, voltarPara = "/central", incorporado = false, onPerfilChange }: { modo: "escolher" | "lista" | "recado"; voltarPara?: "/central" | "/politicos"; incorporado?: boolean; onPerfilChange?: (aberto: boolean) => void }) {
  const [aberto, setAberto] = useState<Pessoa | null>(null);
  const [pesquisaVersao, setPesquisaVersao] = useState(0);
  const [listaInicial, setListaInicial] = useState<string[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [pessoas, setPessoas] = useState<Record<string, Pessoa>>({});
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [convite, setConvite] = useState<Pessoa | null>(null);
  const [jaConvidou, setJaConvidou] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => { if (modo !== "escolher" || voltarPara !== "/politicos") return; const u = new URL(window.location.href); if (aberto) u.searchParams.set("perfil", aberto.id); else if (!u.searchParams.has("perfil")) return; else return; window.history.replaceState(null,"",u); window.dispatchEvent(new Event("contexto-publico")); }, [aberto, modo, voltarPara]);
  useEffect(() => { if (modo !== "escolher" || voltarPara !== "/politicos") return; const id = new URLSearchParams(window.location.search).get("perfil"); if (!id) return; let ativo=true; fetch("/api/site/candidaturas?ids="+encodeURIComponent(id)).then(r=>r.ok?r.json():null).then(d=>{if(ativo&&d?.pessoas?.[0]){setAberto(d.pessoas[0]);onPerfilChange?.(true)}}).catch(()=>{}); return()=>{ativo=false}; }, [modo, voltarPara]);
  // A confirmação é temporária; o estado permanente permanece no cartão do resultado.
  useEffect(() => {
    if (!aviso) return;
    const temporizador = window.setTimeout(() => setAviso(""), 3500);
    return () => window.clearTimeout(temporizador);
  }, [aviso]);

  async function consultar() {
    const resposta = await fetch("/api/site/acompanhamentos", { cache: "no-store" });
    const dados = await resposta.json() as Resultado;
    if (!resposta.ok) throw Error(dados.erro || "Não foi possível consultar a lista.");
    setIds(Array.isArray(dados.ids) ? dados.ids : []);
  }

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const resposta = await fetch("/api/site/acompanhamentos", { cache: "no-store" });
        const dados = await resposta.json() as Resultado;
        if (!resposta.ok) throw Error(dados.erro || "Não foi possível consultar a lista.");
        if (ativo) { const iniciais = Array.isArray(dados.ids) ? dados.ids : []; setIds(iniciais); setListaInicial(iniciais); }
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : "Falha na consulta.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  useEffect(() => {
    if (!ids.length) return;
    let ativo = true;
    async function nomes() {
      try {
        const resposta = await fetch(`/api/site/candidaturas?ids=${encodeURIComponent(ids.join(","))}`, { cache: "no-store" });
        if (!resposta.ok) return;
        const dados = await resposta.json() as { pessoas?: Pessoa[] };
        if (ativo && Array.isArray(dados.pessoas)) {
          setPessoas(atual => ({ ...atual, ...Object.fromEntries(dados.pessoas!.map(p => [p.id, p])) }));
        }
      } catch { /* Nomes opcionais: a lista de IDs permanece disponível. */ }
    }
    void nomes();
    return () => { ativo = false; };
  }, [ids.join(",")]);

  async function alterar(method: "POST" | "DELETE", pessoa: Pessoa) {
    if (salvando) return;
    setConvite(null);
    setSalvando(true);
    setErro("");
    setAviso("");
    try {
      const resposta = await fetch("/api/site/acompanhamentos", {
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pessoa.id }),
      });
      const dados = await resposta.json() as Resultado;
      if (!resposta.ok) throw Error(dados.erro || "Não foi possível salvar.");
      setPessoas(atuais => ({ ...atuais, [pessoa.id]: { ...atuais[pessoa.id], ...pessoa } }));
      await consultar();
      if (method === "POST" && !jaConvidou) {
        let mostrar = true;
        try {
          mostrar = !window.sessionStorage.getItem(chaveConvite);
          if (mostrar) window.sessionStorage.setItem(chaveConvite, "1");
        } catch {
          // Sem armazenamento local, limitar o convite à primeira escolha nesta tela.
        }
        setJaConvidou(true);
        if (mostrar) {
          setConvite(pessoa);
          return;
        }
      }
      setAviso(method === "POST"
        ? `Você começou a acompanhar ${pessoa.nomeUrna}.`
        : `Você deixou de acompanhar ${pessoa.nomeUrna}.`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  const conviteCanal = convite && (
    <aside aria-label="Convite para o canal" className="my-4 rounded-2xl border border-[#344760] bg-[#152d45] p-4 text-left text-white">
      <p role="status" className="font-bold text-[#F4C64D]">Você está seguindo {convite.nomeUrna}.</p>
      <p className="mt-2 leading-6">Como as decisões dos nossos representantes afetam a nossa vida?</p>
      <p className="mt-2 text-sm leading-6 text-slate-200">Receba as publicações do Fora da Pauta no WhatsApp. É gratuito e opcional. Sua escolha aqui já está salva.</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <a href={canalWhatsApp} target="_blank" rel="noopener noreferrer" onClick={() => setConvite(null)}
          className="inline-flex min-h-11 items-center rounded-xl bg-[#F4C64D] px-4 text-sm font-bold text-[#0C192B]">
          Abrir canal no WhatsApp
        </a>
        <button type="button" onClick={() => setConvite(null)} className="min-h-11 px-2 text-sm underline underline-offset-4">Agora não</button>
      </div>
    </aside>
  );

  function cartao(pessoa: Pessoa) {
    const seguindo = ids.includes(pessoa.id);
    const id = encodeURIComponent(pessoa.id);
    return <article className="rounded-xl border border-[#344760] bg-[#14253A] p-3.5"><div className="flex items-start gap-3"><CandidatePhoto id={pessoa.id} name={pessoa.nomeUrna}/><div className="min-w-0 flex-1"><h2 className="break-words text-base font-bold leading-snug">{pessoa.nomeUrna}</h2><p className="mt-1 text-sm leading-5 text-slate-300">{[pessoa.cargoLabel && (pessoa.municipio ? pessoa.cargoLabel : `Candidatura a ${pessoa.cargoLabel}`),pessoa.siglaPartido,pessoa.municipio ? `${pessoa.municipio} (${pessoa.uf})` : pessoa.uf].filter(Boolean).join(" · ")}</p>{pessoa.situacaoEleitoral && <p className="mt-2 text-sm leading-5 text-slate-200">{pessoa.situacaoEleitoral}</p>}</div></div><div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-semibold sm:text-sm"><button type="button" aria-pressed={seguindo} disabled={salvando || carregando} onClick={() => void alterar(seguindo ? "DELETE" : "POST", pessoa)} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D] disabled:opacity-50 ${seguindo ? "border-[#F4C64D]/70 bg-[#F4C64D]/10 text-[#F4C64D]" : "border-[#F4C64D] bg-[#F4C64D] text-[#0C192B]"}`}>{seguindo ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg> : <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M19 8v8m-4-4h8"/></svg>}<span>{seguindo ? "Seguindo" : "Seguir"}</span></button><Link className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border border-[#344760] bg-[#0C192B] px-1 py-2 text-white hover:border-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]" href={pessoa.municipio ? `/politicos/municipais/${id}` : `/politicos/historico/${id}?origem=${modo === "lista" ? "acompanhados" : "escolher"}`}><span className="text-[#F4C64D]"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18v16H3zM14 9h4m-4 4h4M5 16a4 4 0 0 1 8 0M11 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0"/></svg></span>Conhecer</Link><Link className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border border-[#344760] bg-[#0C192B] px-1 py-2 text-white hover:border-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]" href={`/mandar-recado/politico/${id}`}><span className="text-[#F4C64D]"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/><path d="M7 8h10M7 12h7"/></svg></span>Cobrar</Link></div></article>;
  }
  const listaPoliticos = modo === "lista" && voltarPara === "/politicos";
  return <section className={incorporado ? "w-full text-white" : listaPoliticos ? "mx-auto w-full max-w-xl px-5 pb-8 pt-4 text-white sm:px-8 sm:pt-8" : "mx-auto w-full max-w-3xl px-5 py-5 text-white"}>
    {!incorporado && (listaPoliticos ? (
      <header className="mb-5">
        <Link href="/politicos" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-slate-300 transition-colors hover:text-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F4C64D]">
          <span aria-hidden="true">←</span> Políticos
        </Link>
        <h1 className="mt-3 flex items-center gap-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
          <PoliticosMarca monocromatica aria-hidden="true" aria-label={undefined} className="h-9 w-11 shrink-0" />
          <span>Políticos que sigo</span>
        </h1>
        <Link href="/politicos/avaliar" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#F4C64D]">Dê sua opinião</Link>
      </header>
    ) : voltarPara === "/politicos"
      ? <CabecalhoPoliticos titulo={modo === "recado" ? "Escolha o destinatário" : ""} />
      : <CabecalhoInterno titulo={modo === "escolher" ? "Escolher um político" : modo === "recado" ? "Escolha o destinatário" : "Políticos que eu acompanho"} />)}
    {!(aberto && voltarPara === "/politicos" && modo === "escolher") && conviteCanal}
    {erro && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-800">{erro}</p>}
    {aviso && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-green-800">{aviso}</p>}
    {carregando && !incorporado ? <p role="status">Carregando acompanhamentos...</p> : modo === "escolher" ? (
      <div aria-busy={salvando}>
        {aberto && voltarPara === "/politicos" && <>{cartao(aberto)}{conviteCanal}<button type="button" className="mx-auto mt-5 block min-h-11 text-[#F4C64D]" onClick={() => { const u = new URL(window.location.href); u.searchParams.delete("perfil"); window.history.replaceState(null,"",u); window.dispatchEvent(new Event("contexto-publico")); setAberto(null); setConvite(null); setPesquisaVersao(v => v + 1); setAviso(""); setErro(""); onPerfilChange?.(false); window.scrollTo(0, 0); }}>← Voltar</button></>}
        <div hidden={!!aberto}>
        {voltarPara === "/politicos" ? (
          <CandidateFollowLiveSearch
            key={pesquisaVersao}
            selectedIds={ids}
            compacto={incorporado}
            onOpen={pessoa => { setAberto(pessoa); onPerfilChange?.(true); window.scrollTo(0, 0); }}
            busy={salvando || carregando}
            onSelect={pessoa => void alterar("POST", pessoa)}
            onDeselect={pessoa => void alterar("DELETE", pessoa)}
          />
        ) : (
          <CandidateSelector mode="follow" selectedIds={ids} busy={salvando}
            onSelect={pessoa => void alterar("POST", pessoa)}
            onDeselect={pessoa => void alterar("DELETE", pessoa)} />
        )}
        </div>
        {salvando && <p role="status" className="mt-3">Salvando escolha...</p>}
      </div>
    ) : (modo === "lista" && voltarPara === "/politicos" ? listaInicial : ids).length ? (
      <ul className="space-y-3">
        {(modo === "lista" && voltarPara === "/politicos" ? listaInicial : ids).map(id => {
          const politico = pessoas[id];
          const nome = politico?.nomeUrna || "Candidatura " + id;
          if (modo === "lista" && voltarPara === "/politicos") {
            return <li key={id}>{cartao(politico || { id, nomeUrna: nome })}</li>;
          }
          return <li key={id} className="flex items-center gap-3 rounded-xl border border-[#344760] bg-[#24334b] p-4">
            <CandidatePhoto id={id} name={nome} />
            <div className="min-w-0 flex-1"><p className="font-semibold">{nome}</p></div>
            {modo === "recado"
              ? <Link href={`/mandar-recado/politico/${encodeURIComponent(id)}`} className="rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white">Escolher</Link>
              : <button type="button" disabled={salvando} onClick={() => void alterar("DELETE", { id, nomeUrna: nome })}
                  className="rounded-lg border border-red-400 px-4 py-3 font-semibold text-red-200 disabled:opacity-50">Remover</button>}
          </li>;
        })}
      </ul>
    ) : <p>Você não segue nenhum político.</p>}
    {!incorporado && <div className="mt-8 flex justify-center">
      {voltarPara === "/politicos" ? (
        <Link href="/politicos" className="inline-flex min-h-11 items-center gap-2 px-4 py-2 text-sm font-semibold text-[#ffd333] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd333]"><span aria-hidden="true">←</span> Voltar</Link>
      ) : (
        <Link href={voltarPara} className="rounded-lg bg-red-600 px-8 py-3 font-bold text-white"><span aria-hidden="true">x </span>Fechar</Link>
      )}
    </div>}
  </section>;
}
