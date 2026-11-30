import Link from "next/link";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {sql} from "@/lib/interesses/db";
import {prepararAudiencia} from "@/lib/editoriais/audiencia";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
export const dynamic="force-dynamic";
export const metadata={title:"Audiência | Editoriais",robots:{index:false,follow:false}};
type Linha={id:string;slug:string;titulo:string;visitas:number;sessoes:number;leitura:number;audio:number;compartilhar:number;comentarios:number};
type Origem={id:string;origem:string;visitas:number};
export default async function Page(){
 if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))redirect("/admin");
 let linhas:Linha[]=[];let origens:Origem[]=[];let erro=false;let entradasSite:{origem:string;total:number}[]=[];
 try{
  await prepararAudiencia();
  entradasSite=await sql<{origem:string;total:number}[]>`SELECT origem,count(*)::int AS total FROM public.home_qr_audiencia GROUP BY origem ORDER BY total DESC,origem`;
  const existe=await sql`SELECT to_regclass('public.editoriais_comentarios') IS NOT NULL AS existe`;
  linhas=await sql<Linha[]>`SELECT a.id::text AS id,COALESCE(NULLIF(to_jsonb(a)->>'slug',''),a.id::text) AS slug,a.titulo,
    count(v.visita_id)::int AS visitas,count(DISTINCT v.sessao_id)::int AS sessoes,
    count(*) FILTER(WHERE v.leitura)::int AS leitura,count(*) FILTER(WHERE v.audio)::int AS audio,
    count(*) FILTER(WHERE v.compartilhar)::int AS compartilhar,0::int AS comentarios
   FROM public.admin_artigos a LEFT JOIN public.editoriais_audiencia v ON v.editorial_id=a.id
   WHERE a.status='publicado' GROUP BY a.id ORDER BY a.updated_at DESC`;
  if(existe[0]?.existe){
   const comentarios=await sql<{id:string;total:number}[]>`SELECT editorial_slug AS id,count(*)::int AS total FROM public.editoriais_comentarios WHERE NOT oficial AND estado IN ('aprovado','pendente') GROUP BY editorial_slug`;
   const mapa=new Map(comentarios.map(c=>[c.id,c.total]));
   linhas=linhas.map(l=>({...l,comentarios:mapa.get(l.id)??mapa.get(l.slug)??0}));
  }
  origens=await sql<Origem[]>`SELECT editorial_id::text AS id,origem,count(*)::int AS visitas FROM public.editoriais_audiencia GROUP BY editorial_id,origem ORDER BY visitas DESC`;
 }catch(e){erro=true;console.error("Falha ao consultar audiência",e instanceof Error?e.message:"erro");}
 return <main className="min-h-screen bg-[#eeeee9] px-8 py-10 text-[#151515]"><section className="mx-auto max-w-6xl">
 <Link href="/admin/editoriais" className="text-sm font-semibold underline">← Editoriais</Link>
 <div className="mt-5 flex items-center justify-between gap-4"><h1 className="text-3xl font-bold">Audiência</h1><Link href="/admin/editoriais/audiencia" className="rounded-lg border border-black/20 bg-white px-4 py-2 text-sm font-semibold">Atualizar</Link></div>
 <p className="mt-3 text-sm text-black/70">Acumulado desde a implantação da coleta. Comentários incluem pendentes e aprovados, inclusive anteriores à coleta.</p>
 {erro?<p role="alert" className="mt-6 rounded-lg border border-red-300 bg-white p-5">Não foi possível consultar as métricas. Tente novamente. Nenhum valor estimado será exibido.</p>:<>
 <section className="mt-6 rounded-xl border border-black/10 bg-white p-6"><h2 className="text-xl font-bold">Origem dos acessos ao Fora da Pauta</h2><p className="mt-2 text-sm text-black/65">Sessões por plataforma de origem, independentemente da página de entrada. Contagem geral a partir da implantação desta coleta; inclui os registros anteriores do QR Code da home.</p><p className="mt-4 text-2xl font-bold tabular-nums">{entradasSite.reduce((s,e)=>s+e.total,0).toLocaleString("pt-BR")} <span className="text-sm font-normal text-black/65">sessões</span></p>{entradasSite.length===0?<p className="mt-3 text-sm text-black/60">Ainda não há entradas registradas.</p>:<div className="mt-4 divide-y divide-black/10">{entradasSite.map(e=><div key={e.origem} className="flex items-center justify-between py-2 text-sm"><span>{e.origem}</span><strong>{e.total.toLocaleString("pt-BR")}</strong></div>)}</div>}</section>
 {linhas.length===0&&<p className="mt-6 rounded-lg bg-white p-5">Nenhum editorial publicado.</p>}
 {linhas.map(l=><section key={l.id} className="mt-6 rounded-xl border border-black/10 bg-white p-6"><h2 className="text-xl font-bold">{l.titulo}</h2><Link href={"/editoriais/"+l.slug} target="_blank" rel="noopener noreferrer" className="text-sm text-[#315b92] underline">Abrir editorial</Link>
 <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">{[["Visualizações",l.visitas],["Sessões",l.sessoes],["Cliques para ler",l.leitura],["Áudio iniciado",l.audio],["Compartilhar",l.compartilhar],["Comentários",l.comentarios]].map(([rotulo,valor])=><div key={rotulo} className="rounded-lg border border-black/10 p-3"><p className="text-xs text-black/60">{rotulo}</p><p className="mt-2 text-2xl font-bold tabular-nums">{Number(valor).toLocaleString("pt-BR")}</p></div>)}</div>
 <h3 className="mt-6 font-semibold">Origem dos acessos</h3>
 {origens.filter(o=>o.id===l.id).length===0?<p className="mt-2 text-sm text-black/60">Ainda não há acessos registrados.</p>:<div className="mt-2 divide-y divide-black/10">{origens.filter(o=>o.id===l.id).map(o=><div key={o.origem} className="flex items-center justify-between py-2 text-sm"><span>{o.origem}</span><strong>{o.visitas.toLocaleString("pt-BR")}</strong></div>)}</div>}
 </section>)}
 </>}
 <p className="mt-6 text-sm leading-6 text-black/65">Sessões são aproximações por aba, com janela de 30 minutos entre aberturas; não representam pessoas únicas. Interações são contadas uma vez por visualização. Clique para ler não comprova leitura integral, e compartilhar não confirma envio. Acessos administrativos autenticados são excluídos. Bloqueadores, robôs e falhas de conexão podem afetar a medição.</p>
 <Link href="/admin/editoriais" className="mt-6 inline-flex rounded-lg bg-[#0E1A29] px-5 py-3 font-semibold text-white">× Fechar</Link>
 </section></main>;
}
