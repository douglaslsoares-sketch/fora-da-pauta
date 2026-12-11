import Link from "next/link";
import {audioInstitucionalDisponivel,paragrafosInstitucionais,tituloInstitucional} from "@/lib/audioInstitucional";
import type {Metadata} from "next";
export const metadata:Metadata={title:"O que nos levou a criar o Fora da Pauta? | ForaDaPauta.org",description:"Conheça a motivação do Fora da Pauta, um projeto de comunicação popular, independente e participativa."};
export const dynamic="force-dynamic";
export default async function Page(){
 const temAudio=await audioInstitucionalDisponivel();
 return <main className="min-h-[100dvh] bg-[#0C192B] px-5 py-8 text-white"><article className="mx-auto max-w-xl space-y-5 text-base leading-relaxed">
 <h1 className="border-b border-white/20 pb-4 text-center text-3xl font-bold">{tituloInstitucional}</h1>
 {temAudio&&<div className="space-y-2"><p className="text-sm font-semibold">Ouça a apresentação</p><audio controls preload="none" aria-label="Ouvir O que nos levou a criar o Fora da Pauta?" src="/api/institucional/audio" className="w-full"/></div>}
 {paragrafosInstitucionais.map((texto,i)=><p key={i} className={i===paragrafosInstitucionais.length-1?"border-t border-white/20 pt-5 text-center text-2xl font-bold text-[#F4C64D]":undefined}>{texto}</p>)}
 <Link href="/" className="block rounded-xl bg-[#F4C64D] px-5 py-4 text-center font-bold text-[#0C192B]">Conhecer nossas iniciativas</Link>
 </article></main>;
}
