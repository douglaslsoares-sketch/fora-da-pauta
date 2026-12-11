"use client";

import { useEffect, useRef, useState } from "react";

export default function Comentarios({id,previa=false}:{id:string;previa?:boolean}) {
  const [texto, setTexto] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const [transcrevendo, setTranscrevendo] = useState(false);
  const [audioGravado, setAudioGravado] = useState<Blob | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [protocolo, setProtocolo] = useState("");
  const [lista,setLista]=useState<{id:string;texto:string;criado_em:string}[]>([]);
  const [denunciados,setDenunciados]=useState<string[]>([]);
  useEffect(()=>{if(previa)return;fetch("/api/comentarios?id="+encodeURIComponent(id)).then(r=>r.json()).then(d=>{if(d.erro)setErro(d.erro);else setLista(d.comentarios||[]);}).catch(()=>setErro("Não foi possível carregar os comentários."));},[id,previa]);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach(track => track.stop());
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
  }, []);

  function limparAudio() {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setAudioUrl(null);
    setAudioGravado(null);
  }

  async function transcreverAudio(blob: Blob) {
    setTranscrevendo(true);
    setErro("");
    try {
      if (blob.size > 3 * 1024 * 1024) throw Error("O áudio ficou grande demais. Grave uma mensagem mais curta.");
      const tipo = blob.type.split(";")[0] || "audio/webm";
      const extensao = tipo.includes("mp4") ? "mp4" : tipo.includes("ogg") ? "ogg" : "webm";
      const dados = new FormData();
      dados.append("audio", blob, "recado." + extensao);
      const resposta = await fetch("/api/audio/transcrever", { method: "POST", body: dados });
      const resultado = await resposta.json() as { text?: string; error?: string };
      if (!resposta.ok || !resultado.text?.trim()) throw Error(resultado.error || "Não foi possível transcrever. Tente novamente.");
      const textoTranscrito = resultado.text.trim();
      if (textoTranscrito.length > 2000) throw Error("A transcrição excedeu 2.000 caracteres. Grave um recado mais curto.");
      if (texto.length + textoTranscrito.length + (texto.trim() ? 1 : 0) > 2000) throw Error("O recado ultrapassaria 2.000 caracteres. Reduza o texto antes de transcrever.");
      setTexto(anterior => anterior.trim() ? anterior.trim() + "\n" + textoTranscrito : textoTranscrito);
      setAudioUrl(atual => { if (atual) URL.revokeObjectURL(atual); return null; });
      audioUrlRef.current = null;
      setAudioGravado(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível transcrever. Você pode tentar novamente ou escrever o recado.");
    } finally {
      setTranscrevendo(false);
    }
  }

  async function iniciarGravacao() {
    if(previa)return;
    setErro("");
    setProtocolo("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErro("Este navegador não permite gravar áudio.");
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      limparAudio();
      chunks.current = [];
      const gravador = new MediaRecorder(media);
      recorder.current = gravador;
      gravador.ondataavailable = event => { if (event.data.size) chunks.current.push(event.data); };
      gravador.onstop = () => {
        const blob = new Blob(chunks.current, { type: gravador.mimeType || "audio/webm" });
        if (blob.size) {
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          setAudioUrl(url);
          setAudioGravado(blob);
          void transcreverAudio(blob);
        }
        media.getTracks().forEach(track => track.stop());
        stream.current = null;
        setGravando(false);
      };
      gravador.start();
      setGravando(true);
    } catch {
      setErro("Não foi possível acessar o microfone. Confira a permissão do navegador.");
    }
  }

  async function mandar(){if(previa||!texto.trim()||enviando||gravando||transcrevendo||audioUrl)return;setEnviando(true);setErro("");try{const r=await fetch("/api/comentarios",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,texto})});const d=await r.json();if(!r.ok)throw Error(d.erro);setLista(a=>[d.comentario,...a]);setTexto("");setProtocolo("Publicado.");}catch(e){setErro(e instanceof Error?e.message:"Falha na publicação.");}finally{setEnviando(false);}}
 async function denunciar(comentario:string){if(previa)return;try{const r=await fetch("/api/comentarios",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,comentario,acao:"denunciar"})});if(!r.ok)throw Error();setDenunciados(a=>[...a,comentario]);}catch{setErro("Não foi possível registrar a denúncia.");}}
 return <section className="my-6 space-y-3 rounded-xl border border-white/30 p-4"><h2 className="text-xl font-bold">Deixe seu comentário</h2><p>O que você pensa sobre esta publicação?</p>{previa&&<p className="text-sm text-[#F4C64D]">Prévia: os comentários serão habilitados após a publicação.</p>}<textarea aria-label="Seu comentário" value={texto} onChange={e=>{setTexto(e.target.value);setProtocolo("");}} maxLength={2000} rows={4} disabled={previa||enviando||transcrevendo||gravando} placeholder="Escreva seu comentário..." className="w-full rounded-lg bg-white p-3 text-black"/><button type="button" disabled={previa||transcrevendo||enviando} onClick={()=>gravando?recorder.current?.stop():void iniciarGravacao()} className="w-full rounded-lg border border-white/40 p-3 font-bold">{transcrevendo?"Transcrevendo...":gravando?"Parar gravação":"🎙 Gravar comentário"}</button><p className="text-sm text-slate-300">Revise o texto antes de publicar. O áudio é enviado ao serviço de transcrição; somente o texto será publicado.</p>{audioUrl&&!transcrevendo&&<div><audio controls src={audioUrl}/><button onClick={()=>audioGravado&&void transcreverAudio(audioGravado)}>Tentar novamente</button> · <button onClick={limparAudio}>Descartar áudio</button></div>}<p className="text-sm">O comentário será público. Respeite as opiniões divergentes e não exponha dados pessoais.</p><button disabled={previa||!texto.trim()||enviando||gravando||transcrevendo||!!audioUrl} onClick={()=>void mandar()} className="w-full rounded-lg bg-[#F4C64D] p-3 font-bold text-[#0C192B] disabled:opacity-50">{enviando?"Publicando...":"Publicar comentário"}</button>{erro&&<p role="alert">{erro}</p>}{protocolo&&<p role="status">{protocolo}</p>}<h3 className="border-t border-white/30 pt-4 font-bold">Comentários</h3>{!lista.length&&<p>Seja o primeiro a participar.</p>}{lista.map(c=><article key={c.id} className="border-b border-white/20 py-3"><p className="whitespace-pre-wrap break-words">{c.texto}</p><button disabled={denunciados.includes(c.id)} onClick={()=>void denunciar(c.id)} className="mt-2 text-xs underline">{denunciados.includes(c.id)?"Denúncia registrada":"Denunciar"}</button></article>)}</section>;
}
