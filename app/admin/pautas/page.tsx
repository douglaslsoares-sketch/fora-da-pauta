import Link from "next/link";
import {redirect} from "next/navigation";
import {sql} from "@/lib/interesses/db";
import {autorizarEditorial,prepararEditorial,importarPautasIniciais,campo,uuid,destinos,estados,type Pauta,type Origem} from "@/lib/adminEditorial";
export const dynamic="force-dynamic";
export const maxDuration=60;
export const metadata={title:"Pautas | Administração",robots:{index:false,follow:false}};
const base="/admin/pautas";
async function importar(){
"use server";
await autorizarEditorial();
let aviso="importado";
try{await importarPautasIniciais();}catch(e){console.error("Falha na importação editorial",e instanceof Error?e.name:"Erro",typeof e==="object"&&e&&"code" in e?e.code:"");aviso="erro";}
redirect(base+"?aviso="+aviso);
}
async function salvar(f:FormData){
"use server";
await autorizarEditorial();
const id=campo(f,"id"),versao=campo(f,"versao"),titulo=campo(f,"titulo"),contexto=campo(f,"contexto"),fontes=campo(f,"fontes"),verificacao=campo(f,"verificacao"),pessoas=campo(f,"pessoas"),estado=campo(f,"estado");
const dest=destinos.filter(d=>f.getAll("destinos").includes(d)).join(", ");
if(!titulo||titulo.length>250||[contexto,fontes,verificacao,pessoas].some(v=>v.length>20000)||!estados.includes(estado)||(id&&!uuid(id)))redirect(base+"?aviso=invalido");
let aviso="salvo";
try{await prepararEditorial();if(id){const rows=await sql`UPDATE public.admin_pautas SET titulo=${titulo},contexto=${contexto},fontes=${fontes},verificacao=${verificacao},pessoas=${pessoas},destinos=${dest},estado=${estado},updated_at=now() WHERE id=${id}::uuid AND updated_at::text=${versao} RETURNING id`;if(!rows.length)aviso="conflito";}
else await sql`INSERT INTO public.admin_pautas(titulo,contexto,fontes,verificacao,pessoas,destinos,estado) VALUES(${titulo},${contexto},${fontes},${verificacao},${pessoas},${dest},${estado})`;
}catch{aviso="erro";}
redirect(base+"?aviso="+aviso);
}
const input="mt-1 block w-full rounded-lg border border-black/20 bg-white p-3 font-normal";
const button="rounded-lg bg-[#0C192B] px-4 py-3 font-semibold text-white";
function Editor({p,origens=[]}:{p:Pauta;origens?:Origem[]}){
return <details className="rounded-xl border border-black/10 bg-white p-5"><summary className="cursor-pointer font-semibold">{p.id?p.titulo:"＋ Nova pauta"}{p.id&&<span className="ml-3 text-xs font-normal text-black/55">{p.estado} · {p.destinos||"Destino a definir"}</span>}</summary>
<form action={salvar} className="mt-5 space-y-3">
<input type="hidden" name="id" value={p.id}/><input type="hidden" name="versao" value={p.versao}/>
<label className="block text-sm font-semibold">Título<input name="titulo" required maxLength={250} defaultValue={p.titulo} className={input}/></label>
<label className="block text-sm font-semibold">Contexto da pauta<textarea name="contexto" rows={4} maxLength={20000} defaultValue={p.contexto} className={input}/></label>
<fieldset className="flex flex-wrap gap-4 text-sm"><legend className="mb-2 font-semibold">Destinos editoriais</legend>{destinos.map(d=><label key={d} className="flex items-center gap-2"><input type="checkbox" name="destinos" value={d} defaultChecked={p.destinos.split(", ").includes(d)}/>{d}</label>)}</fieldset>
<label className="block text-sm font-semibold">Situação<select name="estado" defaultValue={p.estado} className={input}>{estados.map(e=><option key={e}>{e}</option>)}</select></label>
<label className="block text-sm font-semibold">Fontes primárias e documentos<textarea name="fontes" rows={3} maxLength={20000} defaultValue={p.fontes} className={input}/></label>
<label className="block text-sm font-semibold">Verificações e pendências<textarea name="verificacao" rows={4} maxLength={20000} defaultValue={p.verificacao} className={input}/></label>
<label className="block text-sm font-semibold">Pessoas citadas / vínculos a verificar<textarea name="pessoas" rows={2} maxLength={20000} defaultValue={p.pessoas} className={input}/></label>
<button className={button}>Salvar pauta</button>
{p.id&&<Link className="ml-4 text-sm font-semibold underline" href={"/admin/contraponto?pauta="+p.id}>Preparar Contraponto</Link>}
</form>
{origens.length>0&&<div className="mt-5 border-t border-black/10 pt-4 space-y-3"><h3 className="font-semibold">Registros de origem</h3>{origens.map(o=><div key={o.chave} className="rounded-lg bg-[#eeeee9] p-3 text-sm"><p className="font-semibold">{o.chave.startsWith("desmascarando:")?"Desmascarando":"Estúdio anterior"}</p><p className="mt-1 whitespace-pre-wrap break-all">{o.referencia}</p><p className="mt-2">{o.contexto}</p><p className="mt-2 whitespace-pre-wrap break-words text-black/65">{o.notas}</p></div>)}</div>}
</details>;
}
export default async function Page({searchParams}:{searchParams:Promise<{aviso?:string}>}){
await autorizarEditorial();const {aviso}=await searchParams;
let pautas:Pauta[]=[],origens:Origem[]=[],falha=false,completo=false;
try{await prepararEditorial();pautas=await sql<Pauta[]>`SELECT id::text,titulo,contexto,destinos,estado,fontes,verificacao,pessoas,updated_at::text AS versao FROM public.admin_pautas ORDER BY updated_at DESC,titulo`;origens=await sql<Origem[]>`SELECT pauta_id::text,chave,referencia,contexto,notas FROM public.admin_pautas_origens ORDER BY chave`;const [s]=await sql<{total:number}[]>`SELECT count(*)::int AS total FROM public.admin_contrapontos WHERE pauta_id IN ('20261202-0000-4000-8000-000000000007','20261202-0000-4000-8000-000000000008','20261202-0000-4000-8000-000000000002')`;completo=s?.total===3&&[0,105,294,334,363,398,430,637].every(t=>origens.some(o=>o.chave==='desmascarando:'+t))&&pautas.length>=20;}catch{falha=true;}
const mensagens:Record<string,string>={importado:"Material inicial importado. Assuntos coincidentes foram agrupados; nenhuma publicação realizada.",salvo:"Pauta salva.",conflito:"A pauta foi alterada em outra sessão. Confira a versão atual antes de salvar.",erro:"Não foi possível concluir a operação.",invalido:"Confira os campos."};
return <main className="min-h-screen bg-[#eeeee9] px-5 py-10 text-[#151515] sm:px-8"><section className="mx-auto max-w-6xl space-y-5"><h1 className="text-3xl font-bold">Pautas</h1><p className="text-sm text-black/65">Banco central de assuntos, fontes e verificações. Os registros são privados e não equivalem a fatos comprovados.</p>
{aviso&&mensagens[aviso]&&!(completo&&aviso==="erro")&&<p role="status" className="rounded-lg bg-white p-4">{mensagens[aviso]}</p>}
{falha?<p role="alert">Banco de pautas temporariamente indisponível.</p>:<>
<div className="rounded-xl border border-black/10 bg-white p-5"><h2 className="font-bold">Material inicial — 01 e 02/12</h2><p className="mt-2 text-sm text-black/65">Oito pautas do Desmascarando e cópia dos registros de Novelas. IDH, Plano Clima e criptoativos serão reunidos por assunto. A importação não substitui rascunhos nem publica conteúdo.</p>{completo?<p className="mt-4 font-semibold text-green-800">✓ Material inicial disponível — pautas e três rascunhos cadastrados.</p>:<form action={importar} className="mt-4"><button className={button}>Importar material inicial</button></form>}</div>
<div className="flex flex-wrap gap-4 text-sm font-semibold"><span>{pautas.length} pautas</span>{estados.map(e=><span key={e}>{e}: {pautas.filter(p=>p.estado===e).length}</span>)}</div>
<Editor p={{id:"",titulo:"",contexto:"",destinos:"",estado:"A verificar",fontes:"",verificacao:"",pessoas:"",versao:""}}/>{pautas.map(p=><Editor key={p.id+":"+p.versao} p={p} origens={origens.filter(o=>o.pauta_id===p.id)}/>)}</>}
<Link href="/admin" className="inline-block text-sm font-semibold underline">Voltar à administração</Link></section></main>;
}
