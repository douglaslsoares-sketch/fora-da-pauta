import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { executarVarreduraGdelt } from "@/lib/eleicoes/coleta-gdelt-politicos";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
function json(dados:object,status=200){return NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});}
export async function GET(request:Request) {
  const chave=process.env.CRON_SECRET;
  if(!chave)return json({erro:"Não autorizado."},401);
  const recebido=Buffer.from(request.headers.get("authorization")??""),esperado=Buffer.from("Bearer "+chave);
  if(recebido.length!==esperado.length||!timingSafeEqual(recebido,esperado))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production")return json({erro:"Somente em produção."},403);
  try {
    const r=await executarVarreduraGdelt();
    return json(r,r.estado==="indisponivel"||r.estado==="formato"||r.estado==="erro"?502:200);
  }catch{
    console.warn("Varredura GDELT indisponível.");
    return json({erro:"Falha na varredura gratuita."},503);
  }
}
