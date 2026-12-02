import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {sql} from "@/lib/interesses/db";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {consumeRateLimit} from "@/lib/rateLimit";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const voces=["marin","cedar","coral","nova","onyx","echo","sage","shimmer","ash","alloy"];
const perfis:Record<string,{texto:string;instrucao:string}>={
maria:{texto:"João, espera um pouquinho. De onde veio essa informação? Vamos conferir antes de passar adiante.",instrucao:"Interprete Maria, adulta brasileira, curiosa, espontânea e afetuosa. Fale como numa conversa de cozinha, com entonação natural de pergunta."},
joao:{texto:"Olha, Maria, eu recebi essa mensagem no grupo. Não sei se é verdade, mas fiquei pensando nisso.",instrucao:"Interprete João, adulto brasileiro, descontraído, natural, com fala cotidiana e sem caricatura. Use pausas espontâneas."},
narradora:{texto:"Os personagens são fictícios. Os acontecimentos são reais. Brasil, uma novela da vida real. Uma produção Fora da Pauta.",instrucao:"Narração em português brasileiro, serena, clara, acolhedora e conversacional. Sem tom publicitário."},
radio:{texto:"Boa noite. A seguir, as principais notícias do dia e o que elas significam para o cotidiano dos brasileiros.",instrucao:"Locução jornalística brasileira, clara, objetiva e com ritmo natural de noticiário."},
outro:{texto:"Bom dia! Estava pensando nessa história. Podemos conversar um pouco sobre isso?",instrucao:"Fale em português brasileiro, em tom natural de diálogo cotidiano."}
};
const reply=(erro:string,status:number)=>NextResponse.json({erro},{status,headers:{"Cache-Control":"no-store"}});
const audio=(bytes:Buffer)=>new Response(new Uint8Array(bytes),{headers:{"Content-Type":"audio/mpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
export async function POST(request:Request){
if(request.headers.get("origin")!==new URL(request.url).origin)return reply("Origem não autorizada.",403);
if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))return reply("Acesso negado.",401);
const body=await request.json().catch(()=>null);
const voz=body?.voz,perfil=body?.perfil;
if(typeof voz!=="string"||!voces.includes(voz)||typeof perfil!=="string"||!Object.hasOwn(perfis,perfil))return reply("Selecione uma voz válida.",400);
try{
await sql`CREATE TABLE IF NOT EXISTS public.admin_novelas_amostras(versao integer NOT NULL,perfil text NOT NULL,voz text NOT NULL,audio bytea NOT NULL,PRIMARY KEY(versao,perfil,voz))`;
const [salvo]=await sql<{audio:Buffer}[]>`SELECT audio FROM public.admin_novelas_amostras WHERE versao=1 AND perfil=${perfil} AND voz=${voz}`;
if(salvo)return audio(salvo.audio);
const key=process.env.OPENAI_API_KEY;
if(!key)return reply("Serviço de voz não configurado.",503);
const limit=await consumeRateLimit({request,scope:"admin:novelas:amostras",limit:24,windowSeconds:3600});
if(!limit.allowed)return reply("Limite de testes atingido. Aguarde para gerar novas amostras.",429);
const p=perfis[perfil];
const response=await fetch("https://api.openai.com/v1/audio/speech",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4o-mini-tts",voice:voz,input:p.texto,instructions:p.instrucao,response_format:"mp3"}),signal:AbortSignal.timeout(40000)});
if(!response.ok)return reply("Não foi possível gerar essa voz. Verifique o serviço de áudio ou tente outra opção.",502);
const bytes=Buffer.from(await response.arrayBuffer());
if(!bytes.length||bytes.length>2000000)return reply("Amostra de áudio inválida.",502);
await sql`INSERT INTO public.admin_novelas_amostras(versao,perfil,voz,audio) VALUES(1,${perfil},${voz},${bytes}) ON CONFLICT DO NOTHING`;
return audio(bytes);
}catch{return reply("Falha ao consultar ou gerar a amostra.",503);}
}
