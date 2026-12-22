import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { eleitos2026 } from "@/data/eleicoes/eleitos";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { buscarPessoaPoliticaConfirmadaPorCandidatura } from "@/lib/eleicoes/identidade-politica";
import { cruzarRedes, type RedeSalva, selecionarPaginas, consultarCasas, comparar, manual, arquivoCamara, listaCamara, listaSenado } from "@/lib/eleicoes/parlamento-federal";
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
    const texto=await req.text();
    const pedido=texto.length<=95000?JSON.parse(texto):null;
    if(!pedido||!["consultar","importar"].includes(pedido.acao??"consultar"))return json({erro:"Pedido inválido."},400);
    const eleitos=eleitos2026.filter(e=>e.cargo==="deputado-federal"||e.cargo==="senador");
    const {atuais,avisos}=await consultarCasas();
    if(!atuais.length)return json({erro:avisos.join(" ")},503);
    const {sql}=await import("@/lib/interesses/db");
    const fontes=await sql<RedeSalva[]>`SELECT candidatura_id,url,estado,plataforma,
      COALESCE(classe,'Não definida') AS classe, origem_tse IS NOT NULL AS importada
      FROM public.politicos_fontes_oficiais`;
    const registros=fontes.filter(f=>f.plataforma==="Página institucional"||f.plataforma==="Site oficial");
    const urls=new Set([...atuais.flatMap(a=>a.redes),...fontes.map(f=>f.url)]);
    const tse=pedido.acao==="importar"?null:await declaracoesDe(urls,eleitos.map(e=>e.id)).catch(()=>null);
    if(!tse)avisos.push("Comparação com o TSE indisponível.");
    const linhas=comparar(eleitos,atuais,candidaturasPorId,registros,tse?.donos??null);
    if(pedido.acao==="importar"){
      const lote=selecionarPaginas(linhas,pedido.itens);
      if(!lote)return json({erro:"A seleção mudou ou contém páginas indisponíveis. Consulte novamente antes de cadastrar."},409);
      const novos=lote.map(n=>({...n,pessoa:buscarPessoaPoliticaConfirmadaPorCandidatura(n.id)}));
      const salvos=await sql<{candidatura_id:string}[]>`INSERT INTO public.politicos_fontes_oficiais
        (candidatura_id,pessoa_id,plataforma,url,estado,preparar)
        SELECT n.id,n.pessoa,'Página institucional',n.url,'pendente',false
        FROM jsonb_to_recordset(${JSON.stringify(novos)}::text::jsonb) AS n(id text,pessoa text,url text)
        WHERE NOT EXISTS (SELECT 1 FROM public.politicos_fontes_oficiais f WHERE f.url=n.url)
        ON CONFLICT DO NOTHING RETURNING candidatura_id`;
      return json({salvos:salvos.map(r=>r.candidatura_id)});
    }
    const cruzamento=cruzarRedes(linhas,atuais,fontes,tse);
    return json({linhas,cruzamento,avisos,consulta:new Date().toISOString(),tse:tse?.consultadoEm,
      fontes:{manual,arquivoCamara,listaCamara,listaSenado},
      camara:atuais.filter(a=>a.casa==="Câmara").length,senado:atuais.filter(a=>a.casa==="Senado").length});
  }catch(e){
    if(e instanceof SyntaxError)return json({erro:"Pedido inválido."},400);
    return json({erro:"Falha ao comparar as fontes federais com as fichas. Tente novamente."},503);}
}
