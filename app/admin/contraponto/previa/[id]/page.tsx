import Comentarios from "@/components/Comentarios";
import AssinaturaInstitucional from "@/components/AssinaturaInstitucional";
import Link from "next/link";
import {notFound} from "next/navigation";
import {sql} from "@/lib/interesses/db";
import {autorizarEditorial,prepararEditorial,uuid} from "@/lib/adminEditorial";
import {prepararPublicacaoContraponto,type TextoContraponto} from "@/lib/contrapontoPublicacao";
import ContrapontoTexto from "@/components/ContrapontoTexto";
export const dynamic="force-dynamic";export const metadata={title:"Prévia privada",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{id:string}>}){
 await autorizarEditorial();const {id}=await params;if(!uuid(id))notFound();await prepararEditorial();await prepararPublicacaoContraponto();
 const [p]=await sql<(TextoContraponto&{audio_atual:boolean})[]>`SELECT p.id::text,p.titulo,p.principal,p.declaracao,p.documento,p.contraponto,p.conclusao,p.fontes,EXISTS(SELECT 1 FROM public.admin_contraponto_audio a WHERE a.contraponto_id=p.id AND a.texto_hash=md5(jsonb_build_array('mentira-v2',p.titulo,p.principal)::text)) AS audio_atual FROM public.admin_contrapontos p WHERE p.id=${id}::uuid`;
 if(!p)notFound();const partes=await sql<{parte:"declaracao"|"documento"}[]>`SELECT a.parte FROM public.admin_contraponto_audio_partes a WHERE a.contraponto_id=${p.id}::uuid AND a.texto_hash=md5(CASE WHEN a.parte='declaracao' THEN ${p.declaracao} ELSE ${p.documento} END)`.catch(e=>{if(e.code==="42P01")return [];throw e;});const audios=Object.fromEntries(partes.map(a=>[a.parte,"/api/contraponto/audio/"+p.id+"?parte="+a.parte]));return <main className="bg-[#eeeee9] px-4 py-8"><p className="mb-4 text-center font-semibold">Prévia privada — versão salva, não é uma publicação</p><div className="rounded-xl bg-[#0C192B] py-6 text-white"><ContrapontoTexto p={p} audios={audios} audio={p.audio_atual?"/api/contraponto/audio/"+id:undefined}/><div className="mx-auto max-w-xl space-y-3 px-6 pb-6"><button disabled className="block w-full rounded-xl bg-[#15803D] p-4 text-center font-bold text-white">Compartilhar no WhatsApp</button><Link href="/mentira" className="block rounded-xl border border-white/30 p-4 text-center font-semibold">Todas as publicações</Link><Comentarios id={p.id} previa/><AssinaturaInstitucional origem={"/mentira/"+p.id}/><Link href="/" className="block p-3 text-center text-sm underline">Fechar</Link></div></div></main>;
}
