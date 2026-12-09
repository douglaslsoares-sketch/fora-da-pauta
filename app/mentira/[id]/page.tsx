import AssinaturaInstitucional from "@/components/AssinaturaInstitucional";
import Link from "next/link";
import {notFound} from "next/navigation";
import {buscarContraponto} from "@/lib/contrapontoPublicacao";
import ContrapontoTexto from "@/components/ContrapontoTexto";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const p=await buscarContraponto(id);
 return p?{title:p.titulo+" | Mentira! | ForaDaPauta.org",description:p.principal?.slice(0,160),alternates:{canonical:"https://www.foradapauta.org/mentira/"+id}}:{title:"Mentira!",robots:{index:false,follow:false}};
}
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const p=await buscarContraponto(id);if(!p)notFound();
 const url="https://www.foradapauta.org/mentira/"+p.id;
 const mensagem=p.titulo+"\n\n"+url+"?utm_source=whatsapp&utm_medium=share&utm_campaign=mentira";
 return <main className="min-h-screen bg-[#0C192B] px-4 py-6 text-white"><ContrapontoTexto p={p} audio={"/api/contraponto/audio/"+p.id}/><div className="mx-auto max-w-xl space-y-3 px-6 pb-6"><a className="block rounded-xl bg-[#15803D] p-4 text-center font-bold text-white" href={"https://wa.me/?text="+encodeURIComponent(mensagem)} target="_blank" rel="noopener noreferrer">Compartilhar no WhatsApp</a><Link href="/mentira" className="block rounded-xl border border-white/30 p-4 text-center font-semibold">Todas as publicações</Link><AssinaturaInstitucional origem={"/mentira/"+p.id}/><Link href="/" className="block p-3 text-center text-sm underline">Fechar</Link></div></main>;
}
