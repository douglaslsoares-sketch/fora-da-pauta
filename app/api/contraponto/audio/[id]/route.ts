import {cookies} from "next/headers";
import {sql} from "@/lib/interesses/db";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return new Response("Não encontrado",{status:404});
 const admin=verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value);
 try{
 const parte=new URL(_req.url).searchParams.get("parte");
 if(parte){
 if(parte!=="declaracao"&&parte!=="documento")return new Response("Não encontrado",{status:404});
 let r=await sql<{audio:Buffer}[]>`SELECT a.audio FROM public.admin_contraponto_audio_partes a JOIN public.contrapontos_publicados p ON p.id=a.contraponto_id WHERE p.id=${id}::uuid AND a.parte=${parte} AND a.texto_hash=md5(CASE WHEN a.parte='declaracao' THEN p.declaracao ELSE p.documento END)`;
 if(!r.length&&admin)r=await sql<{audio:Buffer}[]>`SELECT a.audio FROM public.admin_contraponto_audio_partes a JOIN public.admin_contrapontos p ON p.id=a.contraponto_id WHERE p.id=${id}::uuid AND a.parte=${parte} AND a.texto_hash=md5(CASE WHEN a.parte='declaracao' THEN p.declaracao ELSE p.documento END)`;
 if(!r.length)return new Response("Não encontrado",{status:404});
 return new Response(new Uint8Array(r[0].audio),{headers:{"Content-Type":"audio/mpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }
 let r=await sql<{audio:Buffer}[]>`SELECT audio FROM public.contrapontos_publicados WHERE id=${id}::uuid`;
 if(!r.length&&admin)r=await sql<{audio:Buffer}[]>`SELECT a.audio FROM public.admin_contraponto_audio a JOIN public.admin_contrapontos p ON p.id=a.contraponto_id WHERE p.id=${id}::uuid AND a.texto_hash=md5(jsonb_build_array('mentira-v2',p.titulo,p.principal)::text)`;
 if(!r.length)return new Response("Não encontrado",{status:404});
 return new Response(new Uint8Array(r[0].audio),{headers:{"Content-Type":r[0].audio.subarray(0,4).toString("ascii")==="RIFF"?"audio/wav":"audio/mpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch{return new Response("Áudio indisponível",{status:503});}
}
