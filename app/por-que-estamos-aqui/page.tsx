import Link from "next/link";
import {audioInstitucionalDisponivel,audioProvisorioInstitucional,paragrafosInstitucionais,tituloInstitucional,textoInstitucional} from "@/lib/audioInstitucional";
import type {Metadata} from "next";
import {LeituraVoz} from "@/components/LeituraVoz";
export const metadata:Metadata={title:"O que é o Fora da Pauta? | ForaDaPauta.org",description:"Conheça o projeto de comunicação popular e independente que investiga, valoriza a vida, promove participação e acompanha resultados."};
export const dynamic="force-dynamic";
export default async function Page(){
 const temAudio=Boolean(audioProvisorioInstitucional)||await audioInstitucionalDisponivel();
 return <main className="min-h-[100dvh] bg-[#0C192B] px-5 py-8 text-white"><article className="mx-auto max-w-xl space-y-5 text-base leading-relaxed">
 <h1 className="border-b border-white/20 pb-4 text-center text-3xl font-bold">{tituloInstitucional}</h1>
 {temAudio?<div className="space-y-2"><p className="text-sm font-semibold">Ouça a apresentação</p><audio controls preload="none" aria-label="Ouvir O que é o Fora da Pauta?" src="/api/institucional/audio" className="w-full"/></div>:<LeituraVoz texto={textoInstitucional}/> }
 {paragrafosInstitucionais.map((texto,i)=>texto==="Por que Fora da Pauta?"?<h2 key={i} className="pt-3 text-xl font-bold text-[#F4C64D]">{texto}</h2>:<p key={i} className={i===paragrafosInstitucionais.length-1?"whitespace-pre-line border-t border-white/20 pt-5 text-center text-2xl font-bold text-[#F4C64D]":i===0||texto==="O Brasil é nosso ponto de partida. A humanidade é nosso horizonte."?"text-lg font-bold text-[#F4C64D]":undefined}>{texto}</p>)}
 <Link href="/espaco-de-escuta" className="block rounded-xl border border-white/30 px-5 py-3 text-center font-semibold text-[#F4C64D]">Compartilhe o que você pensa</Link>
 <Link href="/#menu" className="block rounded-xl bg-[#F4C64D] px-5 py-4 text-center font-bold text-[#0C192B]">Conhecer nossas iniciativas</Link>
 </article></main>;
}
