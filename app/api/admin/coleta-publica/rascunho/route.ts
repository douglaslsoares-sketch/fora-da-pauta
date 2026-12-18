import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { salvarRascunhoAtividade } from "@/lib/eleicoes/rascunho-atividade";
import { validarRascunhoAtividade } from "@/lib/eleicoes/rascunho-atividade-modelo";

export const runtime="nodejs";
export const dynamic="force-dynamic";
function json(dados:object,status=200) {return NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});}
export async function PUT(request: Request) {
  const loja=await cookies();
  if(!await verifyQuestionsAdminSessionToken(loja.get(QUESTIONS_ADMIN_COOKIE)?.value)) return json({erro:"Não autorizado."},401);
  if(request.headers.get("origin")!==new URL(request.url).origin) return json({erro:"Origem inválida."},403);
  if(process.env.VERCEL_ENV!=="production") return json({erro:"Somente no painel oficial."},403);
  if(!request.headers.get("content-type")?.startsWith("application/json")) return json({erro:"Formato inválido."},415);
  try {
    const texto=await request.text();
    if(texto.length>15000) return json({erro:"Dados excessivos."},413);
    let dados:unknown;try {dados=JSON.parse(texto);} catch {return json({erro:"Dados inválidos."},400);}
    const v=validarRascunhoAtividade(dados);
    if(!v) return json({erro:"Confira o título, os limites dos campos e a data do fato."},400);
    const limite=await consumeRateLimit({request,scope:"admin:rascunho-atividade",limit:120,windowSeconds:3600});
    if(!limite.allowed) return json({erro:"Limite temporário de salvamentos."},429);
    const estado=await salvarRascunhoAtividade(v);
    if(estado==="ocupada") return json({erro:"Há uma operação em andamento. Tente novamente."},409);
    if(estado!=="salvo") return json({erro:"Selecione a referência para apuração antes de salvar."},409);
    return json({estado});
  } catch {console.warn("Falha ao salvar rascunho editorial de atividade.");return json({erro:"Não foi possível salvar o rascunho."},503);}
}
