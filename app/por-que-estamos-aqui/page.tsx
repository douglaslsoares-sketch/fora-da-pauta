import Link from "next/link";
import {audioInstitucionalDisponivel} from "@/lib/audioInstitucional";
import type {Metadata} from "next";
export const metadata:Metadata={title:"Por que estamos aqui? | ForaDaPauta.org",description:"Conheça a motivação do Fora da Pauta, um projeto de comunicação popular, independente e participativa."};
export const dynamic="force-dynamic";
export default async function Page(){
 const temAudio=await audioInstitucionalDisponivel();
 return <main className="min-h-[100dvh] bg-[#0C192B] px-5 py-8 text-white"><article className="mx-auto max-w-xl space-y-5 text-base leading-relaxed">
 <h1 className="border-b border-white/20 pb-4 text-center text-3xl font-bold">Por que estamos aqui?</h1>
 {temAudio&&<div className="space-y-2"><p className="text-sm font-semibold">Ouça a apresentação</p><audio controls preload="none" aria-label="Ouvir Por que estamos aqui?" src="/api/institucional/audio" className="w-full"/></div>}
 <p>Estamos aqui porque acreditamos que podemos contribuir para melhorar a sociedade em que vivemos.</p>
 <p>Porque algumas coisas nos inquietam.</p>
 <p>Porque não queremos ficar apenas na condição de espectadores diante dos acontecimentos que afetam nossas vidas.</p>
 <p>E porque acreditamos que a comunicação pode ser um importante instrumento de transformação da sociedade.</p>
 <p>Foi a partir dessa convicção que nasceu o Fora da Pauta.</p>
 <p>Todos os dias recebemos uma enorme quantidade de informações. Mas será que recebemos todas as informações de que precisamos para compreender o que acontece à nossa volta?</p>
 <p>Por que determinados assuntos ganham tanto destaque enquanto outros são ignorados? Que interesses podem existir por trás da maneira como as notícias são apresentadas?</p>
 <p>Somos um projeto de comunicação popular e independente, comprometido com três objetivos fundamentais:</p>
 <ul className="list-disc space-y-2 pl-6 font-semibold"><li>Combater a desinformação.</li><li>Promover a conscientização crítica.</li><li>Ampliar a participação da sociedade.</li></ul>
 <p>Não queremos dizer às pessoas o que devem pensar. Queremos contribuir para que tenham condições de formar suas próprias opiniões.</p>
 <p>Também acreditamos que a comunicação não deve acontecer apenas de cima para baixo. A própria sociedade precisa ter voz e participar da construção das pautas.</p>
 <p>Não temos a pretensão de mudar o mundo sozinhos. Mas acreditamos que podemos contribuir para essa transformação.</p>
 <p className="font-bold">É por isso que estamos aqui.</p>
 <p className="border-t border-white/20 pt-5 text-center font-semibold">Conhecer é importante.<br/>Entender é fundamental.</p>
 <Link href="/" className="block rounded-xl bg-[#F4C64D] px-5 py-4 text-center font-bold text-[#0C192B]">Conhecer nossas iniciativas</Link>
 </article></main>;
}
