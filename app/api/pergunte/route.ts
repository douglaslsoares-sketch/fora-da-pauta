import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "@/lib/interesses/db";
import { consumeRateLimit } from "@/lib/rateLimit";
import { prepararPergunte } from "@/lib/pergunte-db";
import { normalizarPergunta, respostaConhecida, validarContato, origemPergunte } from "@/lib/pergunte-modelo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, {status, headers: {"Cache-Control":"no-store"}});

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin) return json({erro:"Origem não permitida."},403);
    if (Number(request.headers.get("content-length") || 0) > 14000) return json({erro:"Solicitação muito grande."},413);
    const raw = await request.text();
    if (raw.length > 14000) return json({erro:"Solicitação muito grande."},413);
    let dados;
    try { dados = JSON.parse(raw); } catch { return json({erro:"Solicitação inválida."},400); }
    const pergunta = typeof dados?.pergunta === "string" ? dados.pergunta.trim() : "";
    if (!pergunta || pergunta.length > 2000 || pergunta.includes("\u0000")) return json({erro:"Escreva uma pergunta de até 2.000 caracteres."},400);
    if (dados.website) return json({erro:"Solicitação inválida."},400);
    if (dados.acao !== "consultar" && dados.acao !== "pesquisar") return json({erro:"Solicitação inválida."},400);
    const limite = await consumeRateLimit({request,scope:dados.acao === "consultar" ? "pergunte:consulta" : "pergunte:pesquisa",limit:dados.acao === "consultar" ? 40 : 5,windowSeconds:3600});
    if (!limite.allowed) return json({erro:"Muitas solicitações. Tente novamente mais tarde."},429);
    if (dados.acao === "consultar") {
      const conhecida = respostaConhecida(pergunta);
      if (conhecida) return json({resposta:conhecida});
      const linhas = await sql`
        SELECT confirmed_text, response_text
        FROM public_questions
        WHERE is_public IS TRUE AND status = 'answered' AND response_text IS NOT NULL
          AND response_published_at IS NOT NULL
        ORDER BY response_published_at DESC LIMIT 300`;
      const chave = normalizarPergunta(pergunta);
      const encontrada = linhas.find(linha => normalizarPergunta(String(linha.confirmed_text)) === chave);
      if (encontrada) return json({resposta:{pergunta:String(encontrada.confirmed_text),resposta:String(encontrada.response_text),fonte:null,rotulo:"Resposta anteriormente publicada pelo Fora da Pauta"}});
      return json({resposta:null});
    }

    const contato = validarContato(dados.canal, dados.contato);
    if (!contato || (contato.canal && dados.consentimento !== true)) return json({erro:"Confira o contato e a autorização para receber a resposta."},400);
    await prepararPergunte();
    const token = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(token).digest("hex");
    await sql.begin(async tx => {
      const [linha] = await tx`INSERT INTO public_questions (tracking_token_hash,input_type,confirmed_text)
        VALUES (${hash},'text',${pergunta}) RETURNING id`;
      await tx`INSERT INTO public.pergunte_retornos(question_id,origem,canal,contato,consentido_em)
        VALUES (${linha.id}::uuid,${origemPergunte(dados.origem)},${contato.canal},${contato.contato},CASE WHEN ${contato.canal !== null} THEN now() ELSE NULL END)`;
      await tx`INSERT INTO public_question_events(question_id,event_type,event_data) VALUES(${linha.id}::uuid,'submitted',jsonb_build_object('source','aja'))`;
    });
    return json({ok:true,trackingPath:"/pergunta/"+token},201);
  } catch {
    // Não registrar perguntas, contatos ou parâmetros SQL em logs.
    return json({erro:"Não foi possível concluir. Tente novamente em instantes."},503);
  }
}
