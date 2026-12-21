import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { buscarPessoaPoliticaConfirmadaPorCandidatura } from "@/lib/eleicoes/identidade-politica";
import { descobrir } from "@/lib/eleicoes/redes-tse";
import { endereco, validarFonte, type FontePolitico } from "@/lib/eleicoes/fontes-politicos";

export const maxDuration=45;
export const runtime="nodejs";
export const dynamic="force-dynamic";
const json=(dados:object,status=200)=>NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});
async function acesso(req:Request){
  const cookie=(await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value;
  if(!await verifyQuestionsAdminSessionToken(cookie))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production")return json({erro:"Cadastro disponível apenas no painel de produção."},403);
  const id=new URL(req.url).searchParams.get("candidatura")??"";
  if(!candidaturasPorId.has(id))return json({erro:"Candidatura desconhecida."},400);
  return id;
}

export async function GET(req:Request){
  const candidatura=await acesso(req);
  if(typeof candidatura!=="string")return candidatura;
  try{
    const {sql}=await import("@/lib/interesses/db");
    const [t]=await sql`SELECT to_regclass('public.politicos_fontes_oficiais') IS NOT NULL AS existe`;
    if(!t.existe)return json({fontes:[]});
    const fontes=await sql<FontePolitico[]>`SELECT id::text,plataforma,url,estado,evidencia,nota,confirmada_em,preparar,versao,
        COALESCE(to_jsonb(f)->>'classe','Não definida') AS classe,to_jsonb(f)->>'origem_tse' AS origem_tse
      FROM public.politicos_fontes_oficiais f WHERE candidatura_id=${candidatura}
      ORDER BY (estado='arquivada'),plataforma,id DESC`;
    return json({fontes});
  }catch{return json({erro:"Não foi possível carregar as fontes."},503);}
}

export async function POST(req:Request){
  const candidatura=await acesso(req);
  if(typeof candidatura!=="string")return candidatura;
  if(req.headers.get("origin")!==new URL(req.url).origin)return json({erro:"Origem inválida."},403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return json({erro:"Formato inválido."},415);
  const texto=await req.text();
  if(texto.length>5000)return json({erro:"Dados excessivos."},413);
  let valor:unknown;
  try{valor=JSON.parse(texto);}catch{return json({erro:"Dados inválidos."},400);}
  const d=valor&&typeof valor==="object"?validarFonte(valor as Record<string,unknown>):null;
  if(!d)return json({erro:"Confira a plataforma, o endereço HTTPS e os campos da revisão. Para redes sociais, use o perfil ou canal."},400);
  try{
    const limite=await consumeRateLimit({request:req,scope:"admin:fontes-politicos",limit:120,windowSeconds:3600});
    if(!limite.allowed)return json({erro:"Limite temporário de alterações."},429);
    const {sql}=await import("@/lib/interesses/db");
    if(d.acao==="descobrir"){
      try{return json(await descobrir(candidatura));}
      catch{return json({erro:"Não foi possível ler a base do TSE. Tente novamente mais tarde. O cadastro manual continua disponível."},503);}
    }
    const pessoa=buscarPessoaPoliticaConfirmadaPorCandidatura(candidatura);
    let origem:string|null=null;
    if(d.acao==="cadastrar"&&d.tse){
      const base=await descobrir(candidatura);
      if(!base.perfis.some(p=>p.plataforma===d.plataforma&&p.url===d.url))
        return json({erro:"O perfil não consta na consulta atual. Consulte o TSE novamente."},409);
      origem=base.consultadoEm;
    }
    if(d.acao==="cadastrar"){
      await sql`CREATE TABLE IF NOT EXISTS public.politicos_fontes_oficiais (
        id bigserial PRIMARY KEY,candidatura_id text NOT NULL,pessoa_id text,
        plataforma text NOT NULL,url text NOT NULL,estado text NOT NULL DEFAULT 'pendente'
          CHECK(estado IN ('pendente','confirmada','arquivada')),
        evidencia text,nota text,confirmada_em timestamptz,preparar boolean NOT NULL DEFAULT false,
        versao integer NOT NULL DEFAULT 1,atualizada_em timestamptz NOT NULL DEFAULT now(),
        CHECK(NOT preparar OR estado='confirmada'),
        CHECK(estado<>'confirmada' OR (evidencia IS NOT NULL AND nota IS NOT NULL AND confirmada_em IS NOT NULL))
      )`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS politicos_fontes_ativas_url
        ON public.politicos_fontes_oficiais(url) WHERE estado<>'arquivada'`;
    }
    if(d.acao==="classificar"||d.acao==="cadastrar"){
      await sql`ALTER TABLE public.politicos_fontes_oficiais
        ADD COLUMN IF NOT EXISTS classe text NOT NULL DEFAULT 'Não definida',
        ADD COLUMN IF NOT EXISTS origem_tse timestamptz`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS politicos_fonte_principal
        ON public.politicos_fontes_oficiais(candidatura_id,plataforma)
        WHERE classe='Principal' AND estado<>'arquivada'`;
    }
    if(d.acao==="cadastrar"){
      await sql`INSERT INTO public.politicos_fontes_oficiais(candidatura_id,pessoa_id,plataforma,url,origem_tse)
        VALUES(${candidatura},${pessoa},${d.plataforma},${d.url},${origem})`;
      return json({mensagem:"Fonte cadastrada. A confirmação do vínculo está pendente."},201);
    }
    const [atual]=await sql<FontePolitico[]>`SELECT url,plataforma,estado,
      COALESCE(to_jsonb(f)->>'classe','Não definida') AS classe FROM public.politicos_fontes_oficiais f
      WHERE id=${d.id} AND candidatura_id=${candidatura} AND versao=${d.versao}`;
    const conflito=()=>json({erro:"A fonte mudou. Atualize a lista e revise os dados."},409);
    if(!atual)return conflito();
    if(d.acao==="classificar"){
      if(atual.estado==="arquivada")return conflito();
      const linhas=await sql`UPDATE public.politicos_fontes_oficiais SET classe=${d.classe},
        preparar=CASE WHEN ${d.classe}::text='Histórico ou inativo' THEN false ELSE preparar END,
        versao=versao+1,atualizada_em=now()
        WHERE id=${d.id} AND candidatura_id=${candidatura} AND versao=${d.versao} RETURNING id`;
      return linhas.length?json({mensagem:"Classificação salva. A situação da revisão foi preservada."}):conflito();
    }
    if(d.acao==="confirmar"){
      if(!endereco(atual.url,atual.plataforma))return json({erro:"Este endereço não identifica um perfil válido. Confira o link original."},400);
      if(atual.classe==="Histórico ou inativo"&&d.preparar)return json({erro:"Perfil histórico ou inativo não pode ser selecionado para coleta."},400);
      if(atual.estado!=="pendente")return conflito();
      const limpar=(url:string)=>url.split(/[?#]/)[0].replace(/\/$/,"").replace("://www.","://").toLowerCase();
      if(limpar(atual.url)===limpar(d.evidencia)||endereco(d.evidencia,atual.plataforma)===atual.url)
        return json({erro:"Use outra página como evidência do vínculo."},400);
      const linhas=await sql`UPDATE public.politicos_fontes_oficiais SET estado='confirmada',evidencia=${d.evidencia},
        nota=${d.nota},confirmada_em=now(),preparar=${d.preparar},pessoa_id=${pessoa},versao=versao+1,atualizada_em=now()
        WHERE id=${d.id} AND candidatura_id=${candidatura} AND versao=${d.versao} RETURNING id`;
      return linhas.length?json({mensagem:"Vínculo confirmado pela revisão editorial. Nenhuma coleta foi iniciada."}):conflito();
    }
    if(d.acao==="arquivar"&&atual.estado==="arquivada")return conflito();
    if(d.acao==="reabrir"&&atual.estado==="pendente")return conflito();
    const estado=d.acao==="arquivar"?"arquivada":"pendente";
    const linhas=await sql`UPDATE public.politicos_fontes_oficiais SET estado=${estado},preparar=false,
      versao=versao+1,atualizada_em=now()
      WHERE id=${d.id} AND candidatura_id=${candidatura} AND versao=${d.versao} RETURNING id`;
    return linhas.length?json({mensagem:estado==="arquivada"?"Fonte arquivada.":"Fonte pendente de nova confirmação."}):conflito();
  }catch(e){
    if((e as {constraint_name?:string})?.constraint_name==="politicos_fonte_principal")
      return json({erro:"Já existe um perfil principal para esta pessoa nessa plataforma. Reclassifique o anterior primeiro."},409);
    if((e as {code?:string})?.code==="23505")return json({erro:"Endereço já cadastrado. Confira a pessoa e o perfil antes de prosseguir."},409);
    return json({erro:"Não foi possível salvar a fonte."},503);
  }
}
