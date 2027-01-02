import {timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {canaisOficiais,type ObservacaoCanal} from "@/lib/canais-oficiais";
import {verificarCanal} from "@/lib/canais-oficiais-verificacao";
import {registrarVerificacoes} from "@/lib/canais-oficiais-db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
const json=(dados:object,status=200)=>NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(request:Request){
  const chave=process.env.CRON_SECRET;
  if(!chave)return json({erro:"Não autorizado."},401);
  const recebido=Buffer.from(request.headers.get("authorization")??""),esperado=Buffer.from("Bearer "+chave);
  if(recebido.length!==esperado.length||!timingSafeEqual(recebido,esperado))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production")return json({erro:"Disponível somente em produção."},403);
  try{
    const verificacoes=(await Promise.all(canaisOficiais.filter(c=>c.urlVerificacao).map(c=>verificarCanal(c.id)))).filter((o):o is ObservacaoCanal=>o!==null);
    await registrarVerificacoes(verificacoes);
    return json({monitoramento:"verificacoes_registradas",verificacoes});
  }catch{return json({erro:"Não foi possível registrar a verificação técnica."},503);}
}
