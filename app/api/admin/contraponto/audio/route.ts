import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {sql} from "@/lib/interesses/db";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {prepararEditorial,uuid} from "@/lib/adminEditorial";
import {prepararPublicacaoContraponto,partesContraponto,type TextoContraponto} from "@/lib/contrapontoPublicacao";
import {combinePcmToWav,splitNarration} from "@/lib/narrationWav";
import {consumeRateLimit} from "@/lib/rateLimit";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function autorizado(){return verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value);}
export async function GET(req:Request){
if(!await autorizado())return reply({erro:"Acesso negado."},401);
const id=new URL(req.url).searchParams.get("id")??"";
if(!uuid(id))return reply({erro:"Identificador inválido."},400);
try{await prepararEditorial();await prepararPublicacaoContraponto();
const [r]=await sql<{atual:boolean;gerado_em:string}[]>`SELECT a.texto_hash=md5(jsonb_build_array(p.titulo,p.declaracao,p.documento,p.contraponto,p.conclusao)::text) AS atual,a.gerado_em::text FROM public.admin_contraponto_audio a JOIN public.admin_contrapontos p ON p.id=a.contraponto_id WHERE p.id=${id}::uuid`;
return reply({existe:!!r,atual:r?.atual??false,gerado_em:r?.gerado_em??null});
}catch{return reply({erro:"Não foi possível consultar o áudio."},503);}
}
export async function POST(req:Request){
if(req.headers.get("origin")!==new URL(req.url).origin||!await autorizado())return reply({erro:"Acesso negado."},403);
const b=await req.json().catch(()=>null);
if(typeof b?.id!=="string"||!uuid(b.id)||b.acao!=="gerar"||b.confirmacao!=="GERAR AUDIO"||typeof b.versao!=="string")return reply({erro:"Solicitação inválida."},400);
const id=b.id as string;
try{
await prepararEditorial();await prepararPublicacaoContraponto();
const [p]=await sql<(TextoContraponto&{estado:string;versao:string;texto_hash:string})[]>`SELECT id::text,titulo,declaracao,documento,contraponto,conclusao,fontes,estado,updated_at::text AS versao,md5(jsonb_build_array(titulo,declaracao,documento,contraponto,conclusao)::text) AS texto_hash FROM public.admin_contrapontos WHERE id=${id}::uuid`;
if(!p||p.estado==="Publicado"||p.versao!==b.versao)return reply({erro:"Abra a versão salva e não publicada."},409);
if(partesContraponto.some(([n])=>!p[n].trim()))return reply({erro:"Complete o texto antes de gerar."},400);
const [existente]=await sql<{atual:boolean}[]>`SELECT texto_hash=${p.texto_hash} AS atual FROM public.admin_contraponto_audio WHERE contraponto_id=${id}::uuid`;
if(existente?.atual)return reply({ok:true,reutilizado:true});
const script=[p.titulo,...partesContraponto.map(([n,t])=>t+".\n"+p[n]),"Fora da Pauta ponto org. Conhecer é importante. Entender é fundamental."].join("\n\n").replace(/^[-•]\s*/gm,"");
if(script.length>14000)return reply({erro:"Texto acima de 14 mil caracteres."},400);
const chunks=splitNarration(script);if(chunks.length>4)return reply({erro:"Reduza o texto."},400);
const key=process.env.OPENAI_API_KEY;if(!key)return reply({erro:"Serviço de voz não configurado."},503);
const limite=await consumeRateLimit({request:req,scope:"admin:contraponto:audio",limit:3,windowSeconds:3600});if(!limite.allowed)return reply({erro:"Limite de gerações atingido."},429);
const pcm:Uint8Array[]=[];
for(const parte of chunks){
const r=await fetch("https://api.openai.com/v1/audio/speech",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4o-mini-tts",voice:"marin",input:parte,response_format:"pcm",instructions:"Narre em português brasileiro, voz feminina natural e conversacional. Ritmo de conversa, perguntas com entonação natural, pausas suaves, sem tom de propaganda. Mantenha o timbre."}),signal:AbortSignal.timeout(45000)});
if(!r.ok)return reply({erro:"Falha no serviço de voz. O áudio anterior foi preservado."},502);
const bytes=new Uint8Array(await r.arrayBuffer());if(!bytes.length||bytes.length%2)return reply({erro:"Áudio inválido."},502);pcm.push(bytes);
}
const hex=Buffer.from(combinePcmToWav(pcm)).toString("hex");
const salvo=await sql.begin(async tx=>{
const [atual]=await tx<{estado:string;versao:string}[]>`SELECT estado,updated_at::text AS versao FROM public.admin_contrapontos WHERE id=${id}::uuid FOR UPDATE`;
if(!atual||atual.estado==="Publicado"||atual.versao!==p.versao)return false;
await tx`INSERT INTO public.admin_contraponto_audio(contraponto_id,audio,texto_hash) VALUES(${id}::uuid,decode(${hex},'hex'),${p.texto_hash}) ON CONFLICT(contraponto_id) DO UPDATE SET audio=excluded.audio,texto_hash=excluded.texto_hash,gerado_em=now()`;
return true;
});
return salvo?reply({ok:true}):reply({erro:"O texto mudou durante a geração. Abra novamente."},409);
}catch(e){console.error("Contraponto áudio",e instanceof Error?e.name:"erro");return reply({erro:"Não foi possível gerar o áudio."},503);}
}
