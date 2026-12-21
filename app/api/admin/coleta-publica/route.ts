import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { executarColetaPublica, consultarFilaPublica, mensagemFalhaColeta, registrarTriagemPublica, validarDecisaoTriagem, SITUACOES_TRIAGEM, type SituacaoTriagem } from "@/lib/eleicoes/coleta-publica";

import { salvarApuracaoIndividual, consultarAnalisesReferencias, analisarReferenciasPoliticas } from "@/lib/eleicoes/analise-referencias";
import { consultarEstadoPublicacoes } from "@/lib/eleicoes/publicacao-atividade";
import { consultarRascunhosAtividade } from "@/lib/eleicoes/rascunho-atividade";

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
  const situacao = new URL(request.url).searchParams.get("situacao") ?? "aguardando-revisao";
  if (!SITUACOES_TRIAGEM.includes(situacao as SituacaoTriagem)) return json({erro:"Situação inválida."},400);
  try {
    const fila=await consultarFilaPublica(pagina,situacao as SituacaoTriagem);
    let analises:Awaited<ReturnType<typeof consultarAnalisesReferencias>>={};
    try {analises=await consultarAnalisesReferencias(fila.referencias.map(r=>r.chave));} catch {console.warn("Não foi possível consultar análises de atividade.");}
    let rascunhos:Awaited<ReturnType<typeof consultarRascunhosAtividade>>={};
    let rascunhosDisponiveis=true;
    if(situacao==="selecionada") {
      try {rascunhos=await consultarRascunhosAtividade(fila.referencias.map(r=>r.chave));}
      catch {rascunhosDisponiveis=false;console.warn("Não foi possível consultar rascunhos de atividade.");}
    }
    let publicacoes:Awaited<ReturnType<typeof consultarEstadoPublicacoes>>={};
    let publicacoesDisponiveis=true;
    try {publicacoes=await consultarEstadoPublicacoes(fila.referencias.map(r=>r.chave));}
    catch {publicacoesDisponiveis=false;console.warn("Não foi possível consultar publicações de atividade.");}
    return json({...fila,rascunhosDisponiveis,publicacoesDisponiveis,referencias:fila.referencias.map(r=>({...r,analise:analises[r.chave]??null,rascunho:rascunhos[r.chave]??null,publicacao:publicacoes[r.chave]??null}))});
  }
  catch { return json({erro:"Não foi possível consultar a fila."},503); }
}
export async function POST(request: Request) {
  if (!await autorizado()) return json({erro:"Não autorizado."},401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({erro:"Origem inválida."},403);
  if (process.env.VERCEL_ENV !== "production") return json({erro:"Coleta disponível somente em produção."},403);
  try {
    const limite = await consumeRateLimit({request, scope:"admin:coleta-publica", limit:4, windowSeconds:3600});
    if (!limite.allowed) return json({erro:"Limite de consultas manuais atingido. A coleta diária continua."},429);
    const resultado=await executarColetaPublica();
    if(resultado.estado==="concluida") {
      try {await analisarReferenciasPoliticas(undefined,false,12);} catch {console.warn("Análise complementar indisponível; coleta preservada.");}
    }
    return json(resultado);
  } catch (erro) {
    console.error("Coleta política: falha na solicitação administrativa");
    return json({erro:mensagemFalhaColeta(erro)},503);
  }
}

export async function PATCH(request: Request) {
  if (!await autorizado()) return json({erro:"Não autorizado."},401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({erro:"Origem inválida."},403);
  if (process.env.VERCEL_ENV !== "production") return json({erro:"Triagem disponível somente em produção."},403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({erro:"Formato inválido."},415);
  try {
    const texto = await request.text();
    if (texto.length > 4096) return json({erro:"Dados excessivos."},413);
    let valor:unknown;
    try { valor=JSON.parse(texto); } catch {return json({erro:"Dados inválidos."},400);}
    if(valor && typeof valor==="object" && "apuracao" in valor){
      const limite=await consumeRateLimit({request,scope:"admin:triagem-politicos",limit:120,windowSeconds:3600});
      if(!limite.allowed)return json({erro:"Limite temporário de revisões."},429);
      const estado=await salvarApuracaoIndividual(valor.apuracao);
      if(estado==="invalida")return json({erro:"Confira os dados da atividade."},400);
      if(estado==="desatualizada")return json({erro:"A referência mudou. Atualize a página antes de salvar."},409);
      return json({estado});
    }
    const decisao=validarDecisaoTriagem(valor);
    if (!decisao) return json({erro:"Decisão inválida. Confira os campos."},400);
    const limite=await consumeRateLimit({request,scope:"admin:triagem-politicos",limit:120,windowSeconds:3600});
    if (!limite.allowed) return json({erro:"Limite temporário de revisões."},429);
    const estado=await registrarTriagemPublica(decisao);
    if (estado==="ocupada") return json({erro:"Há uma coleta em andamento. Tente novamente depois."},409);
    if (estado==="publicada") return json({erro:"Retire o registro da cronologia antes de reabrir ou descartar a referência."},409);
    if (estado==="nao-encontrada") return json({erro:"Referência não encontrada."},404);
    return json({estado:"salva"});
  } catch {
    console.error("Falha ao salvar triagem política.");
    return json({erro:"Não foi possível salvar a triagem."},503);
  }
}
