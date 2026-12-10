import Link from "next/link";
import {cookies} from "next/headers";
import {AdminLogin} from "@/components/AdminLogin";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {sql} from "@/lib/interesses/db";
import {listarFinanceiro,moeda} from "@/lib/financeiro";
export const dynamic="force-dynamic";
type Previsao={nome:string;centavos:number;periodicidade:"mensal"|"anual";confirmado:boolean};
export default async function Page(){
 if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))return <AdminLogin/>;
 const [movs,prev]=await Promise.all([listarFinanceiro(),sql<Previsao[]>`SELECT nome,centavos,periodicidade,confirmado FROM public.fdp_financeiro_recorrentes WHERE ativo ORDER BY nome`.catch(e=>{if(e.code==="42P01")return [];throw e;})]);
 const ativos=movs.filter(r=>!r.anulado);
 const receitas=ativos.filter(r=>r.tipo==="receita").reduce((s,r)=>s+r.centavos,0);
 const despesas=ativos.filter(r=>r.tipo==="despesa").reduce((s,r)=>s+r.centavos,0);
 const anual=prev.reduce((s,r)=>s+r.centavos*(r.periodicidade==="mensal"?12:1),0);
 const grupos=new Map<string,{tipo:string;categoria:string;valor:number}>();
 for(const r of ativos){const k=r.tipo+":"+r.categoria;const g=grupos.get(k);grupos.set(k,{tipo:r.tipo,categoria:r.categoria,valor:(g?.valor??0)+r.centavos});}
 return <main className="min-h-screen bg-[#eeeee9] p-5 text-[#151515]"><section className="mx-auto max-w-4xl space-y-5">
 <Link href="/admin/financeiro" className="underline">← Financeiro</Link><h1 className="text-3xl font-bold">Prestação de contas</h1>
 <p className="rounded-lg border border-slate-300 bg-white p-4 font-semibold">Prévia privada para revisão. Nenhum lançamento será publicado nesta etapa.</p>
 <section className="space-y-3 rounded-xl bg-white p-5"><h2 className="text-xl font-bold">Previsão de despesas recorrentes</h2>{!prev.length&&<p>Nenhuma previsão ativa cadastrada.</p>}{prev.map(r=><div key={r.nome} className="flex justify-between gap-3 border-b border-slate-200 pb-2"><span>{r.nome}{!r.confirmado?" (a confirmar)":""}</span><span>{moeda(r.centavos)} / {r.periodicidade==="mensal"?"mês":"ano"}</span></div>)}<p>Equivalente mensal: <strong>{moeda(anual/12)}</strong></p><p>Previsão anual: <strong>{moeda(anual)}</strong></p><p className="text-sm">Valores previstos, não pagamentos.</p></section>
 <section className="space-y-3 rounded-xl bg-white p-5"><h2 className="text-xl font-bold">Movimentações registradas</h2><p className="text-sm">Todos os registros ativos, inclusive os ainda em revisão. Os valores não representam uma conciliação bancária.</p><div className="grid gap-3 sm:grid-cols-3">{[["Receitas",receitas],["Despesas",despesas],["Resultado dos registros",receitas-despesas]].map(([n,v])=><div key={n} className="rounded border p-3"><p>{n}</p><strong>{moeda(Number(v))}</strong></div>)}</div>{[...grupos.values()].map(g=><div key={g.tipo+g.categoria} className="flex justify-between border-b border-slate-200 pb-2"><span>{g.tipo==="receita"?"Receita":"Despesa"} · {g.categoria}</span><span>{moeda(g.valor)}</span></div>)}<p className="text-sm">Nenhuma referência de comprovante, nome de doador ou informação bancária é exibida nesta prévia.</p></section>
 <section className="space-y-2 rounded-xl bg-white p-5"><h2 className="text-xl font-bold">Campanha Vakinha</h2><p>Meta bruta: R$ 6.000,00.</p><p>O valor arrecadado precisa ser conferido no Vakinha e registrado em Movimentações. Não há sincronização automática com a plataforma.</p></section>
 <Link href="/admin/financeiro" className="inline-block rounded-lg bg-[#0C192B] p-3 font-bold text-white">Voltar às movimentações</Link></section></main>;
}
