import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { executarColetaPublica } from "@/lib/eleicoes/coleta-publica";

import { analisarReferenciasPoliticas } from "@/lib/eleicoes/analise-referencias";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
function json(dados: object, status = 200) {
  return NextResponse.json(dados, {status, headers:{"Cache-Control":"private, no-store"}});
}
export async function GET(request: Request) {
  const chave = process.env.CRON_SECRET;
  if (!chave) return json({erro:"Não autorizado."},401);
  const recebido = Buffer.from(request.headers.get("authorization") ?? "");
  const esperado = Buffer.from("Bearer " + chave);
  if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) return json({erro:"Não autorizado."},401);
  if (process.env.VERCEL_ENV !== "production") return json({erro:"Disponível somente em produção."},403);
  try {
    const resultado = await executarColetaPublica();
    if(resultado.estado==="concluida") {
      try {await analisarReferenciasPoliticas(undefined,false,12);} catch {console.warn("Análise complementar indisponível; coleta preservada.");}
    }
    return json(resultado, resultado.estado === "concluida" && resultado.fontes.every(f => f.estado !== "consultada" && f.retomadasLidas === 0 && f.acervo?.estado !== "consultado") ? 502 : 200);
  } catch {
    console.error("Falha na coleta de referências políticas.");
    return json({erro:"Falha ao executar a coleta."},503);
  }
}


