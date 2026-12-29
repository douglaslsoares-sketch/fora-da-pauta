import { NextResponse } from "next/server";
import { consumeRateLimit } from "@/lib/rateLimit";
import { chavePush } from "@/lib/editoriais/push";
import { avisoTeste, validarInscricao } from "@/lib/avisos/modelo";
import { ativarInscricao, consultarInscricao, desativarInscricao, enviarAviso, prepararAvisos } from "@/lib/avisos/publicacoes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (d:object,status=200) => NextResponse.json(d,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET() {
  if(process.env.VERCEL_ENV!=="production") return reply({erro:"Canal disponível apenas no site oficial."},503);
  try {
    await prepararAvisos();
    return reply({publica:(await chavePush()).publica});
  } catch { return reply({erro:"Canal de avisos temporariamente indisponível."},503); }
}

export async function POST(r:Request) {
  if(process.env.VERCEL_ENV!=="production") return reply({erro:"Canal disponível apenas no site oficial."},403);
  if(r.headers.get("origin")!==new URL(r.url).origin) return reply({erro:"Origem inválida."},403);
  if(!r.headers.get("content-type")?.includes("application/json")) return reply({erro:"Formato inválido."},415);
  try {
    const texto=await r.text();
    if(texto.length>6000) return reply({erro:"Dados excessivos."},413);
    const d=JSON.parse(texto);
    if(!["consultar","ativar","desativar","teste"].includes(d?.acao)) return reply({erro:"Ação inválida."},400);
    const inscricao=validarInscricao(d?.inscricao);
    if(!inscricao) return reply({erro:"Inscrição de navegador inválida."},400);
    const limite=await consumeRateLimit({request:r,scope:d.acao==="teste"?"avisos:teste":"avisos:inscricao",limit:d.acao==="teste"?2:40,windowSeconds:600});
    if(!limite.allowed) return reply({erro:"Aguarde alguns minutos e tente novamente."},429);
    await prepararAvisos();
    if(d.acao==="consultar") return reply({ativo:await consultarInscricao(inscricao)});
    if(d.acao==="ativar") {
      if(!await ativarInscricao(inscricao)) return reply({erro:"Inscrição incompatível."},409);
      return reply({ativo:true});
    }
    if(d.acao==="desativar") {
      await desativarInscricao(inscricao);
      return reply({ativo:false});
    }
    if(!await consultarInscricao(inscricao)) return reply({erro:"Ative os avisos neste aparelho primeiro."},403);
    const estado=await enviarAviso(inscricao,avisoTeste);
    if(estado==="expirado") await desativarInscricao(inscricao);
    return estado==="aceito"?reply({ok:true}):reply({erro:"O serviço do navegador não aceitou o aviso de teste. Tente reativar os avisos."},503);
  } catch { return reply({erro:"Não foi possível concluir a solicitação de avisos."},503); }
}
