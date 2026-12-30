import { fonteVotacaoCamara, normalizarContextoVotacaoCamara } from "@/lib/eleicoes/contexto-votacao-camara";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const url = fonteVotacaoCamara(id);
  if (!url) return Response.json({ erro: "Identificador inválido." }, { status: 400 });
  try {
    const resposta = await fetch(url, {
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 86400 },
    });
    if (!resposta.ok) return Response.json({ erro: "Contexto oficial indisponível neste momento." }, { status: 503 });
    const contexto = normalizarContextoVotacaoCamara(id, await resposta.json());
    if (!contexto) return Response.json({ erro: "Não foi possível confirmar a identificação da votação na fonte." }, { status: 502 });
    return Response.json(contexto, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ erro: "Contexto oficial indisponível neste momento." }, { status: 503 });
  }
}
