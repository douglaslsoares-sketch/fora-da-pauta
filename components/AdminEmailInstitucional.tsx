"use client";
import {useState} from "react";

const gmail="https://mail.google.com/mail/u/0/#search/in%3Aanywhere%20to%3Acontato%40foradapauta.org";
const gmailTeste="https://mail.google.com/mail/u/0/#search/in%3Aanywhere%20from%3Arecados%40foradapauta.org";
type Resultado={situacao?:"aceito"|"recusado"|"inconclusivo";mensagem?:string;erro?:string;assunto?:string;id?:string};

export default function AdminEmailInstitucional({producao}:{producao:boolean}) {
  const [confirmar,setConfirmar]=useState(false);
  const [enviando,setEnviando]=useState(false);
  const [resultado,setResultado]=useState<Resultado|null>(null);

  async function enviar(){
    if(!producao||!confirmar||enviando)return;
    setEnviando(true);setResultado(null);setConfirmar(false);
    try{
      const r=await fetch("/api/admin/contatos-politicos/dominio-resend",{method:"POST",cache:"no-store"});
      const dados:Resultado=await r.json();
      setResultado(dados);
    }catch{setResultado({erro:"Não foi possível confirmar o resultado. Confira o Gmail antes de repetir."});}
    finally{setEnviando(false);}
  }
  return <section className="rounded-xl border border-black/10 bg-white p-5" aria-labelledby="email-institucional">
    <h2 id="email-institucional" className="text-lg font-semibold">E-mail institucional</h2>
    <p className="mt-3 text-sm leading-6 text-black/70">As mensagens dirigidas a <strong>contato@foradapauta.org</strong> foram configuradas para encaminhamento pelo Cloudflare ao Gmail. O endereço não possui uma caixa postal separada no Resend.</p>
    <a href={gmail} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#075cf0] px-4 py-3 font-semibold text-white">Abrir mensagens recebidas no Gmail</a>
    <p className="mt-2 text-sm text-black/60">Use o Gmail que recebe os encaminhamentos. Se necessário, troque de conta. A busca inclui spam e lixeira.</p>
    <div className="mt-5 border-t border-slate-200 pt-4">
      <h3 className="font-semibold">Testar envio institucional</h3>
      <dl className="mt-3 grid gap-1 text-sm">
        <div><dt className="inline font-semibold">De: </dt><dd className="inline">recados@foradapauta.org</dd></div>
        <div><dt className="inline font-semibold">Para e respostas: </dt><dd className="inline">contato@foradapauta.org</dd></div>
      </dl>
      <p className="mt-3 text-sm leading-6 text-black/65">Teste manual, limitado a uma mensagem por dia ao nosso próprio endereço. O envio geral de e-mails permanece bloqueado.</p>
      {!producao&&<p className="mt-3 text-sm font-semibold text-amber-800">Prévia: o envio real é restrito ao ambiente oficial.</p>}
      {!confirmar ? <button type="button" disabled={!producao||enviando||resultado?.situacao==="aceito"} onClick={()=>setConfirmar(true)} className="mt-3 rounded-lg bg-[#075cf0] px-4 py-3 font-semibold text-white disabled:opacity-50">{enviando?"Enviando teste…":"Enviar e-mail de teste"}</button>
        : <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm">Enviar agora uma mensagem de teste somente a contato@foradapauta.org?</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={()=>void enviar()} className="rounded-lg bg-[#075cf0] px-4 py-3 font-semibold text-white">Confirmar envio</button>
              <button type="button" onClick={()=>setConfirmar(false)} className="rounded-lg border border-slate-300 px-4 py-3 font-semibold">Cancelar</button>
            </div>
          </div>}
      {resultado&&<div role="status" aria-live="polite" className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <p className="font-semibold">{resultado.situacao==="aceito"?"Aceito pelo Resend — entrega ainda não confirmada":resultado.situacao==="recusado"?"Envio recusado":"Resultado não confirmado"}</p>
        <p className="mt-2">{resultado.mensagem||resultado.erro}</p>
        {resultado.assunto&&<p className="mt-2">Assunto: {resultado.assunto}</p>}
        <a href={gmailTeste} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-semibold text-blue-800 underline">Procurar o e-mail de teste no Gmail</a>
      </div>}
    </div>
  </section>;
}
