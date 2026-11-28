import {cookies} from "next/headers";
import {sql} from "@/lib/interesses/db";
import {prepararAudiencia,classificarOrigem} from "@/lib/editoriais/audiencia";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {consumeRateLimit} from "@/lib/rateLimit";
export const runtime="nodejs";
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export async function POST(r:Request){
 try{
  if(r.headers.get("origin")!==new URL(r.url).origin)return new Response(null,{status:403});
  if(verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))return new Response(null,{status:204});
  if(/bot|crawler|spider|preview|headless/i.test(r.headers.get("user-agent")||""))return new Response(null,{status:204});
  const d=await r.json().catch(()=>null);
  if(!uuid(d?.visita)||!uuid(d?.sessao)||typeof d?.slug!=="string"||d.slug.length>100||!["visita","leitura","audio","compartilhar"].includes(d.evento))return new Response(null,{status:400});
  const limite=await consumeRateLimit({request:r,scope:"editoriais:audiencia",limit:180,windowSeconds:60});
  if(!limite.allowed)return new Response(null,{status:429});
  await prepararAudiencia();
  await sql`INSERT INTO public.editoriais_audiencia(editorial_id,visita_id,sessao_id,origem,leitura,audio,compartilhar)
   SELECT id,${d.visita}::uuid,${d.sessao}::uuid,${classificarOrigem(d.origem)},${d.evento==="leitura"},${d.evento==="audio"},${d.evento==="compartilhar"}
   FROM public.admin_artigos WHERE status='publicado' AND (id::text=${d.slug} OR to_jsonb(admin_artigos)->>'slug'=${d.slug})
   ON CONFLICT(editorial_id,visita_id) DO UPDATE SET
    leitura=editoriais_audiencia.leitura OR EXCLUDED.leitura,
    audio=editoriais_audiencia.audio OR EXCLUDED.audio,
    compartilhar=editoriais_audiencia.compartilhar OR EXCLUDED.compartilhar`;
  return new Response(null,{status:204});
 }catch(e){console.error("Falha no registro de audiência",e instanceof Error?e.message:"erro");return new Response(null,{status:503});}
}
