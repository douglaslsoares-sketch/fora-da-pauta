import {sql} from "@/lib/interesses/db";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
export const destinos=["Mentira!","Editoriais","Políticos","Séries","Curtas"];
export const estados=["A verificar","Em pesquisa","Em produção","Concluída","Arquivada"];
export async function autorizarEditorial(){
 if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))redirect("/admin");
}
export async function prepararEditorial(){
 await sql`CREATE TABLE IF NOT EXISTS public.admin_pautas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),titulo text NOT NULL,contexto text NOT NULL DEFAULT '',destinos text NOT NULL DEFAULT '',estado text NOT NULL DEFAULT 'A verificar',fontes text NOT NULL DEFAULT '',verificacao text NOT NULL DEFAULT '',pessoas text NOT NULL DEFAULT '',updated_at timestamptz NOT NULL DEFAULT now())`;
 await sql`CREATE TABLE IF NOT EXISTS public.admin_pautas_origens(pauta_id uuid NOT NULL REFERENCES public.admin_pautas(id),chave text NOT NULL,referencia text NOT NULL,contexto text NOT NULL DEFAULT '',notas text NOT NULL DEFAULT '',PRIMARY KEY(pauta_id,chave))`;
 await sql`CREATE TABLE IF NOT EXISTS public.admin_contrapontos(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),pauta_id uuid NOT NULL UNIQUE REFERENCES public.admin_pautas(id),titulo text NOT NULL,declaracao text NOT NULL DEFAULT '',documento text NOT NULL DEFAULT '',contraponto text NOT NULL DEFAULT '',conclusao text NOT NULL DEFAULT '',fontes text NOT NULL DEFAULT '',pessoas text NOT NULL DEFAULT '',pendencias text NOT NULL DEFAULT '',estado text NOT NULL DEFAULT 'Rascunho',updated_at timestamptz NOT NULL DEFAULT now())`;
 await sql`ALTER TABLE public.admin_contrapontos ADD COLUMN IF NOT EXISTS principal text`;
 // Preenche somente o novo campo do rascunho conferido; conserva todos os demais campos.
 await sql`UPDATE public.admin_contrapontos SET principal=${"É mentira que o governo Lula pretende substituir a carne por insetos na alimentação dos brasileiros.\n\nMas de onde surgiu essa história?\n\nO Plano Clima do governo federal prevê o incentivo à produção de diferentes fontes de proteína na agricultura familiar. Entre elas, feijão, soja, lentilha, cogumelos, aves, peixes e também insetos comestíveis.\n\nA proposta não determina que os brasileiros deixem de comer carne, nem que as crianças recebam insetos na merenda escolar.\n\nÉ legítimo questionar se o governo deveria investir nessa atividade. Mas isso é bem diferente de afirmar que o governo quer trocar a carne por insetos.\n\nUma informação verdadeira, apresentada fora de contexto, pode levar a uma conclusão falsa."},updated_at=now() WHERE pauta_id='20261202-0000-4000-8000-000000000007'::uuid AND principal IS NULL AND estado<>'Publicado'`;
 await sql`UPDATE public.admin_pautas SET destinos=replace(destinos,'Contraponto','Mentira!'),updated_at=now() WHERE 'Contraponto'=ANY(string_to_array(destinos,', '))`;

}
export type Pauta={id:string;titulo:string;contexto:string;destinos:string;estado:string;fontes:string;verificacao:string;pessoas:string;versao:string};
export type Origem={pauta_id:string;chave:string;referencia:string;contexto:string;notas:string};
export type Contraponto={id:string;pauta_id:string;titulo:string;principal:string;declaracao:string;documento:string;contraponto:string;conclusao:string;fontes:string;pessoas:string;pendencias:string;estado:string;versao:string};
export const campo=(f:FormData,n:string)=>String(f.get(n)??"").trim();
export const uuid=(s:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const idD=(n:number)=>"20261202-0000-4000-8000-"+String(n).padStart(12,"0");
const video="https://www.youtube.com/watch?v=0AFWEqA1Lsg&t=";
const lote=[
[1,0,"Evolução do IDH brasileiro","Editoriais","O apresentador compara expectativa de vida, escolaridade e renda desde 1990 e prevê avanço do IDH.","Conferir série e ano-base do PNUD, renda real, desigualdade e distinguir previsão de resultado."],
[2,105,"O Brasil era melhor nos anos 1990?","Mentira!","O vídeo confronta relato atribuído a Flávio Garage sobre poder de compra com anúncios históricos de computadores, jogos e automóveis.","Localizar postagem original e anúncios; conferir preços, datas, IPCA, salários e comparabilidade dos produtos."],
[3,294,"Vendas em bares e restaurantes","Editoriais","O vídeo informa crescimento de 8,4% em outubro e cita Abrasel e coluna de Lauro Jardim.","Conferir pesquisa original, período e método. A versão em português cita outubro de 2025 e 2026, ao contrário da tradução anterior."],
[4,334,"Restrições às apostas","Editoriais, Políticos","O vídeo menciona pesquisa segundo a qual 97% dos apostadores pararam ou reduziram frequência e uma medida pendente no Congresso.","Identificar pesquisa, população estudada, medida exata, tramitação e votações. Não generalizar percentual."],
[5,363,"Inclusão nas universidades federais","Editoriais","O trecho reproduz declaração sobre matrículas no ensino superior e participação de estudantes negros e indígenas nas universidades federais.","Conferir Censo da Educação Superior, população de referência, série histórica e autoria da declaração."],
[6,398,"Operação Iznop e Paulo Guedes","Editoriais","O apresentador comenta investigação relacionada a criptoativos e faz acusações sobre a participação do ex-ministro.","Conferir documentos da PF, papel efetivo, defesa e fase da investigação. Não tratar suspeita como culpa."],
[7,430,"O governo quer trocar carne por insetos?","Mentira!, Políticos","Entre 07:16 e 08:17 há declarações de terceiros. Entre 09:17 e 10:00 o apresentador lê a meta de 720 empreendimentos e detalhamento de proteínas alternativas.","Identificar cada autor no vídeo original; conferir Plano Clima consolidado, página, programas públicos e resposta oficial. Nikolas Ferreira não confirmado pela transcrição."],
[8,637,"A privatização da Sabesp reduziria a conta de água?","Mentira!, Políticos, Editoriais","O apresentador menciona reajuste de 21,6%, subsídio de R$ 4 bilhões e impacto de 6,2%. Entre 12:20 e 12:30 reproduz promessa de redução tarifária atribuída a Tarcísio.","Localizar entrevista integral, resoluções da Arsesp, tarifa antes e depois, mecanismo do fundo e justificativas das partes."]
] as const;
export async function importarPautasIniciais(){
 await prepararEditorial();
 await sql.begin(async tx=>{
 const pautas:{id:string;titulo:string;contexto:string;destinos:string;verificacao:string}[]=lote.map(([n,t,titulo,dest,contexto,verificacao])=>({id:idD(n),titulo,contexto,destinos:dest,verificacao}));
 const origens:{pauta_id:string;chave:string;referencia:string;contexto:string;notas:string}[]=lote.map(([n,t,titulo,dest,contexto,verificacao])=>({pauta_id:idD(n),chave:"desmascarando:"+t,referencia:video+t+"s",contexto,notas:verificacao}));
 const [existe]=await tx<{existe:boolean}[]>`SELECT to_regclass('public.admin_novelas_pautas') IS NOT NULL AS existe`;
 if(existe?.existe){
 const antigas=await tx<{id:string;titulo:string;referencia:string;contexto:string;verificacao:string}[]>`SELECT id::text,titulo,referencia,contexto,verificacao FROM public.admin_novelas_pautas WHERE novela='brasil-uma-novela-da-vida-real'`;
 const aliases:Record<string,string>={"20261201-0000-4000-8000-000000000003":idD(6),"20261201-0000-4000-8000-000000000011":idD(1),"20261201-0000-4000-8000-000000000014":idD(7)};
 for(const p of antigas){
 const id=aliases[p.id]??p.id;
 if(!pautas.some(x=>x.id===id))pautas.push({id,titulo:p.titulo,contexto:p.contexto,destinos:"",verificacao:"Revisar as notas de origem e conferir documentos antes de publicar."});
 origens.push({pauta_id:id,chave:"estudio:"+p.id,referencia:p.referencia,contexto:p.contexto,notas:p.verificacao});
 }
 }
 await tx`INSERT INTO public.admin_pautas(id,titulo,contexto,destinos,verificacao)
 SELECT id,titulo,contexto,destinos,verificacao FROM jsonb_to_recordset(${JSON.stringify(pautas)}::text::jsonb) AS x(id uuid,titulo text,contexto text,destinos text,verificacao text) ON CONFLICT(id) DO NOTHING`;
 await tx`INSERT INTO public.admin_pautas_origens(pauta_id,chave,referencia,contexto,notas)
 SELECT pauta_id,chave,referencia,contexto,notas FROM jsonb_to_recordset(${JSON.stringify(origens)}::text::jsonb) AS x(pauta_id uuid,chave text,referencia text,contexto text,notas text) ON CONFLICT DO NOTHING`;
 // Rascunhos prioritários. Nenhuma afirmação é marcada como verificada.
 const rascunhos=[];
 for(const n of [7,8,2]){
 const p=lote.find(x=>x[0]===n)!;
 const id=idD(n);
 const rascunho=n===7?{
 declaracao:"Em vídeo divulgado nas redes sociais, a deputada federal Bia Kicis (PL-DF) teria afirmado que o presidente Lula quer que as pessoas comam insetos e levantado a possibilidade de esses alimentos chegarem à merenda das crianças. Conferir vídeo original. A participação de Nikolas Ferreira ainda precisa ser individualmente confirmada.",
 documento:"O Plano Clima menciona insetos comestíveis entre alternativas de produção da agricultura familiar, juntamente com leguminosas, oleaginosas, cogumelos, aves, peixes e pesca artesanal. Conferir versão consolidada e redação exata, inclusive a referência a compras públicas.",
 contraponto:"Incentivar a produção de um alimento não significa determinar que a população passe a consumi-lo. É legítimo questionar o investimento público nessa atividade, mas isso é diferente de afirmar que o governo pretende substituir a carne por insetos.",
 conclusao:"Hipótese de conclusão, sujeita à conferência das fontes: a menção aos insetos é verdadeira; a alegação de substituição obrigatória da carne não encontra respaldo no documento descrito.",
 fontes:"https://www.gov.br/mma/pt-br/composicao/smc/plano-clima/psm-agricultura-e-pecuaria-documento-na-integra.pdf\nhttps://www.metropoles.com/distrito-federal/projeto-nefasto-diz-bia-kicis-sobre-mencao-de-insetos-no-plano-do-clima\nhttps://www.metropoles.com/brasil/alvo-da-oposicao-entenda-o-plano-clima-que-cita-insetos-comestiveis",
 pessoas:"Bia Kicis — conferir fala original.\nNikolas Ferreira — atribuição ainda pendente."}:{declaracao:"",documento:"",contraponto:"",conclusao:"",fontes:"",pessoas:n===8?"Tarcísio de Freitas — localizar entrevista original.":""};
 rascunhos.push({pauta_id:id,titulo:p[2],...rascunho,pendencias:p[5]});
 }
 await tx`INSERT INTO public.admin_contrapontos(pauta_id,titulo,declaracao,documento,contraponto,conclusao,fontes,pessoas,pendencias)
 SELECT pauta_id,titulo,declaracao,documento,contraponto,conclusao,fontes,pessoas,pendencias FROM jsonb_to_recordset(${JSON.stringify(rascunhos)}::text::jsonb) AS x(pauta_id uuid,titulo text,declaracao text,documento text,contraponto text,conclusao text,fontes text,pessoas text,pendencias text) ON CONFLICT(pauta_id) DO NOTHING`;
 });
}
