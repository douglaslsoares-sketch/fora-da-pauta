import Link from "next/link";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import VozCurta from "@/components/VozCurta";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
export const dynamic="force-dynamic";
export const metadata={title:"Curtas | Administração",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{editorial?:string}>}){
 if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))redirect("/admin");
 const poder=(await searchParams).editorial==="o-poder-de-informar";
 return <main className="min-h-screen bg-[#eeeee9] px-8 py-10 text-[#151515]"><section className="mx-auto max-w-4xl"><Link href="/admin/editoriais" className="text-sm font-semibold underline">← Editoriais</Link><h1 className="mt-5 text-3xl font-bold">Curtas</h1><p className="mt-3 text-black/65">Produção de locução para chamadas de editoriais publicados. Confira o roteiro e gere a voz somente quando necessário. A geração utiliza o serviço de áudio já contratado e não publica conteúdo.</p><VozCurta poder={poder}/><Link href="/admin/editoriais" className="mt-6 inline-block rounded-lg border px-5 py-3 font-semibold">× Fechar</Link></section></main>;
}
