import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { sql } from "@/lib/interesses/db";
import { prepararPergunte } from "@/lib/pergunte-db";

export const dynamic = "force-dynamic";
const json = (data:unknown,status:number) => NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({erro:"Origem inválida."},403);
  const token = (await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value;
  if (!verifyQuestionsAdminSessionToken(token)) return json({erro:"Acesso não autorizado."},401);
  const body = await request.json().catch(()=>null);
  const id = body?.questionId;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || body?.confirmado !== true) return json({erro:"Solicitação inválida."},400);
  try {
    await prepararPergunte();
    const linhas = await sql`UPDATE public.pergunte_retornos r
      SET enviado_em = now(), contato = NULL
      FROM public_questions q WHERE r.question_id = q.id AND q.id = ${id}::uuid
      AND q.status = 'answered' AND r.contato IS NOT NULL AND r.enviado_em IS NULL
      RETURNING r.enviado_em`;
    return linhas.length ? json({ok:true},200) : json({erro:"Não existe um retorno pendente para esta pergunta."},409);
  } catch { return json({erro:"Não foi possível registrar o retorno."},503); }
}
