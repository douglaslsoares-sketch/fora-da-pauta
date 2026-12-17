"use client";
import { useState, type FormEvent } from "react";
import type { PendenciaPesquisa } from "@/lib/eleicoes/pesquisa-publica";
type Pessoa = { id: string; nomeUrna: string; nomeCompleto: string; uf: string; cargoLabel: string };
type Resultado = { fonte: string; consultadaEm: string; pendencias: PendenciaPesquisa[] };
export default function PesquisaPainel() {
  const [nome, setNome] = useState("");
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [selecionada, setSelecionada] = useState<Pessoa | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [buscou, setBuscou] = useState(false);
  async function buscar(e: FormEvent) {
    e.preventDefault();
    if (ocupado || nome.trim().length < 2) return;
    setOcupado(true); setErro(""); setResultado(null); setSelecionada(null); setPessoas([]); setBuscou(false);
    try {
      const r = await fetch("/api/candidatos/buscar?" + new URLSearchParams({nome: nome.trim()}), {cache:"no-store"});
      if (!r.ok) throw new Error();
      const dados = await r.json();
      setPessoas(dados.resultados); setBuscou(true);
    } catch { setErro("Não foi possível buscar na base eleitoral."); }
    finally { setOcupado(false); }
  }
  async function consultar() {
    if (!selecionada || ocupado) return;
    setOcupado(true); setErro(""); setResultado(null);
    try {
      const r = await fetch("/api/admin/pesquisa-publica?" + new URLSearchParams({id: selecionada.id}), {method:"POST",cache:"no-store"});
      const dados = await r.json();
      if (!r.ok) { setErro(dados.erro ?? "Falha na consulta."); return; }
      setResultado(dados);
    } catch { setErro("Falha na consulta. Tente novamente."); }
    finally { setOcupado(false); }
  }
  return <div className="mt-6 space-y-5">
    <form onSubmit={buscar} className="flex gap-2">
      <input aria-label="Nome da figura política" className="min-w-0 flex-1 rounded-lg border border-black/20 bg-white p-3" value={nome} onChange={e=>setNome(e.target.value)} minLength={2} maxLength={120} required disabled={ocupado} placeholder="Nome da figura política"/>
      <button disabled={ocupado} className="rounded-lg bg-[#075cf0] px-5 font-semibold text-white disabled:opacity-50">Buscar</button>
    </form>
    {buscou && !pessoas.length && <p>Nenhum nome encontrado na base eleitoral.</p>}
    {pessoas.length>0 && <div className="space-y-2">{pessoas.map(p=><button key={p.id} disabled={ocupado} onClick={()=>{setSelecionada(p);setResultado(null);setErro("");}} aria-pressed={selecionada?.id===p.id} className={"block w-full rounded-lg border p-3 text-left "+(selecionada?.id===p.id?"border-blue-600 bg-blue-50":"border-black/10 bg-white")}><strong>{p.nomeUrna}</strong> — {p.nomeCompleto}<span className="block text-sm">{p.cargoLabel} · {p.uf} (candidatura)</span></button>)}<p className="text-xs">Até 40 resultados. Refine o nome se necessário.</p></div>}
    {selecionada && <div className="rounded-lg bg-white p-4"><p><strong>{selecionada.nomeUrna}</strong></p><p className="mt-2 text-sm">Fonte piloto: Agência Brasil — Política. Apenas publicações recentes.</p><button disabled={ocupado} onClick={consultar} className="mt-3 rounded-lg bg-[#075cf0] p-3 font-semibold text-white disabled:opacity-50">Consultar fonte piloto</button></div>}
    {ocupado && <p role="status">Consultando…</p>}
    {erro && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{erro}</p>}
    {resultado && <section className="space-y-3" aria-live="polite">
      <h2 className="text-xl font-bold">{resultado.pendencias.length} possíveis referências</h2>
      <p className="text-sm">Consulta em {new Date(resultado.consultadaEm).toLocaleString("pt-BR")}. Resultados não confirmados e não armazenados. Ausência de referências não significa ausência de atividades.</p>
      {resultado.pendencias.map(p=><article key={p.chave} className="rounded-lg bg-white p-4">
        <h3 className="font-bold">{p.descoberta.titulo}</h3>
        <p className="text-sm">Publicação: {p.descoberta.publicadaEm ?? "Data não informada"}</p>
        <a href={p.descoberta.fonteUrl} target="_blank" rel="noopener noreferrer" className="text-blue-800 underline">Consultar fonte original</a>
        <details className="mt-3"><summary className="cursor-pointer font-semibold">Verificações necessárias</summary><ul className="list-disc pl-6 text-sm">{p.verificacoes.map(v=><li key={v}>{v}</li>)}</ul></details>
      </article>)}
    </section>}
  </div>;
}
