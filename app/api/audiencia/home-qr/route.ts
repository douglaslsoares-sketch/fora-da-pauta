import {cookies} from "next/headers";
import {sql} from "@/lib/interesses/db";
import {prepararAudiencia,classificarOrigem} from "@/lib/editoriais/audiencia";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {consumeRateLimit} from "@/lib/rateLimit";
export const runtime="nodejs";
export async function POST(r:Request){
 try{
 if(r.headers.get("origin")!==new URL(r.url).origin)return new Response(null,{status:403});
 if(verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value)||/bot|crawler|spider|preview|headless/i.test(r.headers.get("user-agent")||""))return new Response(null,{status:204});
 const d=await r.json().catch(()=>null);
 if(typeof d?.sessao!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(d.sessao))return new Response(null,{status:400});
 const limite=await consumeRateLimit({request:r,scope:"site:origem",limit:60,windowSeconds:60});
 if(!limite.allowed)return new Response(null,{status:429});
 await prepararAudiencia();
 const origem=d.origem===undefined?"QR Code":classificarOrigem(d.origem);
 await sql`INSERT INTO public.home_qr_audiencia(sessao_id,origem) VALUES (${d.sessao}::uuid,${origem}) ON CONFLICT DO NOTHING`;
 return new Response(null,{status:204});
 }catch{return new Response(null,{status:503});}
}
