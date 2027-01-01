import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";
import Link from "next/link";
import {audioInstitucionalDisponivel,audioProvisorioInstitucional,audioApresentacaoCompleta,paragrafosInstitucionais,paragrafosInstitucionaisCompletos,tituloInstitucional,textoInstitucional} from "@/lib/audioInstitucional";
import type {Metadata} from "next";
import {LeituraVoz} from "@/components/LeituraVoz";
export const metadata:Metadata={title:"O que é o Fora da Pauta? | ForaDaPauta.org",description:"Conheça a iniciativa de comunicação independente a serviço da vida e do bem-estar coletivo."};
export const dynamic="force-dynamic";
export default async function Page(){
 const temAudio=Boolean(audioProvisorioInstitucional)||await audioInstitucionalDisponivel();
 return <main className="min-h-[100dvh] bg-[#0C192B] px-5 py-8 text-white"><article className="mx-auto max-w-xl space-y-5 text-base leading-relaxed">
 <h1 className="border-b border-white/20 pb-4 text-center text-3xl font-bold">{tituloInstitucional}</h1>
 {temAudio?<div className="space-y-2"><p className="text-sm font-semibold">Ouça a apresentação resumida</p><audio controls preload="none" aria-label="Ouvir O que é o Fora da Pauta?" src="/api/institucional/audio" className="w-full"/></div>:<LeituraVoz texto={textoInstitucional}/> }
 {paragrafosInstitucionais.map((texto,i)=><p key={i}>{texto}</p>)}
 <section id="texto-educacao-cidada" data-publicacao-texto aria-labelledby="educacao-cidada" className="space-y-4 border-t border-white/20 pt-5">
 <h2 id="educacao-cidada" className="text-2xl font-bold text-[#F4C64D]">Por que Fora da Pauta?</h2>
 <PublicacaoAudioButton rootId="texto-educacao-cidada" titulo="Por que Fora da Pauta?" rotulo="Ouvir esta seção"/>
 <p className="text-lg font-bold">Se a pauta é manipular, estamos fora dela. Nosso propósito é educar.</p>
 <p>Não estamos fora da pauta porque ignoramos o noticiário. Estamos fora da lógica que transforma a informação em mercadoria e a atenção das pessoas em finalidade comercial. A audiência é um meio para levar conhecimento à população, não nosso objetivo.</p>
 <h3 className="pt-2 text-xl font-bold text-[#F4C64D]">Educação cidadã contínua</h3>
 <p>Não basta disponibilizar informações e esperar que as pessoas venham procurá-las. Sabemos que, na correria do cotidiano, nem sempre há tempo para investigar os assuntos que afetam nossas vidas. Por isso, assumimos a iniciativa de levar o conhecimento até elas.</p>
 <ol className="list-decimal space-y-3 pl-5">
   <li><strong>Acompanhar o noticiário.</strong> Identificar temas que estão em discussão e afetam a vida da população.</li>
   <li><strong>Explicar e contextualizar.</strong> Traduzir conceitos, investigar os mecanismos por trás dos fatos e distinguir fatos, interpretações e opiniões.</li>
   <li><strong>Levar o conhecimento às pessoas.</strong> Usar nossas publicações, nossas redes e nosso canal de avisos para oferecer explicações quando o assunto estiver em pauta.</li>
   <li><strong>Reforçar o aprendizado.</strong> Retomar as explicações sempre que o tema voltar ao noticiário, com novos exemplos e situações concretas.</li>
 </ol>
 <p>Por exemplo, sempre que as emendas parlamentares estiverem em discussão, explicaremos o que são, de onde vêm os recursos, como são destinados e como acompanhar sua aplicação.</p>
 <p>O objetivo não é dizer às pessoas o que pensar, mas ajudá-las a compreender a realidade, formar suas próprias conclusões, fiscalizar e agir.</p>
 </section>
 <details className="rounded-xl border border-white/20 px-4 py-3"><summary className="cursor-pointer font-semibold text-[#F4C64D]">Conheça a apresentação completa</summary>
 <div className="mt-4 space-y-5">
 <div className="space-y-2"><p className="text-sm font-semibold">Ouvir o texto completo</p><audio controls preload="none" aria-label="Ouvir a apresentação institucional completa" src={audioApresentacaoCompleta} className="w-full"/></div>
 {paragrafosInstitucionaisCompletos.map((texto,i)=>texto==="Por que Fora da Pauta?"?<h2 key={i} className="pt-3 text-xl font-bold text-[#F4C64D]">{texto}</h2>:<p key={i} className={i===paragrafosInstitucionaisCompletos.length-1?"whitespace-pre-line border-t border-white/20 pt-5 text-center text-2xl font-bold text-[#F4C64D]":i===0||texto==="O Brasil é nosso ponto de partida. A humanidade é nosso horizonte."?"text-lg font-bold text-[#F4C64D]":undefined}>{texto}</p>)}
 </div></details>
 <Link href="/espaco-de-escuta" className="block rounded-xl border border-white/30 px-5 py-3 text-center font-semibold text-[#F4C64D]">Compartilhe o que você pensa</Link>
 <Link href="/#menu" className="block rounded-xl bg-[#F4C64D] px-5 py-4 text-center font-bold text-[#0C192B]">Conhecer nossas iniciativas</Link>
 </article></main>;
}
