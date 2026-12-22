import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { eleitos2026 } from "@/data/eleicoes/eleitos";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { buscarPessoaPoliticaConfirmadaPorCandidatura } from "@/lib/eleicoes/identidade-politica";
import { conferirReferencia } from "@/lib/eleicoes/links-confirmados";
import { referencias, selecionarRedes, cruzarRedes, type RedeSalva, selecionarPaginas, consultarCasas, comparar, manual, arquivoCamara, listaCamara, listaSenado } from "@/lib/eleicoes/parlamento-federal";
import { declaracoesDe } from "@/lib/eleicoes/redes-tse";

export const maxDuration=60;
export const runtime="nodejs";
const json=(dados:object,status=200)=>Response.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});

let ultima:{em:number;dados:Awaited<ReturnType<typeof consultarCasas>>}|undefined;
async function casas(lote:boolean){
  if(lote&&ultima&&Date.now()-ultima.em<300000)return ultima.dados;
  const dados=await consultarCasas();
  if(dados.atuais.length)ultima={em:Date.now(),dados};
  return dados;
}

export async function POST(req:Request){
  const token=(await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value;
  if(!await verifyQuestionsAdminSessionToken(token))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production")return json({erro:"Disponível apenas em produção."},403);
  if(req.headers.get("origin")!==new URL(req.url).origin)return json({erro:"Origem inválida."},403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return json({erro:"Formato inválido."},415);
  try{
    const texto=await req.text();
    const pedido=texto.length<=1500000?JSON.parse(texto):null;
    if(!pedido||!["terceira","consultar","importar","cadastrarRedes","confirmarRedes"].includes(pedido.acao??"consultar"))return json({erro:"Pedido inválido."},400);
    const loteSites=pedido.acao==="terceira";
    const chaves:unknown[]=pedido.chaves;
    if(loteSites&&(!Array.isArray(chaves)||!chaves.length||chaves.length>6||new Set(chaves).size!==chaves.length))
      return json({erro:"Lote inválido."},400);
    const limite=await consumeRateLimit({request:req,scope:loteSites?"admin:terceira-federal":"admin:parlamento-federal",limit:loteSites?240:15,windowSeconds:3600});
    if(!limite.allowed)return json({erro:"Limite de consultas atingido. Tente mais tarde."},429);
    const eleitos=eleitos2026.filter(e=>e.cargo==="deputado-federal"||e.cargo==="senador");
    const {atuais,avisos:alertas}=await casas(loteSites);
    const avisos=[...alertas];
    if(!atuais.length)return json({erro:avisos.join(" ")},503);
    const {sql}=await import("@/lib/interesses/db");
    const fontes=await sql<RedeSalva[]>`SELECT id::text,preparar,versao,candidatura_id,url,estado,plataforma,
      (versao=1 AND classe='Não definida' AND nota IS NULL AND evidencia IS NULL
        AND confirmada_em IS NULL AND NOT preparar) AS intacta,
      COALESCE(classe,'Não definida') AS classe, origem_tse IS NOT NULL AS importada
      FROM public.politicos_fontes_oficiais`;
    const registros=fontes.filter(f=>f.plataforma==="Página institucional"||f.plataforma==="Site oficial");
    if(loteSites){
      const linhas=comparar(eleitos,atuais,candidaturasPorId,registros,null);
      const alvos=referencias(linhas,fontes,atuais).filter(r=>!r.manual&&chaves.includes(JSON.stringify([r.id,r.url])));
      if(alvos.length!==chaves.length)return json({erro:"A lista de sites mudou. Consulte Câmara e Senado novamente."},409);
      const leituras=await Promise.all(alvos.map(async r=>({...r,...await conferirReferencia(r),consultadoEm:new Date().toISOString()})));
      return json({leituras});
    }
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
    if(pedido.acao==="cadastrarRedes"||pedido.acao==="confirmarRedes"){
      if(!tse)return json({erro:"O TSE está indisponível. Consulte novamente antes de salvar."},503);
      const confirmar=pedido.acao==="confirmarRedes";
      if(confirmar&&pedido.conferido!==true)return json({erro:"Confira as evidências antes de confirmar os vínculos."},400);
      const lote=selecionarRedes(cruzamento,linhas,pedido.acao,pedido.itens);
      if(!lote)return json({erro:"Seleção inválida ou desatualizada. Consulte novamente e revise os perfis."},409);
      const itens=JSON.stringify(lote.map(i=>({...i,pessoa:buscarPessoaPoliticaConfirmadaPorCandidatura(i.id),
        nota:"Revisão editorial em lote. Endereço coincidente na declaração ao TSE de 2026 e na fonte federal. Candidatura "+i.id+
          ". Consulta ao TSE em "+tse.consultadoEm+". Página do parlamentar — "+i.pagina})));
      const salvos=confirmar?await sql`UPDATE public.politicos_fontes_oficiais AS f
        SET estado='confirmada',evidencia=n.evidencia,nota=n.nota,confirmada_em=now(),preparar=false,
          versao=f.versao+1,atualizada_em=now()
        FROM jsonb_to_recordset(${itens}::text::jsonb) AS n(id text,url text,plataforma text,pagina text,
          pagina_id bigint,pagina_versao integer,fonte_id bigint,versao integer,evidencia text,nota text)
        JOIN public.politicos_fontes_oficiais g ON g.id=n.pagina_id AND g.versao=n.pagina_versao
          AND g.candidatura_id=n.id AND g.url=n.pagina AND g.estado<>'arquivada'
        WHERE f.id=n.fonte_id AND f.versao=n.versao AND f.versao=1 AND f.candidatura_id=n.id
          AND f.url=n.url AND f.plataforma=n.plataforma AND f.estado='pendente' AND NOT f.preparar
          AND f.classe='Não definida' AND f.nota IS NULL AND f.evidencia IS NULL AND f.confirmada_em IS NULL
          AND NOT EXISTS (SELECT 1 FROM public.politicos_fontes_oficiais x WHERE x.url=n.url AND x.id<>f.id)
        RETURNING f.id`:await sql`INSERT INTO public.politicos_fontes_oficiais
        (candidatura_id,pessoa_id,plataforma,url,estado,preparar)
        SELECT n.id,n.pessoa,n.plataforma,n.url,'pendente',false
        FROM jsonb_to_recordset(${itens}::text::jsonb) AS n(id text,pessoa text,plataforma text,url text,pagina text,
          pagina_id bigint,pagina_versao integer)
        JOIN public.politicos_fontes_oficiais g ON g.id=n.pagina_id AND g.versao=n.pagina_versao
          AND g.candidatura_id=n.id AND g.url=n.pagina AND g.estado<>'arquivada'
        WHERE NOT EXISTS (SELECT 1 FROM public.politicos_fontes_oficiais x WHERE x.url=n.url)
        ON CONFLICT DO NOTHING RETURNING id`;
      return json({salvos:salvos.length,total:lote.length});
    }
    const todas=referencias(linhas,fontes,atuais);
    return json({alvos:todas.filter(r=>!r.manual),manuais:todas.filter(r=>r.manual),linhas,cruzamento,avisos,consulta:new Date().toISOString(),tse:tse?.consultadoEm,
      fontes:{manual,arquivoCamara,listaCamara,listaSenado},
      camara:atuais.filter(a=>a.casa==="Câmara").length,senado:atuais.filter(a=>a.casa==="Senado").length});
  }catch(e){
    if(e instanceof SyntaxError)return json({erro:"Pedido inválido."},400);
    return json({erro:"Falha ao comparar as fontes federais com as fichas. Tente novamente."},503);}
}
