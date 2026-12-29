import Link from "next/link";
import ContrapontoAudio from "@/components/ContrapontoAudio";
import {redirect} from "next/navigation";
import {after} from "next/server";
import {prepararAvisos,registrarPublicacao,processarAvisos} from "@/lib/avisos/publicacoes";
import {avisoPublicacao} from "@/lib/avisos/modelo";
import {sql} from "@/lib/interesses/db";
import {autorizarEditorial,prepararEditorial,campo,uuid,type Contraponto} from "@/lib/adminEditorial";
import {prepararPublicacaoContraponto} from "@/lib/contrapontoPublicacao";
export const dynamic="force-dynamic";
export const maxDuration=60;
export const metadata={title:"Mentira! | Administração",robots:{index:false,follow:false}};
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
const id=campo(f,"id"),versao=campo(f,"versao"),titulo=campo(f,"titulo"),principal=campo(f,"principal"),declaracao=campo(f,"declaracao"),documento=campo(f,"documento"),contraponto=campo(f,"contraponto"),conclusao=campo(f,"conclusao"),fontes=campo(f,"fontes"),pessoas=campo(f,"pessoas"),pendencias=campo(f,"pendencias"),estado=campo(f,"estado");
if(!uuid(id)||!titulo||titulo.length>250||principal.length>4000||[declaracao,documento,contraponto,conclusao,fontes,pessoas,pendencias].some(v=>v.length>30000)||!estados.includes(estado))redirect(base+"?aviso=invalido");
if(estado==="Revisado"&&(!principal||!declaracao||!documento||!fontes||pendencias))redirect(base+"?aviso=pendente");
let aviso="salvo";
try{await prepararEditorial();const rows=await sql`UPDATE public.admin_contrapontos SET titulo=${titulo},principal=${principal},declaracao=${declaracao},documento=${documento},contraponto=${contraponto},conclusao=${conclusao},fontes=${fontes},pessoas=${pessoas},pendencias=${pendencias},estado=${estado},updated_at=now() WHERE id=${id}::uuid AND estado<>'Publicado' AND updated_at::text=${versao} RETURNING id`;if(!rows.length)aviso="conflito";}catch{aviso="erro";}
redirect(base+"?aviso="+aviso);
}

