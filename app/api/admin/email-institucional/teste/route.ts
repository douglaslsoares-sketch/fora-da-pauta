import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { enviarTesteInstitucional } from "@/lib/teste-email-institucional";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 25;
const semCache = {"Cache-Control":"private, no-store"};
const json = (dados: object,status=200) => NextResponse.json(dados,{status,headers:semCache});

export async function POST(request:Request) {
  const store = await cookies();
  if (!verifyQuestionsAdminSessionToken(store.get(QUESTIONS_ADMIN_COOKIE)?.value)) {
    return json({erro:"Não autorizado."},401);
  }
  if (process.env.VERCEL_ENV !== "production") {
    return json({erro:"O envio real só está disponível no site oficial."},403);
  }
  const origem = request.headers.get("origin");
  if (!origem || !["https://foradapauta.org","https://www.foradapauta.org"].includes(origem) ||
      request.headers.get("sec-fetch-site") === "cross-site") {
    return json({erro:"Origem não autorizada."},403);
  }
  const chave = process.env.RESEND_API_KEY?.trim();
  const remetente = process.env.FDP_RECADOS_EMAIL_REMETENTE?.trim().toLowerCase();
  if (!chave || remetente !== "recados@foradapauta.org") {
    return json({erro:"Configuração de envio institucional incompleta. Nada foi enviado."},503);
  }
  try {
    const limite = await consumeRateLimit({request,scope:"admin:email-institucional:teste",limit:3,windowSeconds:86400});
    if (!limite.allowed) return json({erro:"Limite diário de tentativas atingido."},429);
  } catch {
    return json({erro:"Não foi possível verificar o limite de segurança. Nada foi enviado."},503);
  }
  const resultado = await enviarTesteInstitucional(chave);
  if (resultado.situacao === "aceito") return json(resultado);
  return json(resultado,502);
}
