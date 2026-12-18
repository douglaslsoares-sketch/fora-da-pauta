import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { analisarReferenciasPoliticas } from "@/lib/eleicoes/analise-referencias";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
function json(dados:object,status=200) {return NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});}
export async function POST(request:Request) {
  const loja=await cookies();
  if(!await verifyQuestionsAdminSessionToken(loja.get(QUESTIONS_ADMIN_COOKIE)?.value)) return json({erro:"Não autorizado."},401);
  if(request.headers.get("origin")!==new URL(request.url).origin) return json({erro:"Origem inválida."},403);
  if(process.env.VERCEL_ENV!=="production") return json({erro:"Somente no painel oficial."},403);
  if(!request.headers.get("content-type")?.startsWith("application/json")) return json({erro:"Formato inválido."},415);
  try {
    const texto=await request.text();
    if(texto.length>512) return json({erro:"Dados excessivos."},413);
    let dados:unknown;try{dados=JSON.parse(texto);}catch{return json({erro:"Dados inválidos."},400);}
    if(!dados||typeof dados!=="object"||Array.isArray(dados)) return json({erro:"Dados inválidos."},400);
    const chave=(dados as {chave?:unknown}).chave;
    if(chave!==undefined&&(typeof chave!=="string"||!/^[a-f0-9]{64}$/.test(chave))) return json({erro:"Referência inválida."},400);
    const limite=await consumeRateLimit({request,scope:"admin:analise-referencia-politica",limit:12,windowSeconds:3600});
    if(!limite.allowed) return json({erro:"Limite temporário de análises manuais."},429);
    const resultado=await analisarReferenciasPoliticas(chave as string|undefined,true);
    return json(resultado,resultado.estado==="ocupada"?409:200);
  } catch {console.warn("Análise de atividade indisponível.");return json({erro:"Não foi possível analisar as fontes agora."},503);}
}
