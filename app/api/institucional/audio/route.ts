import {sql} from "@/lib/interesses/db";
import {audioInstitucionalDisponivel,audioProvisorioInstitucional,hashInstitucional} from "@/lib/audioInstitucional";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function HEAD(){
 return new Response(null,{status:audioProvisorioInstitucional||await audioInstitucionalDisponivel()?200:404,headers:{"Cache-Control":"no-store"}});
}
export async function GET(){
 try{
  const [r]=await sql<{audio:Buffer}[]>`SELECT audio FROM public.fdp_audio_institucional WHERE texto_hash=${hashInstitucional}`;
  if(r)return new Response(new Uint8Array(r.audio),{headers:{"Content-Type":"audio/mpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }catch{/* mantém a gravação provisória disponível mesmo se o banco não responder */}
 if(audioProvisorioInstitucional)return new Response(null,{status:307,headers:{"Location":audioProvisorioInstitucional,"Cache-Control":"no-store"}});
 return new Response("Áudio indisponível",{status:404});
}
