import Link from "next/link";
import {ExcluirManifestacao} from "@/components/ExcluirManifestacao";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {sql} from "@/lib/interesses/db";
import {prepararEscuta} from "@/lib/escuta";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
export const dynamic="force-dynamic";
export const metadata={title:"Espaço de escuta | Administração",robots:{index:false,follow:false}};
const rota="/admin/espaco-de-escuta";
async function autorizado(){return verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value)}
async function classificar(form:FormData){
 "use server";
 if(!await autorizado())redirect("/admin");
 const id=form.get("id"),assunto=form.get("assunto");
 if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||typeof assunto!=="string"||assunto.length>120||assunto.includes("\u0000"))throw new Error("Dados inválidos");
 await prepararEscuta();
 await sql`UPDATE public.espaco_escuta SET assunto=${assunto.trim()},analisado=${form.get("analisado")==="on"} WHERE id=${id}::uuid`;
 revalidatePath(rota);
}
async function excluir(form:FormData){
 "use server";
 if(!await autorizado())redirect("/admin");
 const id=form.get("id");
 if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new Error("Identificador inválido");
 await prepararEscuta();
 await sql`DELETE FROM public.espaco_escuta WHERE id=${id}::uuid`;
 revalidatePath(rota);
 revalidatePath("/admin");
}
type Mensagem={id:string;texto:string;origem:string;criado_em:string;assunto:string;analisado:boolean};
export default async function Page({searchParams}:{searchParams:Promise<{filtro?:string;pagina?:string}>}){
 if(!await autorizado())redirect("/admin");
 const params=await searchParams;const filtro=params.filtro==="todos"?"todos":"pendentes";
 const pagina=Math.min(100000,Math.max(1,Math.floor(Number(params.pagina)||1)));
 let mensagens:Mensagem[]=[];let total=0;let pendentes=0;let erro=false;
 try{
  await prepararEscuta();
  const contagem=await sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE NOT analisado)::int AS pendentes FROM public.espaco_escuta`;
  pendentes=Number(contagem[0]?.pendentes??0);
  total=filtro==="todos"?Number(contagem[0]?.total??0):pendentes;
  mensagens=await sql<Mensagem[]>`SELECT id::text,texto,origem,criado_em::text,assunto,analisado FROM public.espaco_escuta WHERE (${filtro}='todos' OR NOT analisado) ORDER BY criado_em DESC,id DESC LIMIT 50 OFFSET ${(pagina-1)*50}`;
 }catch{erro=true;}
 return <main className="min-h-screen bg-[#eeeee9] px-8 py-10 text-[#151515]"><section className="mx-auto max-w-4xl">
 <Link href="/admin" className="text-sm font-semibold underline">← Administração</Link>
 <h1 className="mt-5 text-3xl font-bold">Espaço de escuta</h1>
 <p className="mt-3 text-black/65">Manifestações privadas para compreender as inquietações da sociedade e orientar possíveis pautas. Não há publicação nem resposta individual.</p>
 <nav className="mt-6 flex flex-wrap gap-3">{[["pendentes","Para analisar"],["todos","Todas"]].map(([v,n])=><Link key={v} href={rota+"?filtro="+v} aria-current={filtro===v?"page":undefined} className={"rounded-lg border px-4 py-2 font-semibold "+(filtro===v?"bg-[#0E1A29] text-white":"bg-white")}>{n}{v==="pendentes"&&!erro?" ("+pendentes+")":""}</Link>)}</nav>
 {erro?<p role="alert" className="mt-6 rounded-lg bg-white p-5">Não foi possível consultar as manifestações. Tente novamente.</p>:mensagens.length===0?<p className="mt-6 rounded-lg bg-white p-5">Nenhuma manifestação nesta consulta.</p>:<div className="mt-6 space-y-4">{mensagens.map(m=><article key={m.id} className="rounded-xl border border-black/10 bg-white p-5">
 <div className="flex flex-wrap justify-between gap-2 text-sm text-black/60"><span>{m.analisado?"Analisada":"Para analisar"}</span><time>{new Date(m.criado_em).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</time></div>
 <p className="mt-4 whitespace-pre-wrap break-words leading-7">{m.texto}</p>
 <p className="mt-3 break-all text-xs text-black/60">Origem: {m.origem==="/"?"Página principal":m.origem}</p>
 <form action={classificar} className="mt-5 border-t border-black/10 pt-4"><input type="hidden" name="id" value={m.id}/><label className="block text-sm font-semibold">Assunto (classificação interna)<input name="assunto" defaultValue={m.assunto} maxLength={120} placeholder="Ex.: dívida pública" className="mt-2 block w-full rounded-lg border border-black/20 p-3 font-normal"/></label><label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" name="analisado" defaultChecked={m.analisado}/>Marcar como analisada</label><button className="mt-4 rounded-lg bg-[#0E1A29] px-4 py-2 font-semibold text-white" type="submit">Salvar classificação</button></form>
 <div className="mt-4 flex justify-end"><ExcluirManifestacao id={m.id} acao={excluir}/></div>
 </article>)}</div>}
 {!erro&&<nav className="mt-5 flex items-center gap-4 text-sm">{pagina>1&&<Link href={rota+"?filtro="+filtro+"&pagina="+(pagina-1)} className="underline">Anterior</Link>}<span>Página {pagina} · {total} registros</span>{pagina*50<total&&<Link href={rota+"?filtro="+filtro+"&pagina="+(pagina+1)} className="underline">Próxima</Link>}</nav>}
 <Link href="/admin" className="mt-8 inline-flex rounded-lg bg-[#0E1A29] px-5 py-3 font-semibold text-white">× Fechar</Link></section></main>;
}
