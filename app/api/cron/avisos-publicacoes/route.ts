import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processarAvisos } from "@/lib/avisos/publicacoes";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(r:Request) {
  const segredo=process.env.CRON_SECRET;
  const recebido=Buffer.from(r.headers.get("authorization")??"");
  const esperado=Buffer.from("Bearer "+(segredo??""));
  if(!segredo||recebido.length!==esperado.length||!timingSafeEqual(recebido,esperado))
    return NextResponse.json({erro:"Não autorizado."},{status:401});
  if(process.env.VERCEL_ENV!=="production") return NextResponse.json({erro:"Somente em produção."},{status:403});
  try { return NextResponse.json(await processarAvisos(),{headers:{"Cache-Control":"private, no-store"}}); }
  catch { return NextResponse.json({erro:"Fila temporariamente indisponível."},{status:503}); }
}
