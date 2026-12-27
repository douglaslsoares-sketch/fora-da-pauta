import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { executarBuscaWebPoliticos } from "@/lib/eleicoes/busca-web-politicos";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
function json(dados:object,status=200){return NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});}
export async function GET(request:Request){
  const chave=process.env.CRON_SECRET;
  if(!chave)return json({erro:"Não autorizado."},401);
  const recebido=Buffer.from(request.headers.get("authorization")??"");
  const esperado=Buffer.from("Bearer "+chave);
  if(recebido.length!==esperado.length||!timingSafeEqual(recebido,esperado))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production")return json({erro:"Somente em produção."},403);
  try{
    const resultado=await executarBuscaWebPoliticos();
    return json(resultado);
  }catch{
    console.warn("Falha na varredura política por nome.");
    return json({erro:"Falha na varredura."},503);
  }
}
