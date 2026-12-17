"use client";
import { useEffect, useState } from "react";

type Fonte = {nome: string; estado: string; publicacoes: number; referencias: number};
type Fila = {
  estado: string; total: number;
  ultima: {concluida_em: string; pessoas: number; eleitos: number; novas: number; fontes: Fonte[]} | null;
  referencias: {chave: string; nome: string; titulo: string; fonte: string; fonte_url: string; publicada_em: string | null; eleito_2026: boolean}[];
};
export default function ColetaAutomatica() {
  const [fila, setFila] = useState<Fila|null>(null);
  const [pagina, setPagina] = useState(0);
  const [versao, setVersao] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  useEffect(() => {
    const controle = new AbortController();
    fetch("/api/admin/coleta-publica?pagina="+pagina, {cache:"no-store", signal:controle.signal})
      .then(async r => { const dados = await r.json(); if (!r.ok) throw new Error(dados.erro ?? "Falha na consulta."); return dados as Fila; })
      .then(dados => {setFila(dados);setErro("");})
      .catch(e => {if (!controle.signal.aborted) setErro(e.message);});
    return () => controle.abort();
  }, [pagina, versao]);
  async function coletar() {
    setCarregando(true); setMensagem(""); setErro("");
    try {
      const resposta = await fetch("/api/admin/coleta-publica",{method:"POST",cache:"no-store"});
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.erro ?? "Falha na coleta.");
      setMensagem(dados.estado === "em-andamento" ? "Já existe uma coleta em andamento. Atualize a fila depois." : Array.isArray(dados.fontes) && dados.fontes.every((f: Fonte)=>f.estado!=="consultada") ? "Execução registrada, mas nenhuma fonte pôde ser consultada. Veja os detalhes abaixo." : "Coleta concluída. "+dados.novas+" novas referências armazenadas para revisão.");
      setPagina(0); setVersao(v=>v+1);
    } catch(e) {setErro(e instanceof Error ? e.message : "Falha na coleta.");}
    finally {setCarregando(false);}
  }
  return <section className="mt-6 rounded-xl border border-black/10 bg-white p-5">
    <h2 className="text-xl font-bold">Coleta automática</h2>
    <p className="mt-2 text-sm leading-6 text-black/70">A consulta diária cruza as publicações recentes das fontes cadastradas com a base eleitoral de 2026. Eleitos aparecem primeiro na fila, sem excluir os demais. As referências são possíveis menções, não fatos confirmados nem registros da cronologia.</p>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" disabled={carregando||fila?.estado==="preview"} onClick={coletar} className="rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{carregando?"Consultando fontes…":"Executar coleta agora"}</button>
      <button type="button" onClick={()=>setVersao(v=>v+1)} className="font-semibold text-blue-800 underline">Atualizar fila</button>
    </div>
    {mensagem && <p role="status" className="mt-3 text-sm text-green-800">{mensagem}</p>}
    {erro && <p role="alert" className="mt-3 text-sm text-red-700">{erro}</p>}
    {!fila && !erro && <p className="mt-3 text-sm">Consultando fila…</p>}
    {fila?.estado==="preview" && <p className="mt-3 text-sm">A coleta persistente funciona apenas no painel oficial.</p>}
    {fila?.estado==="ainda-nao-iniciada" && <p className="mt-3 text-sm">A primeira coleta ainda não foi executada. O agendamento diário fará a consulta; também é possível iniciá-la acima.</p>}
    {fila?.ultima && <div className="mt-5 rounded-lg bg-[#f1f3f5] p-4 text-sm">
      <h3 className="font-semibold">Última execução: {new Date(fila.ultima.concluida_em).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</h3>
      <p className="mt-1">{fila.ultima.pessoas.toLocaleString("pt-BR")} candidaturas pesquisadas · {fila.ultima.eleitos.toLocaleString("pt-BR")} eleitos na base · {fila.ultima.novas} novas referências</p>
      <ul className="mt-3 space-y-2">{fila.ultima.fontes.map(f=><li key={f.nome}><strong>{f.nome}</strong>: {f.estado==="consultada"?f.publicacoes+" publicações, "+f.referencias+" possíveis referências":f.estado==="limite"?"Limite de referências excedido; fonte não armazenada.":"Falha na consulta; não significa ausência de atividades."}</li>)}</ul>
    </div>}
    {fila && fila.estado!=="preview" && <div className="mt-5">
      <h3 className="font-bold">Fila para revisão ({fila.total.toLocaleString("pt-BR")})</h3>
      <p className="mt-1 text-sm text-black/70">Confirme a identidade, a data do fato, o contexto, as fontes e os desdobramentos antes de qualquer publicação.</p>
      {fila.referencias.length===0 && <p className="mt-3 text-sm">Nenhuma referência pendente nesta página. A cobertura ainda é parcial.</p>}
      <ul className="mt-3 divide-y divide-black/10">{fila.referencias.map(r=><li key={r.chave} className="py-4">
        <p className="text-xs text-black/70">{r.nome}{r.eleito_2026?" · eleito em 2026":""} · {r.fonte}{r.publicada_em?" · "+new Date(r.publicada_em).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):""}</p>
        <a href={r.fonte_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-blue-800 underline">{r.titulo}</a>
      </li>)}</ul>
      {fila.total>30 && <div className="mt-3 flex items-center gap-4">
        <button type="button" disabled={pagina===0} onClick={()=>setPagina(p=>p-1)} className="font-semibold text-blue-800 disabled:text-black/30">Anterior</button>
        <span className="text-sm">Página {pagina+1}</span>
        <button type="button" disabled={(pagina+1)*30>=fila.total} onClick={()=>setPagina(p=>p+1)} className="font-semibold text-blue-800 disabled:text-black/30">Próxima</button>
      </div>}
    </div>}
  </section>;
}