async function carregarTexto(f:FormData){
"use server";
await autorizarEditorial();
const id=campo(f,"id"),versao=campo(f,"versao");if(!uuid(id))redirect(base+"?aviso=invalido");
const d={"declaracao":"Nos últimos dias, publicações nas redes sociais passaram a afirmar que o governo Lula pretende substituir a carne por insetos na alimentação dos brasileiros.\n\nEm vídeo divulgado no dia 1º de dezembro, a deputada federal Bia Kicis (PL-DF) afirmou que Lula quer que as pessoas comam insetos. A parlamentar chegou a sugerir que gafanhotos poderiam fazer parte do lanche das crianças.\n\nO deputado federal Mario Frias (PL-SP) também afirmou que quem esperava picanha teria de se contentar com insetos e vegetais.\n\nMas o que realmente diz o documento utilizado para sustentar essas declarações?","documento":"O Plano Clima realmente menciona insetos comestíveis.\n\nO documento prevê o incentivo à produção de diferentes fontes de proteína na agricultura familiar, entre elas:\n\n- Feijão, soja e lentilha;\n- Oleaginosas;\n- Cogumelos comestíveis;\n- Insetos comestíveis;\n- Produtos da pesca artesanal;\n- Aves e peixes.\n\nA proposta estabelece uma meta de apoio a 720 empreendimentos da agricultura familiar que trabalhem com essas diferentes fontes de proteína, e não exclusivamente com insetos.\n\nO documento também prevê iniciativas para incluir proteínas alternativas em programas públicos de aquisição de alimentos, respeitando as normas sanitárias. Entretanto, não determina que insetos sejam servidos na merenda escolar.","contraponto":"Em resposta à repercussão, a Secretaria de Comunicação Social da Presidência da República esclareceu que a proposta busca diversificar a produção e ampliar as oportunidades de renda na agricultura familiar, sem estabelecer orientações sobre a alimentação da população.\n\nÉ legítimo questionar se o governo deveria investir recursos públicos na produção de insetos comestíveis.\n\nMas incentivar a produção de um alimento é uma coisa. Afirmar que o governo pretende substituir a carne consumida pelos brasileiros é outra, completamente diferente.","conclusao":"A menção aos insetos no Plano Clima é verdadeira. A afirmação de que o governo pretende substituir a carne por insetos na alimentação dos brasileiros não encontra respaldo no documento consultado.\n\nUma informação verdadeira, quando apresentada de maneira incompleta ou fora de contexto, pode levar a uma conclusão falsa.\n\nPor isso, antes de compartilhar uma informação, vale a pena conhecer sua origem e conferir o que ela realmente diz.","fontes":"https://www.gov.br/mma/pt-br/composicao/smc/plano-clima/arquivos/arquivos-plano-clima-mitigacao/psm-agricultura-e-pecuaria-documento-na-integra.pdf#page=152\nhttps://www.metropoles.com/distrito-federal/projeto-nefasto-diz-bia-kicis-sobre-mencao-de-insetos-no-plano-do-clima\nhttps://www.metropoles.com/brasil/alvo-da-oposicao-entenda-o-plano-clima-que-cita-insetos-comestiveis","pessoas":"Bia Kicis e Mario Frias — conferir declarações originais. Nikolas Ferreira — atribuição pendente, não incluído no texto.","pendencias":"Conferir versão consolidada do Plano Clima e meta de 720 empreendimentos; localizar declarações originais de Bia Kicis e Mario Frias; confirmar esclarecimento oficial. Não atribuir declaração a Nikolas sem comprovação."};
let aviso="salvo";try{const rows=await sql`UPDATE public.admin_contrapontos SET declaracao=${d.declaracao},documento=${d.documento},contraponto=${d.contraponto},conclusao=${d.conclusao},fontes=${d.fontes},pessoas=${d.pessoas},pendencias=${d.pendencias},estado='Em revisão',updated_at=now() WHERE id=${id}::uuid AND pauta_id='20261202-0000-4000-8000-000000000007'::uuid AND estado='Rascunho' AND updated_at::text=${versao} RETURNING id`;if(!rows.length)aviso="conflito";}catch{aviso="erro";}redirect(base+"?aviso="+aviso+"&pauta=20261202-0000-4000-8000-000000000007");
}
async function publicar(f:FormData){
"use server";
await autorizarEditorial();
const id=campo(f,"id"),versao=campo(f,"versao");
if(!uuid(id)||campo(f,"confirmacao")!=="PUBLICAR")redirect(base+"?aviso=invalido");
let aviso="publicado";
try{
await prepararEditorial();await prepararPublicacaoContraponto();
const enviarAvisos=process.env.VERCEL_ENV==="production";if(enviarAvisos)await prepararAvisos();
const ok=await sql.begin(async tx=>{
const [p]=await tx<{estado:string;versao:string}[]>`SELECT estado,updated_at::text AS versao FROM public.admin_contrapontos WHERE id=${id}::uuid FOR UPDATE`;
if(!p||p.estado!=="Revisado"||p.versao!==versao)return false;
const rows=await tx`INSERT INTO public.contrapontos_publicados(id,titulo,principal,declaracao,documento,contraponto,conclusao,fontes,audio) SELECT p.id,p.titulo,p.principal,p.declaracao,p.documento,'','',p.fontes,a.audio FROM public.admin_contrapontos p JOIN public.admin_contraponto_audio a ON a.contraponto_id=p.id WHERE p.id=${id}::uuid AND p.estado='Revisado' AND length(trim(p.principal))>0 AND length(trim(p.declaracao))>0 AND length(trim(p.documento))>0 AND length(trim(p.fontes))>0 AND trim(p.pendencias)='' AND a.texto_hash=md5(jsonb_build_array('mentira-v2',p.titulo,p.principal)::text) AND substring(a.audio from 1 for 4)<>decode('52494646','hex') ON CONFLICT(id) DO NOTHING RETURNING id,titulo`;
if(!rows.length)return false;
await tx`UPDATE public.admin_contrapontos SET estado='Publicado',updated_at=now() WHERE id=${id}::uuid`;
if(enviarAvisos)await registrarPublicacao(tx,avisoPublicacao("mentira",id,String(rows[0].titulo)));
return true;
});
if(!ok)aviso="bloqueado";
else if(enviarAvisos)after(async()=>{try{await processarAvisos()}catch{console.error("Fila de avisos aguardando nova tentativa.");}});
}catch{aviso="erro";}
redirect(base+"?aviso="+aviso);
}

