"use client";

import { useId, useState } from "react";
import type { ContextoVotacaoCamara as Contexto, MateriaRelacionada } from "@/lib/eleicoes/contexto-votacao-camara";

function Materias({ titulo, materias, total }: { titulo: string; materias: MateriaRelacionada[]; total: number }) {
  if (!materias.length) return null;
  return (
    <div className="space-y-2">
      <p className="font-semibold text-white">{titulo}</p>
      <ul className="space-y-3">
        {materias.map(m => (
          <li key={m.url} className="border-l border-slate-500 pl-3">
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C64D] underline">{m.identificacao}</a>
            {m.ementa ? <p className="mt-1 whitespace-pre-wrap">{m.ementa}</p> : <p className="mt-1 text-slate-300">Ementa não informada neste registro.</p>}
          </li>
        ))}
      </ul>
      {total > materias.length && <p>Exibindo {materias.length} de {total}. Consulte a fonte para ver todas.</p>}
    </div>
  );
}

export function ContextoVotacaoCamara({ id, fonte }: { id: string; fonte: string }) {
  const painelId = useId();
  const [aberto, setAberto] = useState(false);
  const [contexto, setContexto] = useState<Contexto | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);

  async function consultar() {
    setAberto(true);
    if (carregando) return;
    setCarregando(true);
    setErro(false);
    try {
      const resposta = await fetch(`/api/politicos/contexto-votacao?id=${encodeURIComponent(id)}`);
      if (!resposta.ok) throw new Error();
      const dados = await resposta.json() as Contexto;
      if (dados.id !== id) throw new Error();
      setContexto(dados);
    } catch {
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }

  function alternar() {
    if (aberto) { setAberto(false); return; }
    if (contexto) setAberto(true);
    else void consultar();
  }

  const temContexto = contexto && (contexto.abertura || contexto.possiveisObjetos.length > 0 || contexto.materiasAfetadas.length > 0);
  return (
    <div className="mt-3">
      <button type="button" aria-expanded={aberto} aria-controls={painelId} className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-[#F4C64D] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]" onClick={alternar}>
        {aberto ? "Ocultar contexto" : "Entenda esta votação"}
      </button>
      <div id={painelId} hidden={!aberto} aria-live="polite" aria-busy={carregando} className="space-y-3 rounded-lg border border-[#344760] p-3 text-sm leading-6 text-slate-200">
        {carregando && <p>Consultando a fonte oficial…</p>}
        {erro && <div><p>Não foi possível consultar o contexto na Câmara neste momento.</p><button type="button" className="mt-2 min-h-11 text-[#F4C64D] underline" onClick={() => void consultar()}>Tentar novamente</button></div>}
        {contexto && (
          <>
            {contexto.abertura && <div><p className="font-semibold text-white">Registro de abertura da votação</p><p>{contexto.abertura}</p></div>}
            <Materias titulo="Matérias relacionadas (afetadas pela votação)" materias={contexto.materiasAfetadas.slice(0, 2)} total={Math.min(contexto.totalAfetadas, 2)} />
            {!temContexto && <p>A fonte não permite identificar com segurança a matéria efetivamente votada.</p>}
            <p className="text-xs leading-5 text-slate-300">A matéria relacionada não indica, por si só, o que foi votado. O voto individual pode se referir a uma parte do projeto ou a um procedimento.</p>
            {(contexto.totalPossiveis > 0 || contexto.totalAfetadas > 2) && (
              <details className="border-t border-[#344760] pt-2">
                <summary className="min-h-11 cursor-pointer py-2 font-medium text-[#F4C64D]">Ver documentos relacionados</summary>
                <div className="space-y-4 pb-2">
                  {contexto.totalAfetadas > 2 && <Materias titulo="Todas as matérias afetadas" materias={contexto.materiasAfetadas} total={contexto.totalAfetadas} />}
                  <Materias titulo="Possíveis objetos da votação (não necessariamente votados)" materias={contexto.possiveisObjetos} total={contexto.totalPossiveis} />
                </div>
              </details>
            )}
          </>
        )}
        <a href={fonte} target="_blank" rel="noopener noreferrer" className="inline-block font-medium text-[#F4C64D] underline">Conferir dados oficiais da Câmara</a>
      </div>
    </div>
  );
}
