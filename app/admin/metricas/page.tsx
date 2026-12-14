import Link from "next/link";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import type { Metadata } from "next";
import { AdminLogin } from "@/components/AdminLogin";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { sql } from "@/lib/interesses/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Métricas | Fora da Pauta", robots: { index: false, follow: false } };
const redes = ["TikTok", "Facebook", "YouTube", "Instagram", "X"] as const;
const marco = [
  {rede:"TikTok",periodo:"15/11–12/12",views:888,imp:null,interacoes:"6 curtidas",seguidores:"0 no perfil; 3 atribuídos a um vídeo, a conciliar"},
  {rede:"Facebook",periodo:"14/11–13/12",views:760,imp:null,interacoes:"9 interações",seguidores:"0"},
  {rede:"YouTube",periodo:"16/11–13/12",views:74,imp:null,interacoes:"21 visualizações intencionais",seguidores:"0"},
  {rede:"Instagram",periodo:"14/11–13/12",views:3,imp:null,interacoes:"0 interações",seguidores:"0"},
  {rede:"X",periodo:"Acumulado até 14/12",views:null,imp:23,interacoes:"2 engajamentos",seguidores:"0"},
];
const publicacoes = [
  ["Mentira sobre os insetos",389,231,33,3,"34 s","5,14 s","0,9%"],
  ["Quem é o mercado?",315,128,29,18,"29 s","—","—"],
  ["Apresentação do projeto",175,181,12,1,"119 s","—","—"],
  ["O poder de informar",null,209,0,1,"33 s","—","—"],
] as const;

