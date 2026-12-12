import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {sql} from "@/lib/interesses/db";
import {hashInstitucional} from "@/lib/audioInstitucional";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function POST(req:Request){
 const origin=req.headers.get("origin");
 const host=req.headers.get("host");
 if(!origin || (origin!==new URL(req.url).origin && origin!=="https://"+host))return new Response("Origem inválida",{status:403});
 if(!await verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))return new Response("Não autorizado",{status:401});
 const voltar=(aviso:string)=>NextResponse.redirect(new URL("/admin/institucional?aviso="+aviso,req.url),303);
 try{
 const f=await req.formData(),audio=f.get("audio");
 if(f.get("hash")!==hashInstitucional)return voltar("versao");
 if(!(audio instanceof File)||audio.size<100||audio.size>4000000||!audio.name.toLowerCase().endsWith(".mp3"))return voltar("arquivo");
 const bytes=Buffer.from(await audio.arrayBuffer());
 if(bytes.subarray(0,3).toString()!=="ID3" && !(bytes[0]===255&&(bytes[1]&224)===224))return voltar("arquivo");
 await sql.begin(async tx=>{
 await tx`SELECT pg_advisory_xact_lock(8036121109::bigint)`;
 await tx`CREATE TABLE IF NOT EXISTS public.fdp_audio_institucional(texto_hash text PRIMARY KEY,audio bytea NOT NULL,gerado_em timestamptz NOT NULL DEFAULT now())`;
 await tx`INSERT INTO public.fdp_audio_institucional(texto_hash,audio) VALUES(${hashInstitucional},decode(${bytes.toString("hex")},'hex')) ON CONFLICT(texto_hash) DO UPDATE SET audio=EXCLUDED.audio,gerado_em=now()`;
 });
 return voltar("importado");
 }catch(e){console.error("Importação institucional",e instanceof Error?e.name:"erro");return voltar("erro");}
}
