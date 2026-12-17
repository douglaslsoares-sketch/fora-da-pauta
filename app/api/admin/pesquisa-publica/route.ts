import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { consultarFontePiloto, FONTE_PILOTO } from "@/lib/eleicoes/rss-piloto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
function json(dados: object, status = 200) {
  return NextResponse.json(dados, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const store = await cookies();
  if (!verifyQuestionsAdminSessionToken(store.get(QUESTIONS_ADMIN_COOKIE)?.value))
    return json({ erro: "Não autorizado." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ erro: "Origem inválida." }, 403);
  const limite = await consumeRateLimit({ request, scope: "admin:pesquisa-publica", limit: 8, windowSeconds: 3600 });
  if (!limite.allowed) return json({ erro: "Limite de consultas atingido." }, 429);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^\d{8,20}$/.test(id)) return json({ erro: "Selecione uma candidatura válida." }, 400);
  const pessoa = candidaturasPorId.get(id);
  if (!pessoa) return json({ erro: "Pessoa não encontrada na base." }, 404);
  try {
    const pendencias = await consultarFontePiloto([{ id: pessoa.id, nomeCompleto: pessoa.nomeCompleto, nomePublico: pessoa.nomeUrna }]);
    return json({ fonte: FONTE_PILOTO, consultadaEm: new Date().toISOString(), pendencias });
  } catch {
    return json({ erro: "Não foi possível consultar ou interpretar a fonte piloto. Isso não indica ausência de acontecimentos." }, 502);
  }
}
