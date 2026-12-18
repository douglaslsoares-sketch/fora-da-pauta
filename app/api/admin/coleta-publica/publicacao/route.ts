import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { alterarPublicacaoAtividade } from "@/lib/eleicoes/publicacao-atividade";
import { validarComandoPublicacao } from "@/lib/eleicoes/rascunho-atividade-modelo";

export const runtime="nodejs";
export const dynamic="force-dynamic";
function json(dados:object,status=200) {return NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});}
export async function POST(request: Request) {
  const loja=await cookies();
  if(!await verifyQuestionsAdminSessionToken(loja.get(QUESTIONS_ADMIN_COOKIE)?.value)) return json({erro:"Não autorizado."},401);
  if(request.headers.get("origin")!==new URL(request.url).origin) return json({erro:"Origem inválida."},403);
  if(process.env.VERCEL_ENV!=="production") return json({erro:"Somente no painel oficial."},403);
  if(!request.headers.get("content-type")?.startsWith("application/json")) return json({erro:"Formato inválido."},415);
  try {
    const texto=await request.text();
    if(texto.length>4096) return json({erro:"Dados excessivos."},413);
    let dados:unknown;try {dados=JSON.parse(texto);} catch {return json({erro:"Dados inválidos."},400);}
    const v=validarComandoPublicacao(dados);
    if(!v) return json({erro:"Comando inválido."},400);
    const limite=await consumeRateLimit({request,scope:"admin:publicacao-atividade",limit:60,windowSeconds:3600});
    if(!limite.allowed) return json({erro:"Limite temporário de operações."},429);
    const resultado=await alterarPublicacaoAtividade(v);
    if(resultado.estado==="ocupada"||resultado.estado==="invalida") return json({erro:resultado.erro},409);
    return json(resultado);
  } catch {console.warn("Falha na operação de publicação de atividade.");return json({erro:"Não foi possível concluir a operação de publicação."},503);}
}
