import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { eleitos2026 } from "@/data/eleicoes/eleitos";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { consultarCasas, comparar, manual, arquivoCamara, listaCamara, listaSenado } from "@/lib/eleicoes/parlamento-federal";
import { declaracoesDe } from "@/lib/eleicoes/redes-tse";

export const maxDuration=60;
export const runtime="nodejs";
const json=(dados:object,status=200)=>Response.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});

export async function POST(req:Request){
  const token=(await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value;
  if(!await verifyQuestionsAdminSessionToken(token))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production")return json({erro:"Disponível apenas em produção."},403);
  if(req.headers.get("origin")!==new URL(req.url).origin)return json({erro:"Origem inválida."},403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return json({erro:"Formato inválido."},415);
  try{
    const limite=await consumeRateLimit({request:req,scope:"admin:parlamento-federal",limit:15,windowSeconds:3600});
    if(!limite.allowed)return json({erro:"Limite de consultas atingido. Tente mais tarde."},429);
    const eleitos=eleitos2026.filter(e=>e.cargo==="deputado-federal"||e.cargo==="senador");
    const {atuais,avisos}=await consultarCasas();
    if(!atuais.length)return json({erro:avisos.join(" ")},503);
    const {sql}=await import("@/lib/interesses/db");
    const [registros,tse]=await Promise.all([
      sql<{candidatura_id:string;url:string;estado:string}[]>`SELECT candidatura_id,url,estado
        FROM public.politicos_fontes_oficiais WHERE plataforma='Página institucional'`,
      declaracoesDe(new Set(atuais.flatMap(a=>a.redes))).catch(()=>null)
    ]);
    if(!tse)avisos.push("Comparação com o TSE indisponível.");
    const linhas=comparar(eleitos,atuais,candidaturasPorId,registros,tse?.donos??null);
    return json({linhas,avisos,consulta:new Date().toISOString(),tse:tse?.consultadoEm,
      fontes:{manual,arquivoCamara,listaCamara,listaSenado},
      camara:atuais.filter(a=>a.casa==="Câmara").length,senado:atuais.filter(a=>a.casa==="Senado").length});
  }catch{return json({erro:"Falha ao comparar as fontes federais com as fichas. Tente novamente."},503);}
}
