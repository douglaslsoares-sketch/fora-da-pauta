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

type Registro = {data_coleta:string;inicio:string;fim:string;rede:string;publicacao:string;visualizacoes:string|null;impressoes:string|null;interacoes:string|null;seguidores:string|null;cliques:string|null;tempo_medio:string|null;conclusao:string|null;observacao:string};
const campos = [["visualizacoes","Visualizações"],["impressoes","Impressões"],["interacoes","Interações"],["seguidores","Seguidores atuais (rede) ou novos (publicação)"],["cliques","Cliques em links"],["tempo_medio","Tempo médio (segundos)"],["conclusao","Conclusão (%)"]] as const;
const atalhos = [
 ["Facebook","https://business.facebook.com/latest/insights/results"],
 ["Instagram","https://business.facebook.com/latest/insights/results?platform=Instagram"],
 ["YouTube","https://studio.youtube.com/"],
 ["TikTok","https://www.tiktok.com/tiktokstudio/analytics"],
 ["X","https://x.com/foradapautaorg"],
] as const;
const dia=(d:string)=>d.split("-").reverse().join("/");
const dias=(a:string,b:string)=>(Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000;
function serieSemanal(rows:Registro[],rede:string) {
  const periodos=new Map<string,Registro>();
  for(const r of rows) {
    if(r.rede!==rede || r.publicacao || dias(r.inicio,r.fim)!==6) continue;
    const k=r.inicio+"|"+r.fim;
    const anterior=periodos.get(k);
    if(!anterior||r.data_coleta>anterior.data_coleta) periodos.set(k,r);
  }
  return [...periodos.values()].sort((a,b)=>a.inicio.localeCompare(b.inicio));
}
function Evolucao({rows}:{rows:Registro[]}) {
  return <section id="evolucao" className="space-y-3"><h2 className="text-xl font-bold">Evolução semanal</h2><p className="text-sm text-slate-600">Somente registros da rede inteira com sete dias. A coleta mais recente de cada período prevalece. A variação compara semanas consecutivas, sem sobreposição; impressões do X ficam separadas.</p>
    <div className="grid gap-4 lg:grid-cols-2">{redes.map(rede=>{
      const serie=serieSemanal(rows,rede);
      const chave=rede==="X"?"impressoes":"visualizacoes";
      const unidade=rede==="X"?"impressões":"visualizações";
      const ult=serie.at(-1), ant=serie.at(-2);
      const atual=ult?.[chave], anterior=ant?.[chave];
      const comparavel=!!ult&&!!ant&&dias(ant.fim,ult.inicio)===1&&atual!=null&&anterior!=null;
      const variacao=comparavel&&Number(anterior)>0?(Number(atual)/Number(anterior)-1)*100:null;
      const pontos=serie.slice(-8), max=Math.max(1,...pontos.map(r=>Number(r[chave]??0)));
      return <article key={rede} className="rounded-xl bg-white p-5"><h3 className="font-bold">{rede}</h3><p className="mt-2 text-2xl font-bold tabular-nums">{fmt(atual)} <span className="text-sm font-normal">{unidade}</span></p>
      <p className="text-sm text-slate-600">{ult?dia(ult.inicio)+" a "+dia(ult.fim):"Nenhuma coleta semanal."}</p>
      <p className="mt-2 text-sm font-semibold">{variacao!==null?(variacao>0?"+":"")+fmt(variacao)+"% vs. semana anterior":comparavel?"Base anterior zero; variação percentual não calculável.":"Sem duas semanas consecutivas comparáveis."}</p>
      <div className="mt-4 space-y-2">{pontos.map(r=><div key={r.inicio} className="grid grid-cols-[100px_1fr_65px] items-center gap-2 text-xs"><span>{dia(r.inicio).slice(0,5)}–{dia(r.fim).slice(0,5)}</span><div className="h-3 overflow-hidden rounded bg-slate-100"><div className="h-full rounded bg-[#547FAE]" style={{width:(Number(r[chave]??0)/max*100)+"%"}}/></div><span className="text-right tabular-nums">{fmt(r[chave])}</span></div>)}</div>
      </article>;
    })}</div></section>;
}
function EditarRegistro({r}:{r:Registro}) {
 return <details className="min-w-24"><summary className="cursor-pointer font-semibold text-[#315b92]">Editar</summary><form action={salvar} className="mt-3 min-w-64 space-y-2 rounded-lg border border-slate-200 bg-white p-3">
  <input type="hidden" name="rede" value={r.rede}/><input type="hidden" name="coleta" value={r.data_coleta}/><input type="hidden" name="inicio" value={r.inicio}/><input type="hidden" name="fim" value={r.fim}/><input type="hidden" name="publicacao" value={r.publicacao}/>
  {campos.map(([k,l])=><label key={k} className="block">{l}<input className={campo} name={k} defaultValue={r[k]??""} type="number" min="0" max={k==="conclusao"?100:k==="tempo_medio"?86400:1000000000} step={k==="tempo_medio"||k==="conclusao"?"0.01":"1"}/></label>)}
  <label className="block">Observações<textarea className={campo} name="observacao" defaultValue={r.observacao} maxLength={1000} rows={3}/></label>
  <button className="rounded bg-[#0C192B] px-3 py-2 font-bold text-white">Salvar correção</button>
  <p className="text-xs text-slate-600">Corrige valores sem alterar a rede, o período ou a publicação.</p>
 </form></details>;
}

export default async function MetricasPage(){
  if (!await autorizado()) return <AdminLogin/>;
  let rows: Registro[]=[];
  let falha=false;
  try {
    await preparar();
    rows=await sql<typeof rows>`SELECT data_coleta::text,inicio::text,fim::text,rede,publicacao,visualizacoes::text,impressoes::text,interacoes::text,seguidores::text,cliques::text,tempo_medio::text,conclusao::text,observacao FROM public.fdp_metricas_sociais ORDER BY data_coleta DESC,rede,publicacao,inicio DESC`;
  } catch {falha=true;}
  return <main className="min-h-screen bg-[#eeeee9] p-6 text-[#151515]"><section className="mx-auto max-w-6xl space-y-6">
    <Link href="/admin" className="text-sm font-semibold text-[#315b92]">← Administração</Link>
    <header className="rounded-xl bg-[#0C192B] p-6 text-white"><p className="text-sm font-bold">ForaDaPauta<span className="text-[#F4C64D]">.org</span></p><h1 className="mt-2 text-3xl font-bold">Métricas</h1><p className="mt-2 text-sm text-white/80">Acompanhamento interno das cinco redes sociais. Marco inicial: 14/12/2026.</p></header>
    <nav className="flex flex-wrap gap-3 text-sm font-semibold text-[#315b92]"><a href="#visao">Visão geral</a><a href="#publicacoes">Publicações e retenção</a><a href="#evolucao">Evolução semanal</a><a href="#registro">Novo registro</a><a href="#historico">Histórico</a></nav>
    <section className="rounded-xl bg-white p-5"><h2 className="font-bold">Coletar métricas</h2><p className="mt-1 text-sm text-slate-600">Abra os painéis nas contas do Fora da Pauta. Os atalhos abrem em nova guia.</p><div className="mt-3 flex flex-wrap gap-2">{atalhos.map(([nome,url])=><a key={nome} href={url} target="_blank" rel="noopener noreferrer" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-[#315b92] hover:bg-slate-50">{nome} ↗</a>)}</div></section>
    <section id="visao" className="space-y-3"><h2 className="text-xl font-bold">Marco inicial · 14/12/2026</h2>
      <div className="grid gap-3 md:grid-cols-3"><div className="rounded-xl bg-white p-4"><p>Visualizações contabilizadas</p><strong className="text-3xl">1.725</strong><p className="text-xs text-slate-600">Quatro redes; não são pessoas únicas.</p></div><div className="rounded-xl bg-white p-4"><p>Impressões no X</p><strong className="text-3xl">23</strong><p className="text-xs text-slate-600">Separadas das visualizações.</p></div><div className="rounded-xl bg-white p-4"><p>TikTok e Facebook</p><strong className="text-3xl">95,5%</strong><p className="text-xs text-slate-600">Participação aproximada no subtotal.</p></div></div>
      <div className="overflow-x-auto rounded-xl bg-white"><table className="w-full text-sm"><thead><tr>{["Rede","Período (2026)","Visualizações","Impressões","Outros indicadores","Seguidores atuais"].map(h=><th key={h} className={cel}>{h}</th>)}</tr></thead><tbody>{marco.map(r=><tr key={r.rede}><th className={cel}>{r.rede}</th><td className={cel}>{r.periodo}</td><td className={cel}>{fmt(r.views)}</td><td className={cel}>{fmt(r.imp)}</td><td className={cel}>{r.interacoes}</td><td className={cel}>{r.seguidores}</td></tr>)}</tbody></table></div>
      <p className="text-xs leading-5 text-slate-600">Fonte: painéis consultados em 14/12/2026. Períodos e definições diferentes. Instagram: somente 3 visualizações próprias; 636 atribuídas ao Facebook não são somadas novamente. Facebook: 672 visualizadores e 1 clique no link. X: 1 clique no link. Investimento não verificado.</p>
    </section>
    <section id="publicacoes" className="space-y-3"><h2 className="text-xl font-bold">Publicações e retenção · marco inicial</h2>
      <div className="overflow-x-auto rounded-xl bg-white"><table className="w-full text-sm"><thead><tr>{["Publicação","TikTok","Meta","YouTube","X (impressões)","Duração","Média TikTok","Conclusão TikTok"].map(h=><th key={h} className={cel}>{h}</th>)}</tr></thead><tbody>{publicacoes.map(r=><tr key={r[0]}>{r.map((v,i)=><td key={i} className={cel}>{typeof v==="number"?fmt(v):v??"—"}</td>)}</tr>)}</tbody></table></div>
      <p className="text-xs leading-5 text-slate-600">Meta: publicações cruzadas não separadas nas primeiras linhas; capturas em horários diferentes. TikTok: vídeo sobre insetos com maior abandono no primeiro segundo. YouTube: 26,6% continuaram assistindo; conclusão individual indisponível. Dados não disponíveis são representados por —.</p>
    </section>
    {!falha&&<Evolucao rows={rows}/>}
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
    <section id="historico" className="space-y-3"><h2 className="text-xl font-bold">Histórico de novas coletas</h2>{falha?<p>Não foi possível consultar os registros.</p>:!rows.length?<p className="text-sm">Nenhuma coleta adicional registrada. Consulte o marco inicial acima.</p>:<div className="overflow-x-auto rounded-xl bg-white"><table className="w-full text-sm"><thead><tr>{["Coleta / período","Rede / publicação","Visualizações","Impressões","Interações","Seguidores","Cliques","Média (s)","Conclusão (%)","Observações","Ações"].map(h=><th key={h} className={cel}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={[r.data_coleta,r.inicio,r.fim,r.rede,r.publicacao].join("|")}><td className={cel}>{dia(r.data_coleta)}<br/>{dia(r.inicio)} a {dia(r.fim)}</td><td className={cel}>{r.rede}<br/>{r.publicacao||"Rede inteira"}</td>{[r.visualizacoes,r.impressoes,r.interacoes,r.seguidores,r.cliques,r.tempo_medio,r.conclusao].map((n,i)=><td key={i} className={cel}>{fmt(n)}</td>)}<td className={cel}>{r.observacao||"—"}</td><td className={cel}><EditarRegistro r={r}/></td></tr>)}</tbody></table></div>}</section>
    <p className="text-xs text-slate-600">Coleta manual, sem integração automática com as plataformas ou contratação de serviços.</p>
  </section></main>;
}
