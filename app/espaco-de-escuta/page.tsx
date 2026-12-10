import Link from "next/link";
import {LogoForaDaPauta} from "@/components/LogoForaDaPauta";
import {RecadoPoliticoFormulario} from "@/components/RecadoPoliticoFormulario";
import {origemEscuta} from "@/lib/escuta";
export const metadata={title:"Espaço de fala | Fora da Pauta"};
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{origem?:string}>}){
 const origem=origemEscuta((await searchParams).origem);
 return <main className="min-h-[100dvh] bg-[#0E1A29] px-5 py-6 text-white"><section className="mx-auto max-w-xl">
 <header className="mx-auto mb-8 max-w-[300px]"><LogoForaDaPauta className="block w-full h-auto"/></header>
 <div className="text-center"><svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-4" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg><h1 className="text-3xl font-bold">Espaço de fala</h1><h2 className="mt-4 text-xl font-semibold">Diga o que você pensa.</h2><p className="mt-5 text-lg">O Fora da Pauta também é um espaço para você se manifestar.</p><p className="mt-4">Apresente suas opiniões, dúvidas, críticas, sugestões ou assuntos que considera importantes e que merecem ser abordados.</p><p className="mt-4">Sua manifestação será recebida de forma privada e poderá contribuir para a definição de nossas próximas publicações. Não publicaremos sua mensagem nem divulgaremos sua identidade sem sua autorização.</p></div>
 <p className="mt-6 text-sm text-slate-300">Não inclua dados pessoais ou informações que identifiquem outras pessoas. Se preferir falar, o áudio será processado por um serviço de transcrição para você revisar o texto.</p>
 <RecadoPoliticoFormulario destinatario="escuta" origem={origem}/>
 <div className="mt-7 text-center"><Link href={origem} className="inline-flex rounded-lg border border-slate-400 px-7 py-3 font-semibold">× Fechar</Link></div></section></main>;
}
