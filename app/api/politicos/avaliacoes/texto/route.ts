import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "@/lib/interesses/db";
import { consumeRateLimit } from "@/lib/rateLimit";
import { garantirTabelaFeedbackTextoPoliticos } from "@/lib/politicos/feedbackTexto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };
const opcoes = new Set(["sim", "em_parte", "nao"]);

function falha(erro: string, status: number) {
  return NextResponse.json({ erro }, { status, headers });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return falha("Origem inválida.", 403);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json"))
    return falha("Formato inválido.", 415);
  if (Number(request.headers.get("content-length") ?? "0") > 12_000)
    return falha("Mensagem muito longa.", 413);

  let dados: unknown;
  try {
    const corpo = await request.text();
    if (corpo.length > 12_000) return falha("Mensagem muito longa.", 413);
    dados = JSON.parse(corpo);
  } catch {
    return falha("Não foi possível ler a mensagem.", 400);
  }
  if (!dados || typeof dados !== "object" || Array.isArray(dados))
    return falha("Dados inválidos.", 400);
  const { compreensao, comentario } = dados as Record<string, unknown>;
  if (compreensao !== null && (typeof compreensao !== "string" || !opcoes.has(compreensao)))
    return falha("Selecione uma das opções de compreensão.", 400);
  if (typeof comentario !== "string" || comentario.length > 1200 || comentario.includes("\u0000"))
    return falha("Escreva uma mensagem de até 1.200 caracteres.", 400);
  const texto = comentario.trim();
  if (compreensao === null && !texto) return falha("Marque uma opção ou escreva sua opinião.", 400);

  try {
    const limite = await consumeRateLimit({ request, scope: "politicos:feedback-texto", limit: 6, windowSeconds: 3600 });
    if (!limite.allowed) {
      const resposta = falha("Muitos envios. Tente novamente mais tarde.", 429);
      resposta.headers.set("Retry-After", String(limite.retryAfterSeconds));
      return resposta;
    }
    await garantirTabelaFeedbackTextoPoliticos();
    await sql`
      INSERT INTO public.politicos_feedback_texto (id, compreensao, comentario)
      VALUES (${randomUUID()}::uuid, ${compreensao as string | null}, ${texto})
    `;
    return NextResponse.json({ recebido: true }, { status: 201, headers });
  } catch (error) {
    console.error("Falha ao receber feedback escrito do Políticos:", error);
    return falha("Não foi possível enviar agora. Tente novamente.", 503);
  }
}
