import Link from "next/link";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {listarPublicados,buscarPublicado} from "@/app/editoriais/acervo";
import Divulgacao from "./Divulgacao";
export const dynamic="force-dynamic";
export const metadata={title:"Divulgação | Administração",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{slug?:string}>}){
 if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))redirect("/admin");
 const lista=await listarPublicados();
 const {slug}=await searchParams;
 const escolhido=lista.find(a=>a.slug===slug)||lista[0];
 const artigo=escolhido?await buscarPublicado(escolhido.slug):null;
 return <main className="min-h-screen bg-[#eeeee9] px-8 py-10 text-[#151515]"><section className="mx-auto max-w-4xl"><Link href="/admin/editoriais" className="text-sm font-semibold underline">← Editoriais</Link><h1 className="mt-5 text-3xl font-bold">Divulgação</h1><div className="mt-6 flex flex-wrap gap-2">{lista.map(a=><Link key={a.slug} href={"/admin/editoriais/divulgacao?slug="+encodeURIComponent(a.slug)} className={"rounded-lg border px-4 py-3 "+(a.slug===escolhido?.slug?"bg-[#0E1A29] text-white":"bg-white")}>{a.titulo}</Link>)}</div>{artigo?<Divulgacao key={artigo.slug} artigo={artigo}/>:<p className="mt-6">Nenhum editorial publicado com capa.</p>}<Link href="/admin/editoriais" className="mt-6 inline-block rounded-lg border px-5 py-3 font-semibold">× Fechar</Link></section></main>;
}