async function carregarApurado(f:FormData){
"use server";
await autorizarEditorial();
const id=campo(f,"id"),versao=campo(f,"versao");if(!uuid(id))redirect(base+"?aviso=invalido");
const d={"principal":"É mentira que o Plano Clima do governo Lula determina a troca da carne por insetos.\n\nO documento incentiva a produção de diferentes alimentos na agricultura familiar, como feijão, cogumelos, aves, peixes e também insetos comestíveis.\n\nEle prevê apoiar 720 empreendimentos que trabalham com essas diferentes fontes de proteína até 2030. Não determina que os brasileiros deixem de comer carne, nem que insetos sejam servidos na merenda escolar.\n\nPodemos discutir se o governo deve investir nessa atividade. Mas incentivar a produção de um alimento não é o mesmo que determinar sua substituição por outro.","declaracao":"Em 1º de dezembro de 2026, o Metrópoles noticiou um vídeo da deputada federal Bia Kicis (PL-DF) criticando o Plano Clima e atribuindo a ele uma proposta de troca da proteína animal por insetos.\n\nEm 4 de dezembro, na Câmara dos Deputados, ela voltou a atribuir ao plano a substituição da carne por insetos. Ao tratar da merenda escolar, esclareceu que se tratava de uma previsão sua, e não de algo expressamente escrito no documento. O registro taquigráfico da sessão está disponível nas fontes.\n\nA checagem examina a alegação factual sobre o conteúdo do plano, não a intenção pessoal da parlamentar nem a previsão de acontecimentos futuros.","documento":"Na versão aprovada em 2026 do Plano Setorial de Agricultura e Pecuária, ação AGR.E.18 (páginas impressas 119 e 120, páginas 122 e 123 do PDF), o objetivo é ampliar a produção de alimentos com diferentes fontes de proteína na agricultura familiar. A meta é apoiar 720 empreendimentos até 2030, incluindo atividades com vegetais, cogumelos, insetos, aves e peixes. O texto também prevê articulação com compras públicas e menciona normas de alimentação escolar e de controle sanitário; não estabelece cardápio escolar com insetos.\n\nOutro documento do Plano Clima, sobre segurança alimentar e nutricional, discute o consumo excessivo de carne vermelha e cita uma referência científica de 28 gramas diárias (página 19). Essa referência não constitui limite obrigatório de consumo.\n\nEm checagem de 7 de dezembro de 2026, a Reuters publicou a resposta do Ministério do Meio Ambiente negando que o plano recomende substituir carne por insetos. A versão anterior, de consulta pública, não deve ser confundida com a aprovada: a meta de 720 empreendimentos passou de 2035 para 2030.","fontes":"https://www.gov.br/mma/pt-br/centrais-de-conteudo/publicacoes/mudanca-do-clima/plano-setorial-agricultura-pecuaria.pdf#page=122\nhttps://www.gov.br/mma/pt-br/centrais-de-conteudo/publicacoes/mudanca-do-clima/planosetorial-seguranca-alimentar-nutricional.pdf#page=19\nhttps://escriba.camara.leg.br/escriba-servicosweb/html/85651\nhttps://www.metropoles.com/distrito-federal/projeto-nefasto-diz-bia-kicis-sobre-mencao-de-insetos-no-plano-do-clima\nhttps://www.reuters.com/fact-check/portugues/7AE5DFQP5VKLXL4B2GRXDHMQMQ-2026-12-07/","pessoas":"Bia Kicis — pronunciamento de 04/12/2026 documentado na Câmara; vínculo ao histórico ainda não realizado. Outras atribuições não utilizadas nesta versão.","pendencias":"Conferência editorial final da versão apurada de 08/12/2026 e da prévia antes de marcar como Revisado."};
let aviso="salvo";try{await prepararEditorial();const rows=await sql`UPDATE public.admin_contrapontos SET principal=${d.principal},declaracao=${d.declaracao},documento=${d.documento},fontes=${d.fontes},pessoas=${d.pessoas},pendencias=${d.pendencias},estado='Em revisão',updated_at=now() WHERE id=${id}::uuid AND pauta_id='20261202-0000-4000-8000-000000000007'::uuid AND estado<>'Publicado' AND updated_at::text=${versao} RETURNING id`;if(!rows.length)aviso="conflito";}catch{aviso="erro";}redirect(base+"?aviso="+aviso+"&pauta=20261202-0000-4000-8000-000000000007");
}
const input="mt-2 block w-full rounded-lg border border-black/20 bg-white p-3 font-normal leading-6";
const button="rounded-lg bg-[#0C192B] px-4 py-3 font-semibold text-white";
const campos=[["declaracao","Como surgiu a mentira?"],["documento","O que é fato?"],["contraponto","Contexto complementar (pesquisa)"],["conclusao","Conclusão anterior (pesquisa)"],["fontes","Fontes e referências"],["pessoas","Pessoas e declarações a vincular"],["pendencias","Verificações pendentes"]] as const;
function Editor({p,aberto}:{p:Contraponto;aberto:boolean}){
if(p.estado==="Publicado")return <div className="rounded-xl border bg-white p-5"><p className="font-semibold">{p.titulo}</p><p className="mt-2 text-sm text-green-800">Publicado</p><Link href={"/mentira/"+p.id} className="mt-3 inline-block underline">Abrir publicação</Link></div>;
return <details open={aberto||undefined} className="rounded-xl border border-black/10 bg-white p-5"><summary className="cursor-pointer font-semibold">{p.titulo}<span className="ml-3 text-xs font-normal text-black/55">{p.estado}</span></summary>
<form action={salvar} className="mt-5 space-y-4"><input type="hidden" name="id" value={p.id}/><input type="hidden" name="versao" value={p.versao}/><label className="block text-sm font-semibold">Título<input name="titulo" required maxLength={250} defaultValue={p.titulo} className={input}/></label>
<label className="block text-sm font-semibold">Texto principal — começa pelo desmentido, é o único texto narrado<textarea name="principal" rows={7} maxLength={4000} defaultValue={p.principal} className={input}/></label>
{campos.map(([n,t])=><label key={n} className="block text-sm font-semibold">{t}<textarea name={n} rows={n==="pessoas"?2:4} maxLength={30000} defaultValue={p[n]} className={input}/></label>)}
<label className="block text-sm font-semibold">Situação<select name="estado" defaultValue={p.estado} className={input}>{estados.map(e=><option key={e}>{e}</option>)}</select></label>
<p className="text-xs leading-5 text-black/60">Revisado significa somente revisão interna. Para marcar como revisado, complete o texto e as fontes e resolva as pendências. Pessoas citadas são anotações de trabalho, não registros públicos nem vínculos confirmados.</p>
<button className={button}>Salvar rascunho</button> <Link href="/admin/pautas" className="ml-2 text-sm underline">Consultar pauta de origem</Link>
</form>{p.pauta_id==="20261202-0000-4000-8000-000000000007"&&p.estado==="Rascunho"&&<form action={carregarTexto} className="mt-4"><input type="hidden" name="id" value={p.id}/><input type="hidden" name="versao" value={p.versao}/><button className="rounded-lg border px-4 py-3 font-semibold">Carregar texto conferido (substitui o rascunho)</button></form>}{p.pauta_id==="20261202-0000-4000-8000-000000000007"&&p.estado!=="Publicado"&&!p.fontes.includes("plano-setorial-agricultura-pecuaria.pdf#page=122")&&<form action={carregarApurado} className="mt-4 space-y-2 rounded-lg border p-4"><input type="hidden" name="id" value={p.id}/><input type="hidden" name="versao" value={p.versao}/><p className="text-sm">Versão apurada em 08/12: documento definitivo de 2026 e pronunciamento na Câmara. Substitui os campos principais, fontes e pendências deste rascunho, sem publicar ou gerar áudio.</p><button className={button}>Carregar versão apurada de 08/12</button></form>}<ContrapontoAudio id={p.id} versao={p.versao}/>{p.estado==="Revisado"&&<form action={publicar} className="mt-4 space-y-3 rounded-xl border border-black/15 p-4"><h3 className="font-bold">Publicar versão revisada</h3><p className="text-sm">Confira a prévia e o áudio. A publicação ficará disponível ao público e será avisada aos inscritos do canal próprio. Digite PUBLICAR para confirmar.</p><input type="hidden" name="id" value={p.id}/><input type="hidden" name="versao" value={p.versao}/><label className="block text-sm">Confirmação<input name="confirmacao" required pattern="PUBLICAR" autoComplete="off" className={input}/></label><button className={button}>Publicar</button></form>}</details>;
}
export default async function Page({searchParams}:{searchParams:Promise<{aviso?:string;pauta?:string}>}){
await autorizarEditorial();const {aviso,pauta}=await searchParams;
let itens:Contraponto[]=[],pautas:{id:string;titulo:string}[]=[],falha=false;
try{await prepararEditorial();itens=await sql<Contraponto[]>`SELECT id::text,pauta_id::text,titulo,COALESCE(principal,'') AS principal,declaracao,documento,contraponto,conclusao,fontes,pessoas,pendencias,estado,updated_at::text AS versao FROM public.admin_contrapontos ORDER BY updated_at DESC,titulo`;pautas=await sql<{id:string;titulo:string}[]>`SELECT p.id::text,p.titulo FROM public.admin_pautas p WHERE NOT EXISTS(SELECT 1 FROM public.admin_contrapontos c WHERE c.pauta_id=p.id) ORDER BY p.titulo`;}catch{falha=true;}
const mensagens:Record<string,string>={publicado:"Publicação disponível no acervo.",bloqueado:"Publicação bloqueada: confira revisão, pendências, fontes e áudio atualizado.",salvo:"Rascunho salvo.",criado:"Rascunho criado.",existente:"Esta pauta já possui rascunho ou não foi localizada.",invalido:"Confira os campos.",pendente:"Complete os campos e resolva as verificações pendentes antes de marcar como revisado.",erro:"Não foi possível concluir a operação.",conflito:"Outra sessão alterou o rascunho. Confira a versão atual."};
return <main className="min-h-screen bg-[#eeeee9] px-5 py-10 text-[#151515] sm:px-8"><section className="mx-auto max-w-5xl space-y-5">
<div className="rounded-xl bg-[#0C192B] p-6 text-white"><h1 className="text-3xl font-bold">Mentira<span className="text-[#EF4444]">!</span></h1><p className="mt-2 text-white/80">Aqui a mentira não se cria.</p><p className="mt-4 text-sm text-white/70">Estúdio editorial privado · ForaDaPauta<span className="text-[#F4C64D]">.org</span></p></div>
<p className="text-sm leading-6 text-black/65">Comece pela conclusão, em linguagem simples. Reserve esta iniciativa para alegações comprovadamente falsas; não atribua intenção sem evidências. Guarde as declarações originais e os documentos nos blocos de fundamentação.</p>
{aviso&&mensagens[aviso]&&<p role="status" className="rounded-lg bg-white p-4">{mensagens[aviso]}</p>}
{falha?<p role="alert">Banco editorial temporariamente indisponível.</p>:<>
<div className="rounded-xl border border-black/10 bg-white p-5"><h2 className="font-bold">Nova publicação</h2>{pautas.length?<form action={criar} className="mt-3 space-y-3"><label className="block text-sm font-semibold">Escolher pauta<select name="pauta_id" required defaultValue={pautas.some(p=>p.id===pauta)?pauta:""} className={input}><option value="">Selecione</option>{pautas.map(p=><option key={p.id} value={p.id}>{p.titulo}</option>)}</select></label><button className={button}>Criar rascunho</button></form>:<p className="mt-2 text-sm">Cadastre ou importe as pautas na central de produção.</p>}<Link href="/admin/pautas" className="mt-3 inline-block text-sm font-semibold underline">Abrir banco de pautas</Link></div>
{itens.map(p=><Editor key={p.id+":"+p.versao} p={p} aberto={p.pauta_id===pauta}/>)}</>}
<p className="text-xs text-black/60">Rascunhos e prévias são privados. Somente versões revisadas, com áudio atualizado e confirmação explícita, podem ser publicadas. O vínculo ao histórico de políticos ainda não está habilitado.</p>
<Link href="/admin" className="inline-block text-sm font-semibold underline">Voltar à administração</Link></section></main>;
}
