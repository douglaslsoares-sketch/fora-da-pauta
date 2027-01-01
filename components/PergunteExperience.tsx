"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type Answer = { pergunta: string; resposta: string; fonte: string | null; rotulo: string };
const campo = "w-full rounded-xl border border-[#52647C] bg-[#14253A] px-4 py-3 text-base text-white placeholder:text-slate-400 focus:border-[#F4C64D] focus:outline-none";
const botao = "min-h-12 w-full rounded-xl bg-[#F4C64D] px-5 py-3 font-bold text-[#0C192B] hover:bg-[#FFD878] disabled:opacity-50";
export function PergunteExperience({origem}:{origem:string}) {
  const [pergunta,setPergunta] = useState("");
  const [etapa,setEtapa] = useState<"perguntar"|"resposta"|"pesquisar"|"recebida">("perguntar");
  const [resposta,setResposta] = useState<Answer|null>(null);
  const [canal,setCanal] = useState<"email"|"whatsapp"|"nenhum">("nenhum");
  const [contato,setContato] = useState("");
  const [consentimento,setConsentimento] = useState(false);
  const [website,setWebsite] = useState("");
  const [trackingPath,setTrackingPath] = useState("");
  const [copiado,setCopiado] = useState(false);
  const [busy,setBusy] = useState(false);
  const [erro,setErro] = useState("");

  async function enviar(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErro("");
    try {
      const pesquisa = etapa === "pesquisar";
      const req = await fetch("/api/pergunte",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({acao:pesquisa?"pesquisar":"consultar",pergunta,origem,website,...(pesquisa?{canal,contato,consentimento}:{})})});
      const data = await req.json();
      if (!req.ok) throw new Error(data.erro || "Não foi possível concluir.");
      if (pesquisa) {
        if (typeof data.trackingPath !== "string" || !/^\/pergunta\/[A-Za-z0-9_-]{30,100}$/.test(data.trackingPath)) throw new Error("Não foi possível confirmar o recebimento.");
        setTrackingPath(data.trackingPath); setContato(""); setConsentimento(false); setEtapa("recebida");
      } else {
        setResposta(data.resposta ?? null);
        setEtapa(data.resposta ? "resposta" : "pesquisar");
      }
    } catch(e) { setErro(e instanceof Error ? e.message : "Não foi possível concluir."); }
    finally { setBusy(false); }
  }

  function outra() {
    setPergunta("");setResposta(null);setEtapa("perguntar");setErro("");setTrackingPath("");setCanal("nenhum");setContato("");setConsentimento(false);setCopiado(false);
  }

  return <div className="mt-6 space-y-5">
    {etapa === "recebida" ? <section aria-live="polite" className="space-y-4 rounded-xl border border-[#52647C] bg-[#14253A] p-5">
      <h2 className="text-xl font-bold text-[#F4C64D]">Pergunta recebida.</h2>
      <p>Ela foi encaminhada para análise. {canal !== "nenhum" ? "Usaremos o contato que você informou para retornar quando a resposta estiver pronta." : "Você pode consultar a resposta pelo link privado."}</p>
      <p className="text-sm text-slate-300">Guarde este link de acompanhamento. Não o compartilhe se quiser manter sua pergunta privada.</p>
      <Link href={trackingPath} className="block rounded-xl bg-[#F4C64D] px-4 py-3 text-center font-bold text-[#0C192B]">Acompanhar minha pergunta</Link>
      <button type="button" className="w-full rounded-xl border border-white/30 px-4 py-3 font-semibold" onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+trackingPath);setCopiado(true)}catch{setCopiado(false)}}}>{copiado?"Link copiado":"Copiar link"}</button>
      <button type="button" onClick={outra} className="text-sm font-semibold text-[#F4C64D] underline">Fazer outra pergunta</button>
    </section> : etapa === "resposta" && resposta ? <section aria-live="polite" className="space-y-4 rounded-xl border border-[#52647C] bg-[#14253A] p-5">
      <p className="break-words text-sm text-slate-300">{pergunta}</p>
      <h2 className="text-xl font-bold text-[#F4C64D]">Nossa resposta</h2>
      <p className="whitespace-pre-wrap break-words leading-7">{resposta.resposta}</p>
      {resposta.fonte ? <Link className="block font-semibold text-[#F4C64D] underline" href={resposta.fonte}>{resposta.rotulo}</Link> : <p className="text-sm text-slate-300">{resposta.rotulo}. Informação já publicada; pode precisar de atualização.</p>}
      <button type="button" onClick={()=>setEtapa("pesquisar")} className={botao}>Quero aprofundar esta questão</button>
      <button type="button" onClick={outra} className="text-sm font-semibold text-[#F4C64D] underline">Fazer outra pergunta</button>
    </section> : <form onSubmit={enviar} className="space-y-4">
      {etapa === "perguntar" ? <>
        <label htmlFor="pergunte-texto" className="sr-only">Sua pergunta</label>
        <textarea id="pergunte-texto" rows={5} required maxLength={2000} value={pergunta} onChange={e=>setPergunta(e.target.value)} placeholder="Escreva sua pergunta aqui..." className={campo}/>
        <p className="text-sm text-slate-300">Não inclua informações pessoais ou dados de terceiros na pergunta.</p>
      </> : <>
        <div role="status" className="rounded-xl border border-[#52647C] bg-[#14253A] p-4">
          <h2 className="text-lg font-bold text-[#F4C64D]">{resposta?"Vamos aprofundar?":"Ainda não temos uma resposta segura."}</h2>
          <p className="mt-2 leading-7">Podemos pesquisar sua questão. Como prefere receber a resposta?</p>
          <p className="mt-3 break-words text-sm leading-6 text-slate-300">{pergunta}</p>
          <button type="button" disabled={busy} onClick={()=>{setEtapa("perguntar");setResposta(null);setErro("")}} className="mt-2 text-sm text-[#F4C64D] underline">Editar pergunta</button>
        </div>
        <fieldset disabled={busy} className="space-y-2"><legend className="mb-2 font-semibold">Escolha como receber</legend>
          {([["email","E-mail"],["whatsapp","WhatsApp"],["nenhum","Somente pelo link privado"]] as const).map(([valor,rotulo])=><label key={valor} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-[#52647C] px-4 py-3"><input type="radio" name="canal" checked={canal===valor} onChange={()=>{setCanal(valor);setContato("");setConsentimento(false)}} className="h-5 w-5 accent-[#F4C64D]"/>{rotulo}</label>)}
        </fieldset>
        {canal !== "nenhum" && <>
          <label className="block font-semibold" htmlFor="pergunte-contato">{canal==="email"?"Seu e-mail":"Seu WhatsApp (com código do país e DDD)"}</label>
          <input id="pergunte-contato" type={canal==="email"?"email":"tel"} autoComplete={canal==="email"?"email":"tel"} required disabled={busy} maxLength={254} placeholder={canal==="email"?"voce@exemplo.com":"+55 DDD número"} value={contato} onChange={e=>setContato(e.target.value)} className={campo}/>
          <label className="flex items-start gap-3 text-sm leading-6 text-slate-200"><input type="checkbox" required disabled={busy} checked={consentimento} onChange={e=>setConsentimento(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#F4C64D]"/>Autorizo o uso deste contato exclusivamente para receber a resposta. Ele não será publicado nem usado para propaganda.</label>
        </>}
        <p className="text-sm leading-6 text-slate-300">Sua pergunta é privada. Ela poderá inspirar uma pauta de interesse coletivo, sem revelar sua identidade.</p>
      </>}
      <div hidden aria-hidden="true"><input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></div>
      {erro && <p role="alert" className="rounded-lg border border-red-300 px-4 py-3 text-red-200">{erro}</p>}
      <button type="submit" disabled={busy || !pergunta.trim() || (etapa==="pesquisar" && canal!=="nenhum" && (!contato.trim() || !consentimento))} className={botao}>{busy?"Aguarde...":etapa==="pesquisar"?"Enviar para pesquisa":"Perguntar"}</button>
    </form>}
  </div>;
}
