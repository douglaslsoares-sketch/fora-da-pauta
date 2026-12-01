import Link from "next/link";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {sql} from "@/lib/interesses/db";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
export const dynamic="force-dynamic";
export const metadata={title:"Novelas | Administração",robots:{index:false,follow:false}};
const base="/admin/novelas";
const novela="brasil-uma-novela-da-vida-real";
type Capitulo={numero:number;titulo:string;roteiro:string;fontes:string;notas:string;versao:string};
const iniciais:Capitulo[]=[
{numero:1,titulo:"Afinal, quem está aumentando a dívida?",versao:"",fontes:"https://www.bcb.gov.br/estatisticas/estatisticasfiscais",notas:"Ambiente: cozinha, rádio ligado, café sendo servido. Trilha de encerramento.",roteiro:`RÁDIO: O mercado financeiro manifesta preocupação com o crescimento da dívida pública e cobra do governo medidas para conter os gastos.

MARIA: João, você ouviu isso?
JOÃO: Ouvi. É sempre a mesma história. O governo precisa gastar menos.
MARIA: Mas gastar menos com o quê?
JOÃO: Ah, Maria... Isso eu não sei.
MARIA: Engraçado. Todo mundo fala que a dívida está aumentando, mas ninguém explica direito por quê.
JOÃO: Deve ser porque o governo gasta mais do que arrecada.
MARIA: Só por isso?

[Breve silêncio]

NARRADORA: Existe uma diferença entre as despesas primárias do governo e as despesas com juros da dívida pública. O próprio Banco Central apresenta essas informações separadamente. Os juros também podem contribuir para o crescimento da dívida, mesmo quando o governo arrecada mais do que gasta nas despesas primárias.

MARIA: Então, quando falam em cortar gastos, estão falando também dos juros?
JOÃO: Boa pergunta. Nunca ouvi explicarem isso direito.
MARIA: E quanto nós pagamos de juros? Para quem vai esse dinheiro?

[Trilha de encerramento]

NARRADORA: Para onde vai esse dinheiro? É o que vamos conhecer no próximo capítulo de Brasil — Uma novela da vida real.
Uma produção ForaDaPauta.org.`},
{numero:2,titulo:"Para onde vai esse dinheiro?",versao:"",fontes:"https://www.tesourotransparente.gov.br/temas/divida-publica-federal/material-didatico-sobre-a-divida-publica",notas:"Maria e João conversam à mesa. Trilha de encerramento.",roteiro:`MARIA: João, fiquei pensando naquela nossa conversa de ontem.
JOÃO: Sobre a dívida?
MARIA: É. Se o governo paga juros, alguém recebe, não é?
JOÃO: Claro. Quem emprestou o dinheiro.
MARIA: Mas quem empresta dinheiro para o governo brasileiro?

NARRADORA: O governo federal obtém recursos, entre outras formas, pela emissão de títulos públicos. Quem compra esses títulos adquire o direito de receber uma remuneração, conforme as condições estabelecidas. Entre os detentores desses títulos estão bancos, fundos de investimento, fundos de previdência, seguradoras, investidores estrangeiros e pessoas físicas.

MARIA: Então existem pessoas que recebem dinheiro por meio dos juros da dívida pública?
JOÃO: Sim. Inclusive pequenos investidores podem comprar títulos do governo.
MARIA: Mas será que todo mundo recebe na mesma proporção?
JOÃO: Não. Depende de quanto cada um investe e das condições do título.
MARIA: Então seria importante saber quem são os maiores detentores dessa dívida, não acha?

[Breve silêncio]

MARIA: E tem outra coisa que eu gostaria de saber.
JOÃO: O quê?
MARIA: Quem estabelece esses juros que nós pagamos?

[Trilha de encerramento]

NARRADORA: Quem decide quanto vamos pagar? Não perca o próximo capítulo de Brasil — Uma novela da vida real.
Uma produção ForaDaPauta.org.`},
{numero:3,titulo:"Quem decide quanto vamos pagar?",versao:"",fontes:"https://www.bcb.gov.br/controleinflacao/copom",notas:"Rádio transmitindo notícias econômicas. Trilha de encerramento.",roteiro:`RÁDIO: O mercado financeiro aguarda a próxima decisão do Banco Central sobre a taxa Selic.

MARIA: Olha aí, João. De novo esse negócio de mercado financeiro.
JOÃO: Agora estão falando da taxa de juros.
MARIA: E quem decide essa taxa?

NARRADORA: A meta da taxa básica de juros da economia brasileira, conhecida como Selic, é estabelecida pelo Comitê de Política Monetária do Banco Central, o Copom. O comitê é formado pelo presidente e pelos diretores do Banco Central. Uma das finalidades da política monetária é controlar a inflação. A Selic influencia o custo do crédito e também o custo de parte da dívida pública. Outros títulos possuem condições diferentes, como taxas prefixadas ou remuneração vinculada à inflação.

MARIA: Então uma decisão tomada pelo Banco Central pode aumentar ou diminuir o custo da dívida pública?
JOÃO: Pode, sim.
MARIA: E essas decisões também afetam o financiamento da casa, as prestações, os empréstimos...
JOÃO: Afetam muita coisa.
MARIA: Mas, João, quando os juros aumentam, quem tem dinheiro aplicado em determinados títulos pode receber mais. E quem precisa tomar dinheiro emprestado pode acabar pagando mais.
JOÃO: É verdade.
MARIA: Então uma mesma decisão pode produzir consequências diferentes para cada pessoa.

[Pausa]

MARIA: Será que estamos prestando atenção suficiente nessas decisões?

[Trilha de encerramento]

NARRADORA: Brasil — Uma novela da vida real. Uma história da qual todos nós fazemos parte.
Uma produção ForaDaPauta.org.`}
];
async function autorizar(){if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))redirect("/admin");}
async function prepararTabela(){await sql`CREATE TABLE IF NOT EXISTS public.admin_novelas_capitulos(
novela text NOT NULL, numero integer NOT NULL CHECK(numero BETWEEN 1 AND 9999),
titulo text NOT NULL, roteiro text NOT NULL, fontes text NOT NULL DEFAULT '', notas text NOT NULL DEFAULT '',
updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(novela,numero))`;}
async function salvar(form:FormData){
"use server";
await autorizar();
const numero=Number(form.get("numero"));
const campo=(nome:string)=>{const v=form.get(nome);return typeof v==="string"?v.trim():"";};
const titulo=campo("titulo"),roteiro=campo("roteiro"),fontes=campo("fontes"),notas=campo("notas"),versao=campo("versao");
if(!Number.isInteger(numero)||numero<1||numero>9999||!titulo||titulo.length>200||!roteiro||roteiro.length>100000||fontes.length>20000||notas.length>20000)redirect(base+"?aviso=invalido");
let aviso="salvo";
try{
await prepararTabela();
const resultado=await sql`INSERT INTO public.admin_novelas_capitulos(novela,numero,titulo,roteiro,fontes,notas)
VALUES(${novela},${numero},${titulo},${roteiro},${fontes},${notas})
ON CONFLICT(novela,numero) DO UPDATE SET titulo=excluded.titulo,roteiro=excluded.roteiro,fontes=excluded.fontes,notas=excluded.notas,updated_at=now()
WHERE admin_novelas_capitulos.updated_at::text=${versao} RETURNING numero`;
if(!resultado.length)aviso="conflito";
}catch{aviso="erro";}
redirect(base+"?aviso="+aviso+"#capitulo-"+numero);
}
const campoCss="mt-2 block w-full rounded-lg border border-black/20 p-3 font-normal";
function Editor({capitulo,novo=false}:{capitulo:Capitulo;novo?:boolean}){
return <details id={"capitulo-"+capitulo.numero} className="rounded-xl border border-black/10 bg-white p-5">
<summary className="cursor-pointer font-semibold">{novo?"Novo capítulo":"Capítulo "+String(capitulo.numero).padStart(2,"0")+" — "+capitulo.titulo}<span className="ml-3 text-xs font-normal text-black/55">{novo?"":capitulo.versao?"Rascunho salvo":"Roteiro inicial — não salvo"}</span></summary>
<form action={salvar} className="mt-5 space-y-4">
<input type="hidden" name="numero" value={capitulo.numero}/><input type="hidden" name="versao" value={capitulo.versao}/>
<label className="block text-sm font-semibold">Título<input name="titulo" defaultValue={capitulo.titulo} required maxLength={200} className={campoCss}/></label>
<label className="block text-sm font-semibold">Roteiro e diálogos<textarea name="roteiro" defaultValue={capitulo.roteiro} required maxLength={100000} rows={18} className={campoCss+" leading-7"}/></label>
<label className="block text-sm font-semibold">Fontes e referências<textarea name="fontes" defaultValue={capitulo.fontes} maxLength={20000} rows={3} className={campoCss}/></label>
<label className="block text-sm font-semibold">Notas de produção, vozes, trilha e efeitos<textarea name="notas" defaultValue={capitulo.notas} maxLength={20000} rows={4} className={campoCss}/></label>
<button type="submit" className="rounded-lg bg-[#0E1A29] px-5 py-3 font-bold text-white">Salvar rascunho</button>
</form></details>;
}
export default async function Page({searchParams}:{searchParams:Promise<{aviso?:string}>}){
await autorizar();
const {aviso}=await searchParams;
let salvos:Capitulo[]=[];
let indisponivel=false;
try{await prepararTabela();salvos=await sql<Capitulo[]>`SELECT numero,titulo,roteiro,fontes,notas,updated_at::text AS versao FROM public.admin_novelas_capitulos WHERE novela=${novela} ORDER BY numero`;}catch{indisponivel=true;}
const capitulos=[...iniciais.filter(i=>!salvos.some(s=>s.numero===i.numero)),...salvos].sort((a,b)=>a.numero-b.numero);
const proximo=Math.max(0,...capitulos.map(c=>c.numero))+1;
const mensagens:Record<string,string>={salvo:"Rascunho salvo no banco de dados. Nada foi publicado.",invalido:"Revise os campos obrigatórios e os limites de tamanho.",conflito:"O capítulo foi alterado em outra sessão. Abra novamente antes de salvar.",erro:"Não foi possível salvar o rascunho."};
return <main className="min-h-screen bg-[#eeeee9] px-8 py-10 text-[#151515]"><section className="mx-auto max-w-5xl"><h1 className="text-3xl font-bold">Novelas</h1><header className="mt-6 rounded-xl bg-[#0E1A29] p-6 text-white"><p className="text-xs font-semibold uppercase tracking-widest text-[#F4C64D]">Produção de radionovela</p><h2 className="mt-2 text-2xl font-bold">Brasil — Uma novela da vida real</h2><p className="mt-2 text-sm text-slate-200">Personagens: Maria, João e narradora. Voz de rádio quando prevista no roteiro.</p></header><p className="mt-5 text-sm text-black/65">Área privada para escrever, revisar e salvar capítulos. A geração de áudio e a publicação ainda não estão habilitadas.</p>{aviso&&mensagens[aviso]&&<p role="status" className="mt-4 rounded-lg border bg-white p-4 font-semibold">{mensagens[aviso]}</p>}{indisponivel?<p role="alert" className="mt-5 rounded-lg border bg-white p-4">Banco de rascunhos indisponível. Recarregue a página antes de editar.</p>:<div className="mt-6 space-y-3"><h3 className="text-xl font-bold">Capítulos</h3>{capitulos.map(c=><Editor key={c.numero+":"+c.versao} capitulo={c}/>)}{proximo<=9999&&<Editor novo capitulo={{numero:proximo,titulo:"",roteiro:"",fontes:"",notas:"",versao:""}}/>}</div>}<Link href="/admin" className="mt-8 inline-block rounded-lg bg-[#0E1A29] px-5 py-3 font-semibold text-white">× Fechar</Link></section></main>;
}