async function autorizado() { return verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value); }
async function preparar() {
  await sql`CREATE TABLE IF NOT EXISTS public.fdp_metricas_sociais (
    data_coleta date NOT NULL, inicio date NOT NULL, fim date NOT NULL, rede text NOT NULL,
    publicacao text NOT NULL DEFAULT '', visualizacoes bigint, impressoes bigint,
    interacoes bigint, seguidores bigint, cliques bigint, tempo_medio numeric,
    conclusao numeric, observacao text NOT NULL DEFAULT '',
    PRIMARY KEY (data_coleta, inicio, fim, rede, publicacao),
    CHECK (inicio <= fim AND fim <= data_coleta)
  )`;
}
function dataValida(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s+"T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0,10) === s;
}
function numero(f: FormData, chave: string, inteiro = true, max = 1000000000) {
  const s = String(f.get(chave) ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!/^\d+(\.\d+)?$/.test(s) || !Number.isFinite(n) || n < 0 || n > max || (inteiro && !Number.isInteger(n))) throw new Error("Valor inválido: "+chave);
  return n;
}
async function salvar(f: FormData) {
  "use server";
  if (!await autorizado()) throw new Error("Acesso negado.");
  const rede=String(f.get("rede")??""), coleta=String(f.get("coleta")??""), inicio=String(f.get("inicio")??""), fim=String(f.get("fim")??"");
  const publicacao=String(f.get("publicacao")??"").trim(), observacao=String(f.get("observacao")??"").trim();
  if (!redes.some(r=>r===rede) || ![coleta,inicio,fim].every(dataValida) || inicio>fim || fim>coleta || publicacao.length>180 || observacao.length>1000) throw new Error("Confira os campos e as datas.");
  const v=numero(f,"visualizacoes"), i=numero(f,"impressoes"), e=numero(f,"interacoes"), s=numero(f,"seguidores"), c=numero(f,"cliques"), t=numero(f,"tempo_medio",false,86400), p=numero(f,"conclusao",false,100);
  if ([v,i,e,s,c,t,p].every(n=>n===null)) throw new Error("Informe pelo menos uma métrica.");
  await preparar();
  await sql`INSERT INTO public.fdp_metricas_sociais(data_coleta,inicio,fim,rede,publicacao,visualizacoes,impressoes,interacoes,seguidores,cliques,tempo_medio,conclusao,observacao)
    VALUES(${coleta}::date,${inicio}::date,${fim}::date,${rede},${publicacao},${v},${i},${e},${s},${c},${t},${p},${observacao})
    ON CONFLICT(data_coleta,inicio,fim,rede,publicacao) DO UPDATE SET visualizacoes=EXCLUDED.visualizacoes, impressoes=EXCLUDED.impressoes, interacoes=EXCLUDED.interacoes, seguidores=EXCLUDED.seguidores, cliques=EXCLUDED.cliques, tempo_medio=EXCLUDED.tempo_medio, conclusao=EXCLUDED.conclusao, observacao=EXCLUDED.observacao`;
  revalidatePath("/admin/metricas");
}
const fmt=(v:unknown)=>v===null||v===undefined?"—":Number(v).toLocaleString("pt-BR",{maximumFractionDigits:2});
const campo="mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-black";
const cel="border-b border-slate-100 px-3 py-3 text-left align-top";
export default async function MetricasPage(){
  if (!await autorizado()) return <AdminLogin/>;
  let rows: {data_coleta:string;inicio:string;fim:string;rede:string;publicacao:string;visualizacoes:string|null;impressoes:string|null;interacoes:string|null;seguidores:string|null;cliques:string|null;tempo_medio:string|null;conclusao:string|null;observacao:string}[]=[];
  let falha=false;
  try {
    await preparar();
    rows=await sql<typeof rows>`SELECT data_coleta::text,inicio::text,fim::text,rede,publicacao,visualizacoes::text,impressoes::text,interacoes::text,seguidores::text,cliques::text,tempo_medio::text,conclusao::text,observacao FROM public.fdp_metricas_sociais ORDER BY data_coleta DESC,rede,publicacao,inicio DESC`;
  } catch {falha=true;}
  return <main className="min-h-screen bg-[#eeeee9] p-6 text-[#151515]"><section className="mx-auto max-w-6xl space-y-6">
    <Link href="/admin" className="text-sm font-semibold text-[#315b92]">← Administração</Link>
    <header className="rounded-xl bg-[#0C192B] p-6 text-white"><p className="text-sm font-bold">ForaDaPauta<span className="text-[#F4C64D]">.org</span></p><h1 className="mt-2 text-3xl font-bold">Métricas</h1><p className="mt-2 text-sm text-white/80">Acompanhamento interno das cinco redes sociais. Marco inicial: 14/12/2026.</p></header>
    <nav className="flex flex-wrap gap-3 text-sm font-semibold text-[#315b92]"><a href="#visao">Visão geral</a><a href="#publicacoes">Publicações e retenção</a><a href="#registro">Novo registro</a><a href="#historico">Histórico</a></nav>
    <section id="visao" className="space-y-3"><h2 className="text-xl font-bold">Marco inicial · 14/12/2026</h2>
      <div className="grid gap-3 md:grid-cols-3"><div className="rounded-xl bg-white p-4"><p>Visualizações contabilizadas</p><strong className="text-3xl">1.725</strong><p className="text-xs text-slate-600">Quatro redes; não são pessoas únicas.</p></div><div className="rounded-xl bg-white p-4"><p>Impressões no X</p><strong className="text-3xl">23</strong><p className="text-xs text-slate-600">Separadas das visualizações.</p></div><div className="rounded-xl bg-white p-4"><p>TikTok e Facebook</p><strong className="text-3xl">95,5%</strong><p className="text-xs text-slate-600">Participação aproximada no subtotal.</p></div></div>
      <div className="overflow-x-auto rounded-xl bg-white"><table className="w-full text-sm"><thead><tr>{["Rede","Período (2026)","Visualizações","Impressões","Outros indicadores","Seguidores atuais"].map(h=><th key={h} className={cel}>{h}</th>)}</tr></thead><tbody>{marco.map(r=><tr key={r.rede}><th className={cel}>{r.rede}</th><td className={cel}>{r.periodo}</td><td className={cel}>{fmt(r.views)}</td><td className={cel}>{fmt(r.imp)}</td><td className={cel}>{r.interacoes}</td><td className={cel}>{r.seguidores}</td></tr>)}</tbody></table></div>
      <p className="text-xs leading-5 text-slate-600">Fonte: painéis consultados em 14/12/2026. Períodos e definições diferentes. Instagram: somente 3 visualizações próprias; 636 atribuídas ao Facebook não são somadas novamente. Facebook: 672 visualizadores e 1 clique no link. X: 1 clique no link. Investimento não verificado.</p>
    </section>
    <section id="publicacoes" className="space-y-3"><h2 className="text-xl font-bold">Publicações e retenção · marco inicial</h2>
      <div className="overflow-x-auto rounded-xl bg-white"><table className="w-full text-sm"><thead><tr>{["Publicação","TikTok","Meta","YouTube","X (impressões)","Duração","Média TikTok","Conclusão TikTok"].map(h=><th key={h} className={cel}>{h}</th>)}</tr></thead><tbody>{publicacoes.map(r=><tr key={r[0]}>{r.map((v,i)=><td key={i} className={cel}>{typeof v==="number"?fmt(v):v??"—"}</td>)}</tr>)}</tbody></table></div>
      <p className="text-xs leading-5 text-slate-600">Meta: publicações cruzadas não separadas nas primeiras linhas; capturas em horários diferentes. TikTok: vídeo sobre insetos com maior abandono no primeiro segundo. YouTube: 26,6% continuaram assistindo; conclusão individual indisponível. Dados não disponíveis são representados por —.</p>
    </section>
    <section id="registro" className="rounded-xl bg-white p-5"><h2 className="text-xl font-bold">Novo registro</h2><p className="mt-2 text-sm text-slate-600">Informe o período exato e deixe campos desconhecidos em branco. Mesmo conjunto de data de coleta, período, rede e publicação substitui o registro anterior. Use períodos equivalentes para comparar evolução.</p>
      {falha?<p className="mt-4 text-sm text-red-800">Histórico temporariamente indisponível. O marco inicial permanece visível.</p>:<form action={salvar} className="mt-4 grid gap-4 md:grid-cols-3">
        <label>Rede<select className={campo} name="rede">{redes.map(r=><option key={r}>{r}</option>)}</select></label>
        <label>Data da coleta<input className={campo} name="coleta" type="date" required/></label>
        <label>Publicação (vazio = rede inteira)<input className={campo} name="publicacao" maxLength={180}/></label>
        <label>Início do período<input className={campo} name="inicio" type="date" required/></label>
        <label>Fim do período<input className={campo} name="fim" type="date" required/></label>
        {[["visualizacoes","Visualizações"],["impressoes","Impressões"],["interacoes","Interações"],["seguidores","Seguidores atuais (rede) ou novos (publicação)"],["cliques","Cliques em links"],["tempo_medio","Tempo médio (segundos)"],["conclusao","Conclusão (%)"]].map(([k,l])=><label key={k}>{l}<input className={campo} name={k} type="number" min="0" max={k==="conclusao"?100:k==="tempo_medio"?86400:1000000000} step={k==="tempo_medio"||k==="conclusao"?"0.01":"1"}/></label>)}
        <label className="md:col-span-3">Fonte e observações<textarea className={campo} name="observacao" maxLength={1000} rows={3}/></label>
        <div className="md:col-span-3"><button className="rounded-lg bg-[#0C192B] px-5 py-3 font-bold text-white">Salvar registro</button></div>
      </form>}
    </section>
    <section id="historico" className="space-y-3"><h2 className="text-xl font-bold">Histórico de novas coletas</h2>{falha?<p>Não foi possível consultar os registros.</p>:!rows.length?<p className="text-sm">Nenhuma coleta adicional registrada. Consulte o marco inicial acima.</p>:<div className="overflow-x-auto rounded-xl bg-white"><table className="w-full text-sm"><thead><tr>{["Coleta / período","Rede / publicação","Visualizações","Impressões","Interações","Seguidores","Cliques","Média (s)","Conclusão (%)","Observações"].map(h=><th key={h} className={cel}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={[r.data_coleta,r.inicio,r.fim,r.rede,r.publicacao].join("|")}><td className={cel}>{r.data_coleta}<br/>{r.inicio} a {r.fim}</td><td className={cel}>{r.rede}<br/>{r.publicacao||"Rede inteira"}</td>{[r.visualizacoes,r.impressoes,r.interacoes,r.seguidores,r.cliques,r.tempo_medio,r.conclusao].map((n,i)=><td key={i} className={cel}>{fmt(n)}</td>)}<td className={cel}>{r.observacao||"—"}</td></tr>)}</tbody></table></div>}</section>
    <p className="text-xs text-slate-600">Primeira versão: coleta manual, sem integração automática com as plataformas ou contratação de serviços.</p>
  </section></main>;
}
