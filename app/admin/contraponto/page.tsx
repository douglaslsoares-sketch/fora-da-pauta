import Link from "next/link";
import {redirect} from "next/navigation";
import {sql} from "@/lib/interesses/db";
import {autorizarEditorial,prepararEditorial,campo,uuid,type Contraponto} from "@/lib/adminEditorial";
export const dynamic="force-dynamic";
export const metadata={title:"Contraponto | Administração",robots:{index:false,follow:false}};
const base="/admin/contraponto";
const estados=["Rascunho","Em pesquisa","Em revisão","Revisado"];
async function criar(f:FormData){
"use server";
await autorizarEditorial();
const id=campo(f,"pauta_id");
if(!uuid(id))redirect(base+"?aviso=invalido");
let aviso="criado";
try{await prepararEditorial();const rows=await sql`INSERT INTO public.admin_contrapontos(pauta_id,titulo,pendencias) SELECT id,titulo,verificacao FROM public.admin_pautas WHERE id=${id}::uuid ON CONFLICT(pauta_id) DO NOTHING RETURNING id`;if(!rows.length)aviso="existente";}catch{aviso="erro";}
redirect(base+"?aviso="+aviso+"&pauta="+id);
}
async function salvar(f:FormData){
"use server";
await autorizarEditorial();
const id=campo(f,"id"),versao=campo(f,"versao"),titulo=campo(f,"titulo"),declaracao=campo(f,"declaracao"),documento=campo(f,"documento"),contraponto=campo(f,"contraponto"),conclusao=campo(f,"conclusao"),fontes=campo(f,"fontes"),pessoas=campo(f,"pessoas"),pendencias=campo(f,"pendencias"),estado=campo(f,"estado");
if(!uuid(id)||!titulo||titulo.length>250||[declaracao,documento,contraponto,conclusao,fontes,pessoas,pendencias].some(v=>v.length>30000)||!estados.includes(estado))redirect(base+"?aviso=invalido");
if(estado==="Revisado"&&(!declaracao||!documento||!contraponto||!conclusao||!fontes||pendencias))redirect(base+"?aviso=pendente");
let aviso="salvo";
try{await prepararEditorial();const rows=await sql`UPDATE public.admin_contrapontos SET titulo=${titulo},declaracao=${declaracao},documento=${documento},contraponto=${contraponto},conclusao=${conclusao},fontes=${fontes},pessoas=${pessoas},pendencias=${pendencias},estado=${estado},updated_at=now() WHERE id=${id}::uuid AND updated_at::text=${versao} RETURNING id`;if(!rows.length)aviso="conflito";}catch{aviso="erro";}
redirect(base+"?aviso="+aviso);
}
const input="mt-2 block w-full rounded-lg border border-black/20 bg-white p-3 font-normal leading-6";
const button="rounded-lg bg-[#0C192B] px-4 py-3 font-semibold text-white";
const campos=[["declaracao","O que foi declarado"],["documento","O que dizem os documentos"],["contraponto","O contraponto"],["conclusao","Conclusão"],["fontes","Fontes e referências"],["pessoas","Pessoas e declarações a vincular"],["pendencias","Verificações pendentes"]] as const;
function Editor({p,aberto}:{p:Contraponto;aberto:boolean}){
return <details open={aberto||undefined} className="rounded-xl border border-black/10 bg-white p-5"><summary className="cursor-pointer font-semibold">{p.titulo}<span className="ml-3 text-xs font-normal text-black/55">{p.estado}</span></summary>
<form action={salvar} className="mt-5 space-y-4"><input type="hidden" name="id" value={p.id}/><input type="hidden" name="versao" value={p.versao}/><label className="block text-sm font-semibold">Título<input name="titulo" required maxLength={250} defaultValue={p.titulo} className={input}/></label>
{campos.map(([n,t])=><label key={n} className="block text-sm font-semibold">{t}<textarea name={n} rows={n==="pessoas"?2:4} maxLength={30000} defaultValue={p[n]} className={input}/></label>)}
<label className="block text-sm font-semibold">Situação<select name="estado" defaultValue={p.estado} className={input}>{estados.map(e=><option key={e}>{e}</option>)}</select></label>
<p className="text-xs leading-5 text-black/60">Revisado significa somente revisão interna. Para marcar como revisado, complete o texto e as fontes e resolva as pendências. Pessoas citadas são anotações de trabalho, não registros públicos nem vínculos confirmados.</p>
<button className={button}>Salvar rascunho</button> <Link href="/admin/pautas" className="ml-2 text-sm underline">Consultar pauta de origem</Link>
</form></details>;
}
export default async function Page({searchParams}:{searchParams:Promise<{aviso?:string;pauta?:string}>}){
await autorizarEditorial();const {aviso,pauta}=await searchParams;
let itens:Contraponto[]=[],pautas:{id:string;titulo:string}[]=[],falha=false;
try{await prepararEditorial();itens=await sql<Contraponto[]>`SELECT id::text,pauta_id::text,titulo,declaracao,documento,contraponto,conclusao,fontes,pessoas,pendencias,estado,updated_at::text AS versao FROM public.admin_contrapontos ORDER BY updated_at DESC,titulo`;pautas=await sql<{id:string;titulo:string}[]>`SELECT p.id::text,p.titulo FROM public.admin_pautas p WHERE NOT EXISTS(SELECT 1 FROM public.admin_contrapontos c WHERE c.pauta_id=p.id) ORDER BY p.titulo`;}catch{falha=true;}
const mensagens:Record<string,string>={salvo:"Rascunho salvo.",criado:"Rascunho criado.",existente:"Esta pauta já possui rascunho ou não foi localizada.",invalido:"Confira os campos.",pendente:"Complete os campos e resolva as verificações pendentes antes de marcar como revisado.",erro:"Não foi possível concluir a operação.",conflito:"Outra sessão alterou o rascunho. Confira a versão atual."};
return <main className="min-h-screen bg-[#eeeee9] px-5 py-10 text-[#151515] sm:px-8"><section className="mx-auto max-w-5xl space-y-5">
<div className="rounded-xl bg-[#0C192B] p-6 text-white"><h1 className="text-3xl font-bold">Contraponto</h1><p className="mt-2 text-white/80">O outro lado da informação.</p><p className="mt-4 text-sm text-white/70">Estúdio editorial privado · ForaDaPauta<span className="text-[#F4C64D]">.org</span></p></div>
<p className="text-sm leading-6 text-black/65">Apresente a declaração original, os documentos, o contexto e a conclusão sustentada pelas evidências. Aplique o mesmo critério a todos.</p>
{aviso&&mensagens[aviso]&&<p role="status" className="rounded-lg bg-white p-4">{mensagens[aviso]}</p>}
{falha?<p role="alert">Banco editorial temporariamente indisponível.</p>:<>
<div className="rounded-xl border border-black/10 bg-white p-5"><h2 className="font-bold">Novo Contraponto</h2>{pautas.length?<form action={criar} className="mt-3 space-y-3"><label className="block text-sm font-semibold">Escolher pauta<select name="pauta_id" required defaultValue={pautas.some(p=>p.id===pauta)?pauta:""} className={input}><option value="">Selecione</option>{pautas.map(p=><option key={p.id} value={p.id}>{p.titulo}</option>)}</select></label><button className={button}>Criar rascunho</button></form>:<p className="mt-2 text-sm">Cadastre ou importe as pautas na central de produção.</p>}<Link href="/admin/pautas" className="mt-3 inline-block text-sm font-semibold underline">Abrir banco de pautas</Link></div>
{itens.map(p=><Editor key={p.id+":"+p.versao} p={p} aberto={p.pauta_id===pauta}/>)}</>}
<p className="text-xs text-black/60">Nesta versão, não há publicação, geração de áudio nem envio automático ao histórico público de políticos.</p>
<Link href="/admin" className="inline-block text-sm font-semibold underline">Voltar à administração</Link></section></main>;
}
