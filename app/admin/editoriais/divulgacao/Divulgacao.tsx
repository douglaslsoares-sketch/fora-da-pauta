"use client";
import {useState,useEffect} from "react";
import type {Editorial} from "@/app/editoriais/acervo";
export default function Divulgacao({artigo}:{artigo:Editorial}){
 const url="https://foradapauta.org/editoriais/"+encodeURIComponent(artigo.slug)+"?utm_source=whatsapp";
 const chamada=artigo.slug==="quem-e-o-mercado"?"O mercado exige corte de gastos. Mas quem fala em seu nome? E quais gastos deveriam ser cortados?":artigo.resumo.trim()||artigo.texto[0]?.trim()||"";
 const inicial="*"+artigo.titulo+"*\n\n"+chamada+"\n\nLeia ou ouça nosso editorial:\n\n"+url;
 const chave="divulgacao-whatsapp:"+artigo.id;
 const [mensagem,setMensagem]=useState(inicial),[aviso,setAviso]=useState("");
 useEffect(()=>{try{const salva=localStorage.getItem(chave);if(salva!==null)setMensagem(salva)}catch{}},[chave]);
 function salvar(){try{localStorage.setItem(chave,mensagem);setAviso("Mensagem salva neste navegador.")}catch{setAviso("Não foi possível salvar.")}}
 async function copiar(){try{await navigator.clipboard.writeText(mensagem);setAviso("Mensagem copiada.")}catch{setAviso("Não foi possível copiar automaticamente.")}}
 return <section className="mt-6 rounded-xl border border-black/10 bg-white p-6"><h2 className="text-xl font-bold">WhatsApp</h2><div className="mt-4 grid gap-6 md:grid-cols-2"><div><img src={artigo.capa} alt={artigo.titulo} referrerPolicy="no-referrer" className="w-full rounded-lg"/><a href={artigo.capa} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-semibold underline">Abrir imagem original</a></div><label className="block font-semibold">Mensagem<textarea rows={12} className="mt-2 block w-full rounded-lg border border-black/20 p-3 font-normal" value={mensagem} onChange={e=>{setMensagem(e.target.value);setAviso("")}}/></label></div><div className="mt-4 flex flex-wrap gap-3"><button onClick={salvar} className="rounded-lg bg-[#0E1A29] px-5 py-3 font-bold text-white">Salvar mensagem</button><button onClick={()=>void copiar()} className="rounded-lg bg-[#F4C64D] px-5 py-3 font-bold">Copiar mensagem</button></div><p role="status" className="mt-3 text-sm">{aviso}</p><p className="mt-2 text-sm text-black/60">A publicação não é enviada automaticamente. A mensagem editada fica salva neste navegador.</p></section>;
}
