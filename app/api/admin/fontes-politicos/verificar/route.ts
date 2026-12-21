import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { declaracoesDe } from "@/lib/eleicoes/redes-tse";
import { conferir } from "@/lib/eleicoes/links-confirmados";
import { comparar,podeLer,site,type Fonte,type Pessoa } from "@/lib/eleicoes/verificar-perfis";

export const runtime="nodejs";
export const maxDuration=60;
const json=(dados:object,status=200)=>Response.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});

export async function POST(req:Request){
  const token=(await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value;
  if(!await verifyQuestionsAdminSessionToken(token))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production"||req.headers.get("origin")!==new URL(req.url).origin)
    return json({erro:"Use o painel de produção."},403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return json({erro:"Formato inválido."},415);
  const texto=await req.text();
  let d;
  try{d=texto.length<=512?JSON.parse(texto):null;}catch{d=null;}
  const ler=d?.acao==="paginas";
  if(ler?(!Array.isArray(d.ids)||!d.ids.length||d.ids.length>6||!d.ids.every((id:unknown)=>typeof id==="string"&&/^\d{1,18}$/.test(id))):d?.acao!=="comparar")
    return json({erro:"Pedido inválido."},400);
  try{
    const limite=await consumeRateLimit({request:req,scope:ler?"admin:links-confirmados":"admin:verificacao-redes",limit:ler?400:30,windowSeconds:3600});
    if(!limite.allowed)return json({erro:"Limite de consultas atingido. Tente novamente mais tarde."},429);
    const {sql}=await import("@/lib/interesses/db");
    if(ler){
      const paginas=await sql<Fonte[]>`SELECT id::text,candidatura_id,plataforma,url,estado,classe,preparar
        FROM public.politicos_fontes_oficiais WHERE id::text IN ${sql(d.ids as string[])}
        AND estado='confirmada' AND preparar=true AND plataforma IN ('Site oficial','Página institucional')`;
      const validas=paginas.filter(f=>podeLer(f)&&candidaturasPorId.has(f.candidatura_id));
      if(validas.length!==d.ids.length)return json({erro:"As fontes mudaram. Atualize a verificação."},409);
      return json({paginas:await Promise.all(validas.map(conferir))});
    }
    const fontes=await sql<Fonte[]>`SELECT id::text,candidatura_id,plataforma,url,estado,classe,preparar,evidencia,origem_tse
      FROM public.politicos_fontes_oficiais WHERE estado<>'arquivada' ORDER BY id`;
    const urls=new Set(fontes.filter(f=>!site(f)).map(f=>f.url));
    const base=await declaracoesDe(urls).catch(()=>null);
    if(!base)return json({erro:"O TSE está indisponível. A verificação não foi concluída."},503);
    const pessoas=new Map<string,Pessoa>();
    for(const f of fontes){
      const c=candidaturasPorId.get(f.candidatura_id);
      if(c)pessoas.set(c.id,{id:c.id,nomeUrna:c.nomeUrna,nomeCompleto:c.nomeCompleto,uf:c.uf,cargoLabel:c.cargo.replace(/-/g," ")});
    }
    return json(comparar(fontes,base.donos,pessoas,base.consultadoEm));
  }catch{return json({erro:"Não foi possível verificar os perfis. Nenhum vínculo foi alterado."},503);}
}
