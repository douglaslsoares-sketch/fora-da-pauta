import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import Link from "next/link";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import Transcricoes from "@/components/Transcricoes";
export const dynamic="force-dynamic";
export const metadata={title:"Transcrições | Administração",robots:{index:false,follow:false}};
export default async function Page(){
if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))redirect("/admin");
return <main className="min-h-screen bg-[#eeeee9] px-5 py-10 text-[#151515] sm:px-8"><section className="mx-auto max-w-5xl"><h1 className="text-3xl font-bold">Transcrições</h1><p className="mt-3 mb-6 text-sm leading-6 text-black/65">Extraia legendas públicas de vídeos do YouTube para apoiar a produção do Fora da Pauta. Sem geração de áudio, sem publicação automática.</p><Transcricoes/><Link href="/admin" className="mt-8 inline-block rounded-lg bg-[#0E1A29] px-5 py-3 font-semibold text-white">× Fechar</Link></section></main>;
}
