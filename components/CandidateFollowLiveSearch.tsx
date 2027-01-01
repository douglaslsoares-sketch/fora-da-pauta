"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PesquisaPorVoz } from "@/components/PesquisaPorVoz";
import { CandidatePhoto } from "@/components/CandidatePhoto";

type Politico = {
  id: string;
  nomeUrna: string;
  cargoLabel: string;
  uf: string;
  siglaPartido: string;
  numero: number | null;
  municipio?: string;
  situacaoEleitoral?: string;
};

type RespostaBusca = {
  resultados: Politico[];
  total: number;
  totalPaginas: number;
  aviso?: string;
};

type Props = { compacto?: boolean; onOpen?: (politico: Politico) => void } & ({ mode?: "follow";
  selectedIds: readonly string[];
  busy?: boolean;
  onSelect: (politico: Politico) => void;
  onDeselect: (politico: Politico) => void;
} | { mode: "history"; selectedIds?: never; busy?: never; onSelect?: never; onDeselect?: never });

/**
 * Pesquisa ao digitar, específica do aplicativo Políticos.
 * Conserva a API e as regras de elegibilidade da seleção já existente.
 */
export function CandidateFollowLiveSearch({
  compacto = false,
  onOpen,
  mode = "follow",
  selectedIds = [],
  busy = false,
  onSelect,
  onDeselect,
}: Props) {
  const [nome, setNome] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const [resultados, setResultados] = useState<Politico[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [avisoConsulta,setAvisoConsulta]=useState("");
  const [tentativa, setTentativa] = useState(0);

  const termo = nome.trim();
  const podeBuscar = termo.length >= 2;

  useEffect(() => {
    if (!podeBuscar) {
      setResultados([]);
      setTotal(0);
      setTotalPaginas(0);
      setCarregando(false);
      setErro("");
      setAvisoConsulta("");
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setCarregando(true);
      setErro("");
      setAvisoConsulta("");

      try {
        const parametros = new URLSearchParams(mode === "history"
          ? { nome: termo, pagina: String(pagina) }
          : {frase:termo,pagina:String(pagina)});
        parametros.set("municipais", "1");
        const resposta = await fetch(
          `/api/candidatos/buscar?${parametros.toString()}`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (!resposta.ok) throw Error("Busca temporariamente indisponível.");

        const dados = (await resposta.json()) as RespostaBusca;
        if (
          !Array.isArray(dados.resultados) ||
          !Number.isFinite(dados.total) ||
          !Number.isFinite(dados.totalPaginas)
        ) {
          throw Error("Resposta de busca inválida.");
        }
        if (controller.signal.aborted) return;

        setResultados(atuais => {
          if (pagina === 1) return dados.resultados;
          const ids = new Set(atuais.map(item => item.id));
          return [
            ...atuais,
            ...dados.resultados.filter(item => !ids.has(item.id)),
          ];
        });
        setTotal(dados.total);
        setTotalPaginas(dados.totalPaginas);
        setAvisoConsulta(typeof dados.aviso==="string"?dados.aviso:"");
      } catch {
        if (!controller.signal.aborted) {
          setErro("Não foi possível pesquisar. Tente novamente.");
          setResultados([]);
          setTotal(0);
        }
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [termo, pagina, tentativa, podeBuscar, mode]);

  function digitar(valor: string) {
    setNome(valor);
    setResultados([]);
    setPagina(1);
    setTotal(0);
    setTotalPaginas(0);
    setErro("");
    setAvisoConsulta("");
    setCarregando(valor.trim().length >= 2);
  }

  return (
    <div className={compacto ? "mt-2" : "mt-5"}>
      {!compacto && <PesquisaPorVoz onTexto={digitar} />}
      <label htmlFor="busca-politico-ao-digitar" className="sr-only">Nome do representante</label>
      <div className={compacto ? "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3" : ""}>
        <div className={compacto ? "relative min-w-0 col-start-1 row-start-1" : "relative"}>
          {compacto ? <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg> : <>
            <div aria-hidden="true" className={`pointer-events-none absolute inset-0 flex items-center justify-center gap-3 px-3 text-slate-400 ${nome ? "hidden" : ""}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5 shrink-0"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg><span className="text-sm sm:text-base">Digite o nome do político</span></div>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={`pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 ${nome ? "" : "hidden"}`}><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></svg>
          </>}
          <input
            id="busca-politico-ao-digitar"
            ref={campo}
            type="text"
            inputMode="search"
            value={nome}
            onChange={evento => digitar(evento.target.value)}
            placeholder={compacto ? "Digite ou fale..." : ""}
            autoComplete="off"
            aria-describedby="abrangencia-busca-politicos"
            aria-controls="resultados-politicos-ao-digitar"
            className={compacto
              ? `min-h-14 w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 ${nome?"pr-12":"pr-3"} text-left text-base text-[#0C192B] caret-[#0C192B] outline-none placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-[#F4C64D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C192B]`
              : "min-h-14 w-full rounded-2xl border border-[#42536A] bg-[#0E1A29] py-3 px-12 text-center text-base text-white caret-white outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-[#FFC400] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071827]"}
          />
          {nome && <button type="button" aria-label="Limpar pesquisa" onClick={() => { digitar(""); campo.current?.focus(); }} className={`absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-[#B38600] ${compacto?"text-slate-600 hover:bg-slate-100":"text-slate-300 hover:bg-slate-700"}`}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5"><path d="m6 6 12 12M18 6 6 18" /></svg></button>}
        </div>
        {compacto && <PesquisaPorVoz onTexto={digitar} compacto />}
      </div>
      <p id="abrangencia-busca-politicos" className="mt-2 text-sm leading-5 text-slate-300">Base de candidaturas de 2026. Cobertura municipal: Londrina (PR). Outros municípios serão incorporados gradualmente.</p>

      <div
        id="resultados-politicos-ao-digitar"
        className={compacto && !podeBuscar ? "hidden" : "mt-5"}
        aria-live="polite"
        aria-busy={carregando}
      >
        {!podeBuscar && (
          <p className="text-sm leading-6 text-slate-300">
            Digite um nome ou faça uma pergunta.
          </p>
        )}

        {podeBuscar && carregando && (
          <p role="status" className="text-sm text-slate-300">
            Procurando representantes...
          </p>
        )}

        {podeBuscar && erro && !carregando && (
          <div className="rounded-xl border border-[#FFC400] p-4">
            <p role="alert" className="text-sm text-white">{erro}</p>
            <button
              type="button"
              className="mt-3 text-sm font-semibold text-[#FFC400] underline"
              onClick={() => setTentativa(atual => atual + 1)}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {podeBuscar && !carregando && !erro && total === 0 && (
          <p className="rounded-xl border border-[#344760] p-4 text-sm text-slate-300">
            {avisoConsulta||"Nenhum resultado encontrado. Tente um nome, município ou cargo."}
          </p>
        )}

        {podeBuscar && !erro && resultados.length > 0 && (
          <>
            {avisoConsulta&&<p className="mb-3 text-sm text-slate-300" role="status">{avisoConsulta}</p>}
            <p className="mb-3 text-sm text-slate-300">
              {total} {total === 1 ? "resultado encontrado" : "resultados encontrados"}
            </p>
            <div className="space-y-3" aria-label="Resultados da pesquisa">
              {resultados.map(politico => {
                const selecionado = selectedIds.includes(politico.id);
                if (onOpen) return <button key={politico.id} type="button" onClick={() => onOpen(politico)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left text-slate-950"><CandidatePhoto id={politico.id} name={politico.nomeUrna}/><span className="min-w-0 flex-1"><strong className="block">{politico.nomeUrna}</strong><span className="text-sm text-slate-600">{politico.municipio ? `${politico.cargoLabel} · ${politico.municipio} (${politico.uf})${politico.siglaPartido ? " · "+politico.siglaPartido : ""}` : <>Candidatura a {politico.cargoLabel} · {politico.siglaPartido} · {politico.uf}</>}</span>{politico.situacaoEleitoral && <span className="mt-1 block text-xs text-slate-600">{politico.situacaoEleitoral}</span>}</span><span aria-hidden="true">›</span></button>;
                return (
                  <div
                    key={politico.id}
                    className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#344760] bg-white p-3 text-black shadow-sm"
                  >
                    <CandidatePhoto id={politico.id} name={politico.nomeUrna} />
                    <div className="min-w-[100px] flex-[1_1_125px]">
                      <p className="text-[15px] font-bold leading-5 text-slate-950">
                        {politico.nomeUrna}
                      </p>
                      <p className="mt-2 text-sm leading-5 text-slate-600">
                        {politico.municipio ? <>{politico.cargoLabel} · {politico.municipio} ({politico.uf})</> : <>Candidatura a {politico.cargoLabel} · {politico.uf}</>}
                        <span className="block">
                          {politico.siglaPartido}{politico.numero!==null ? " · Nº "+politico.numero : ""}
                        </span>
                        {politico.situacaoEleitoral && <span className="block text-xs">{politico.situacaoEleitoral}</span>}
                      </p>
                    </div>
                    {mode === "history" ? (
                      <Link href={politico.municipio ? `/politicos/municipais/${encodeURIComponent(politico.id)}` : `/politicos/historico/${encodeURIComponent(politico.id)}`} className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-[#FFC400] px-3 py-3 text-xs font-bold text-black hover:bg-[#e9b300] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">Ver histórico</Link>
                    ) : selecionado ? (
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="inline-flex min-h-10 items-center rounded-xl bg-green-600 px-3 py-2 text-xs font-bold text-white" aria-label={`Você está acompanhando ${politico.nomeUrna}`}>
                          ✓ Acompanhando
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onDeselect?.(politico)}
                          className="min-h-9 rounded-lg px-1 py-2 text-right text-xs font-semibold text-slate-600 underline underline-offset-2 disabled:opacity-50"
                        >
                          Deixar de acompanhar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onSelect?.(politico)}
                        className="min-h-11 shrink-0 rounded-xl bg-[#FFC400] px-3 py-3 text-xs font-bold text-black disabled:opacity-50"
                      >
                        Acompanhar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {pagina < totalPaginas && (
              <button
                type="button"
                disabled={carregando}
                onClick={() => {
                  setCarregando(true);
                  setPagina(atual => atual + 1);
                }}
                className="mt-4 min-h-12 w-full rounded-xl border border-[#4c677e] bg-[#152d45] px-4 py-3 font-semibold text-white disabled:opacity-50"
              >
                Mostrar mais resultados
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
