import {createHash} from "node:crypto";
import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {sql} from "@/lib/interesses/db";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {consumeRateLimit} from "@/lib/rateLimit";
import {splitNarration} from "@/lib/narrationWav";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const novela="brasil-uma-novela-da-vida-real";
const voces=["marin","cedar","coral","nova","onyx","echo","sage","shimmer","ash","alloy"];
const perfis:Record<string,string>={
maria:"Interprete Maria, adulta brasileira, curiosa, espontânea e afetuosa. Fale como numa conversa de cozinha, com entonação natural de pergunta.",
joao:"Interprete João, adulto brasileiro, descontraído, natural, com fala cotidiana e sem caricatura. Use pausas espontâneas.",
narradora:"Narração em português brasileiro, serena, clara, acolhedora e conversacional. Sem tom publicitário.",
radio:"Locução jornalística brasileira, clara, objetiva e com ritmo natural de noticiário."
};
const modelo="gpt-4o-mini-tts";
const hash=(x:unknown)=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
const nomeChave=(s:string)=>{const k=normalizar(s);return k==="noticiario"||k==="tv"||k==="televisao"?"radio":k;};
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
const erro=(msg:string,status=400)=>json({erro:msg},status);
class Invalido extends Error{}
async function autorizado(){return verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value);}
async function preparar(){
await sql`CREATE TABLE IF NOT EXISTS public.admin_novelas_falas(chave text PRIMARY KEY,pcm bytea NOT NULL,created_at timestamptz NOT NULL DEFAULT now())`;
await sql`CREATE TABLE IF NOT EXISTS public.admin_novelas_audio_aprovado(novela text NOT NULL,numero integer NOT NULL,assinatura text NOT NULL,aprovado_em timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(novela,numero))`;
}
async function plano(numero:number){
const [cap]=await sql<{titulo:string;roteiro:string}[]>`SELECT titulo,roteiro FROM public.admin_novelas_capitulos WHERE novela=${novela} AND numero=${numero}`;
if(!cap)throw new Invalido("Salve o roteiro antes de produzir.");
if(cap.roteiro.length>10000)throw new Invalido("Nesta etapa, use roteiros de até 10 mil caracteres.");
const elenco=await sql<{nome:string;voz:string}[]>`SELECT nome,voz FROM public.admin_novelas_elenco WHERE novela=${novela}`;
const mapa=new Map(elenco.map(p=>[nomeChave(p.nome),p.voz]));
const falas:{nome:string;texto:string;pausa:number}[]=[];
let pausa=0;
let atual:typeof falas[number]|undefined;
for(const original of cap.roteiro.split(/\r?\n/)){
let linha=original.trim().replace(/\*\*/g,"");
if(!linha)continue;
if(/^\[.*\]$/.test(linha)){pausa=Math.min(1600,pausa+800);atual=undefined;continue;}
linha=linha.replace(/\[[^\]]*\]/g,"").trim();
if(!linha)continue;
const m=linha.match(/^([\p{L}][\p{L}\s.'-]{0,49}):\s*(.*)$/u);
if(m){atual={nome:nomeChave(m[1]),texto:m[2],pausa:Math.max(320,pausa)};falas.push(atual);pausa=0;}
else if(atual){atual.texto+=" "+linha;}
else throw new Invalido("Identifique quem fala nesta linha: "+linha.slice(0,100));
}
// A interpretação de João a partir deste trecho foi preferida na revisão da estreia.
// Mantemos a chave das gravações já aprovadas informalmente pelo ouvinte.
const referenciaJoao=falas.findIndex(f=>f.nome==="joao"&&normalizar(f.texto).startsWith("ih, falando em acreditar nas coisas"));
const partes=falas.flatMap((f,indice)=>{
const voz=mapa.get(f.nome);
if(!voz||!voces.includes(voz))throw new Invalido("Defina e salve uma voz para "+f.nome+".");
if(!f.texto.trim())throw new Invalido("Há uma fala vazia no roteiro.");
const anterior=falas[indice-1];
const seguinte=falas[indice+1];
const base=perfis[f.nome]??"Interprete a fala em português brasileiro, de forma natural e conversacional.";
const estilo=f.nome==="radio"?"Locução discreta, sem voz de anúncio.":f.nome==="narradora"?"Explique com simplicidade, como quem conversa com uma pessoa, sem solenidade.":"Você está contracenando numa conversa íntima em casa, não lendo um texto. Reaja ao interlocutor. Use ritmo espontâneo, pequenas hesitações apenas quando escritas, intensidade moderada e variações naturais de intenção. Não exagere a dicção, não use voz de locutor, não prolongue o fim das frases. Preserve todas as palavras.";
const instrucaoOriginal=[base,estilo,"Fale apenas o texto de entrada, sem acrescentar falas, nomes, explicações ou instruções.",anterior?"Contexto anterior (não ler): "+anterior.nome+": "+anterior.texto.slice(-350):"",seguinte?"Contexto seguinte (não ler): "+seguinte.nome+": "+seguinte.texto.slice(0,200):""].filter(Boolean).join("\n");
const direcaoMaria="Prioridade de atuação: voz de uma mulher adulta conversando naturalmente com seu companheiro. Timbre relaxado, cotidiano, sem brilho de locução comercial, sem tom professoral ou excesso de entusiasmo. Responda com intenção e ritmo de fala de verdade. Faça perguntas com curiosidade genuína, não com melodia ensaiada. Use a mesma identidade vocal, volume e registro ao longo de toda a conversa.";
const direcaoJoao="Prioridade de atuação: homem adulto brasileiro em conversa descontraída no jantar. Registro confortável, relaxado, próximo e coloquial. Como quando se lembra espontaneamente de uma história e a conta à companheira. Evite impostação, rigidez e dicção de leitura. Mantenha o timbre, o registro e a intensidade constantes mesmo nas perguntas curtas.";
const ajuste=f.nome==="maria"?direcaoMaria:f.nome==="joao"&&(referenciaJoao<0||indice<referenciaJoao)?direcaoJoao:"";
const instrucao=ajuste?instrucaoOriginal+"\n"+ajuste:instrucaoOriginal;
// Não invalidar as gravações de João preferidas, nem as da narradora ou do rádio.
return splitNarration(f.texto,500).map((texto,i)=>({chave:hash([ajuste?3:2,modelo,voz,instrucao,texto]),voz,instrucao,texto,pausa:i?100:f.pausa>320?f.pausa:indice===0?180:falas[indice-1]?.texto.endsWith("?")?170:240}));
});
if(!partes.length||partes.length>60)throw new Invalido("O roteiro deve ter entre 1 e 60 trechos de fala.");
const assinatura=hash([3,cap.titulo,cap.roteiro,partes.map(p=>[p.chave,p.pausa])]);
return {assinatura,partes};
}
async function situacao(numero:number,p:Awaited<ReturnType<typeof plano>>){
const chaves=[...new Set(p.partes.map(x=>x.chave))];
const linhas=await sql<{chave:string}[]>`SELECT chave FROM public.admin_novelas_falas WHERE chave IN ${sql(chaves)}`;
const salvas=new Set(linhas.map(l=>l.chave));
const [aprov]=await sql<{assinatura:string}[]>`SELECT assinatura FROM public.admin_novelas_audio_aprovado WHERE novela=${novela} AND numero=${numero}`;
const prontas=p.partes.map(x=>salvas.has(x.chave));
return {assinatura:p.assinatura,partes:p.partes.map((x,i)=>({pronta:prontas[i],pausa:x.pausa})),aprovado:prontas.every(Boolean)&&aprov?.assinatura===p.assinatura};
}
function numeroValido(n:number){return Number.isInteger(n)&&n>=1&&n<=9999;}
export async function GET(request:Request){
if(!await autorizado())return erro("Acesso negado.",401);
const q=new URL(request.url).searchParams;
const numero=Number(q.get("numero"));
if(!numeroValido(numero))return erro("Roteiro inválido.");
try{
await preparar();
const p=await plano(numero);
if(!q.has("parte"))return json(await situacao(numero,p));
if(q.get("assinatura")!==p.assinatura)return erro("O roteiro ou as vozes mudaram. Atualize.",409);
const i=Number(q.get("parte"));
if(!Number.isInteger(i)||i<0||i>=p.partes.length)return erro("Trecho inválido.");
const [r]=await sql<{pcm:Buffer}[]>`SELECT pcm FROM public.admin_novelas_falas WHERE chave=${p.partes[i].chave}`;
if(!r)return erro("Trecho ainda não gerado.",404);
return new Response(new Uint8Array(r.pcm),{headers:{"Content-Type":"application/octet-stream","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}catch(e){return erro(e instanceof Invalido?e.message:"Não foi possível consultar a produção sonora.",e instanceof Invalido?400:503);}
}
export async function POST(request:Request){
if(request.headers.get("origin")!==new URL(request.url).origin)return erro("Origem não autorizada.",403);
if(!await autorizado())return erro("Acesso negado.",401);
const b=await request.json().catch(()=>null);
const numero=b?.numero;
if(typeof numero!=="number"||!numeroValido(numero))return erro("Roteiro inválido.");
try{
await preparar();
const p=await plano(numero);
if(b.assinatura!==p.assinatura)return erro("O roteiro ou as vozes mudaram. Atualize.",409);
if(b.acao==="aprovar"){
const s=await situacao(numero,p);
if(!s.partes.every(x=>x.pronta))return erro("Gere todos os trechos antes de aprovar.",409);
await sql`INSERT INTO public.admin_novelas_audio_aprovado(novela,numero,assinatura) VALUES(${novela},${numero},${p.assinatura}) ON CONFLICT(novela,numero) DO UPDATE SET assinatura=excluded.assinatura,aprovado_em=now()`;
return json({ok:true});
}
const i=b.parte;
if(b.acao!=="gerar"||!Number.isInteger(i)||i<0||i>=p.partes.length)return erro("Operação inválida.");
const f=p.partes[i];
const [salva]=await sql`SELECT chave FROM public.admin_novelas_falas WHERE chave=${f.chave}`;
if(salva)return json({ok:true});
const key=process.env.OPENAI_API_KEY;
if(!key)return erro("Serviço de voz não configurado.",503);
const limit=await consumeRateLimit({request,scope:"admin:novelas:falas",limit:90,windowSeconds:3600});
if(!limit.allowed)return erro("Limite de geração atingido. Os trechos anteriores foram mantidos.",429);
const response=await fetch("https://api.openai.com/v1/audio/speech",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:modelo,voice:f.voz,input:f.texto,response_format:"pcm",instructions:f.instrucao}),signal:AbortSignal.timeout(45000)});
if(!response.ok)return erro("Falha ao gerar o trecho "+(i+1)+". Os anteriores foram mantidos.",502);
const pcm=Buffer.from(await response.arrayBuffer());
if(!pcm.length||pcm.length%2||pcm.length>2800000)return erro("Trecho de áudio inválido ou longo demais.",502);
await sql`INSERT INTO public.admin_novelas_falas(chave,pcm) VALUES(${f.chave},${pcm}) ON CONFLICT DO NOTHING`;
return json({ok:true});
}catch(e){return erro(e instanceof Invalido?e.message:"Não foi possível concluir a operação. Os trechos salvos serão reutilizados.",e instanceof Invalido?400:503);}
}
