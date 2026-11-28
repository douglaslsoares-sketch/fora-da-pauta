import Link from "next/link";
import {LogoForaDaPauta} from "@/components/LogoForaDaPauta";
import {RecadoPoliticoFormulario} from "@/components/RecadoPoliticoFormulario";
import {origemEscuta} from "@/lib/escuta";
export const metadata={title:"Espaço de escuta | Fora da Pauta"};
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{origem?:string}>}){
 const origem=origemEscuta((await searchParams).origem);
 return <main className="min-h-[100dvh] bg-[#0E1A29] px-5 py-6 text-white"><section className="mx-auto max-w-xl">
 <header className="mx-auto mb-8 max-w-[300px]"><LogoForaDaPauta className="block w-full h-auto"/></header>
 <div className="text-center"><svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#F4C64D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-4" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 4-3 4-4 7s-1 5-4 5a3 3 0 0 1-3-3M9 8a3 3 0 0 1 6 0c0 2-2 3-3 4M9 12v2"/></svg><h1 className="text-3xl font-bold">Espaço de escuta</h1><h2 className="mt-4 text-xl font-semibold">Queremos ouvir você.</h2><p className="mt-5">O que preocupa você?</p><p className="mt-3">O que você gostaria de compreender melhor?</p><p className="mt-5 leading-relaxed text-slate-300">Suas dúvidas, inquietações e observações nos ajudam a identificar assuntos que merecem nossa atenção.</p></div>
 <p className="mt-6 text-sm text-slate-300">Não inclua dados pessoais ou informações que identifiquem outras pessoas. Se preferir falar, o áudio será processado por um serviço de transcrição para você revisar o texto.</p>
 <RecadoPoliticoFormulario destinatario="escuta" origem={origem}/>
 <div className="mt-7 text-center"><Link href={origem} className="inline-flex rounded-lg border border-slate-400 px-7 py-3 font-semibold">× Fechar</Link></div></section></main>;
}
