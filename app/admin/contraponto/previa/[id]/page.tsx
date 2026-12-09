import {notFound} from "next/navigation";
import {sql} from "@/lib/interesses/db";
import {autorizarEditorial,prepararEditorial,uuid} from "@/lib/adminEditorial";
import {prepararPublicacaoContraponto,type TextoContraponto} from "@/lib/contrapontoPublicacao";
import ContrapontoTexto from "@/components/ContrapontoTexto";
export const dynamic="force-dynamic";export const metadata={title:"Prévia privada",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{id:string}>}){
 await autorizarEditorial();const {id}=await params;if(!uuid(id))notFound();await prepararEditorial();await prepararPublicacaoContraponto();
 const [p]=await sql<(TextoContraponto&{audio_atual:boolean})[]>`SELECT p.id::text,p.titulo,p.principal,p.declaracao,p.documento,p.contraponto,p.conclusao,p.fontes,EXISTS(SELECT 1 FROM public.admin_contraponto_audio a WHERE a.contraponto_id=p.id AND a.texto_hash=md5(jsonb_build_array('mentira-v2',p.titulo,p.principal)::text)) AS audio_atual FROM public.admin_contrapontos p WHERE p.id=${id}::uuid`;
 if(!p)notFound();const partes=await sql<{parte:"declaracao"|"documento"}[]>`SELECT a.parte FROM public.admin_contraponto_audio_partes a WHERE a.contraponto_id=${p.id}::uuid AND a.texto_hash=md5(CASE WHEN a.parte='declaracao' THEN ${p.declaracao} ELSE ${p.documento} END)`.catch(e=>{if(e.code==="42P01")return [];throw e;});const audios=Object.fromEntries(partes.map(a=>[a.parte,"/api/contraponto/audio/"+p.id+"?parte="+a.parte]));return <main className="bg-[#eeeee9] px-4 py-8"><p className="mb-4 text-center font-semibold">Prévia privada — versão salva, não é uma publicação</p><ContrapontoTexto p={p} audios={audios} audio={p.audio_atual?"/api/contraponto/audio/"+id:undefined}/></main>;
}
