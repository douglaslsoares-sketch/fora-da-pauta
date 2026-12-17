import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { executarColetaPublica, consultarFilaPublica, mensagemFalhaColeta } from "@/lib/eleicoes/coleta-publica";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
function json(dados: object, status = 200) {
  return NextResponse.json(dados, { status, headers: {"Cache-Control": "private, no-store"} });
}
async function autorizado() {
  const loja = await cookies();
  return verifyQuestionsAdminSessionToken(loja.get(QUESTIONS_ADMIN_COOKIE)?.value);
}
export async function GET(request: Request) {
  if (!await autorizado()) return json({erro:"Não autorizado."},401);
  const pagina = Number(new URL(request.url).searchParams.get("pagina") ?? "0");
  if (!Number.isInteger(pagina) || pagina < 0 || pagina > 10000) return json({erro:"Página inválida."},400);
  try { return json(await consultarFilaPublica(pagina)); }
  catch { return json({erro:"Não foi possível consultar a fila."},503); }
}
export async function POST(request: Request) {
  if (!await autorizado()) return json({erro:"Não autorizado."},401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({erro:"Origem inválida."},403);
  if (process.env.VERCEL_ENV !== "production") return json({erro:"Coleta disponível somente em produção."},403);
  try {
    const limite = await consumeRateLimit({request, scope:"admin:coleta-publica", limit:4, windowSeconds:3600});
    if (!limite.allowed) return json({erro:"Limite de consultas manuais atingido. A coleta diária continua."},429);
    return json(await executarColetaPublica());
  } catch (erro) {
    console.error("Coleta política: falha na solicitação administrativa");
    return json({erro:mensagemFalhaColeta(erro)},503);
  }
}
