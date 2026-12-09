import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {sql} from "@/lib/interesses/db";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {prepararEditorial,uuid} from "@/lib/adminEditorial";
import {prepararPublicacaoContraponto,type TextoContraponto} from "@/lib/contrapontoPublicacao";
import {localizarRoberta,narrarRoberta,ErroVoz,ROBERTA_MODELO} from "@/lib/elevenlabsNarracao";
import {consumeRateLimit} from "@/lib/rateLimit";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=300;
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function autorizado(){return verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value);}
export async function GET(req:Request){
if(!await autorizado())return reply({erro:"Acesso negado."},401);
const params=new URL(req.url).searchParams;
if(params.get("acao")==="conexao"){
 try{const v=await localizarRoberta();return reply({ok:true,voz:v.name,modelo:ROBERTA_MODELO});}
 catch(e){return reply({erro:e instanceof ErroVoz?e.message:"Não foi possível consultar a ElevenLabs."},503);}
}
const id=params.get("id")??"";
const parte=params.get("parte");
if(parte&&parte!=="declaracao"&&parte!=="documento")return reply({erro:"Parte inválida."},400);
if(!uuid(id))return reply({erro:"Identificador inválido."},400);
try{await prepararEditorial();await prepararPublicacaoContraponto();
if(parte){const [r]=await sql<{atual:boolean;gerado_em:string}[]>`SELECT a.texto_hash=md5(CASE WHEN a.parte='declaracao' THEN p.declaracao ELSE p.documento END) AS atual,a.gerado_em::text FROM public.admin_contraponto_audio_partes a JOIN public.admin_contrapontos p ON p.id=a.contraponto_id WHERE p.id=${id}::uuid AND a.parte=${parte}`;return reply({existe:!!r,atual:r?.atual??false,voz:"Roberta",gerado_em:r?.gerado_em??null});}
const [r]=await sql<{atual:boolean;gerado_em:string;roberta:boolean}[]>`SELECT a.texto_hash=md5(jsonb_build_array('mentira-v2',p.titulo,p.principal)::text) AS atual,a.gerado_em::text,substring(a.audio from 1 for 4)<>decode('52494646','hex') AS roberta FROM public.admin_contraponto_audio a JOIN public.admin_contrapontos p ON p.id=a.contraponto_id WHERE p.id=${id}::uuid`;
return reply({existe:!!r,atual:r?.atual??false,voz:r?(r.roberta?"Roberta":"Marin"):null,gerado_em:r?.gerado_em??null});
}catch{return reply({erro:"Não foi possível consultar o áudio."},503);}
}
export async function POST(req:Request){
if(req.headers.get("origin")!==new URL(req.url).origin||!await autorizado())return reply({erro:"Acesso negado."},403);
const b=await req.json().catch(()=>null);
if(typeof b?.id!=="string"||!uuid(b.id)||b.acao!=="gerar"||b.confirmacao!=="GERAR AUDIO"||typeof b.versao!=="string")return reply({erro:"Solicitação inválida."},400);
const id=b.id as string;
const parte:unknown=b.parte;
if(parte!=null&&parte!=="declaracao"&&parte!=="documento")return reply({erro:"Parte inválida."},400);
try{
await prepararEditorial();await prepararPublicacaoContraponto();
const [p]=await sql<(TextoContraponto&{estado:string;versao:string;texto_hash:string})[]>`SELECT id::text,titulo,principal,declaracao,documento,contraponto,conclusao,fontes,estado,updated_at::text AS versao,md5(jsonb_build_array('mentira-v2',titulo,principal)::text) AS texto_hash FROM public.admin_contrapontos WHERE id=${id}::uuid`;
if(!p||p.estado==="Publicado"||p.versao!==b.versao)return reply({erro:"Abra a versão salva e não publicada."},409);
if(parte==="declaracao"||parte==="documento"){
const script=p[parte];if(!script?.trim()||script.length>14000)return reply({erro:"Texto vazio ou longo demais."},400);
const [existente]=await sql<{atual:boolean}[]>`SELECT texto_hash=md5(${script}) AS atual FROM public.admin_contraponto_audio_partes WHERE contraponto_id=${id}::uuid AND parte=${parte}`;
if(existente?.atual)return reply({ok:true,reutilizado:true});
const limite=await consumeRateLimit({request:req,scope:"admin:contraponto:audio",limit:3,windowSeconds:3600});if(!limite.allowed)return reply({erro:"Limite de gerações atingido."},429);
const voz=await localizarRoberta();const hex=(await narrarRoberta(script,voz)).toString("hex");
const salvo=await sql.begin(async tx=>{const [atual]=await tx<{estado:string;versao:string}[]>`SELECT estado,updated_at::text AS versao FROM public.admin_contrapontos WHERE id=${id}::uuid FOR UPDATE`;if(!atual||atual.estado==="Publicado"||atual.versao!==p.versao)return false;await tx`INSERT INTO public.admin_contraponto_audio_partes(contraponto_id,parte,audio,texto_hash) VALUES(${id}::uuid,${parte},decode(${hex},'hex'),md5(${script})) ON CONFLICT(contraponto_id,parte) DO UPDATE SET audio=excluded.audio,texto_hash=excluded.texto_hash,gerado_em=now()`;return true;});return salvo?reply({ok:true}):reply({erro:"O texto mudou durante a geração."},409);
}
if(!p.principal?.trim())return reply({erro:"Complete o texto antes de gerar."},400);
const [existente]=await sql<{atual:boolean}[]>`SELECT texto_hash=${p.texto_hash} AND substring(audio from 1 for 4)<>decode('52494646','hex') AS atual FROM public.admin_contraponto_audio WHERE contraponto_id=${id}::uuid`;
if(existente?.atual)return reply({ok:true,reutilizado:true});
const script=[p.principal,"Mentira! Aqui a mentira não se cria. Fora da Pauta ponto org."].join("\n\n");
if(script.length>14000)return reply({erro:"Texto acima de 14 mil caracteres."},400);
const voz=await localizarRoberta();
const limite=await consumeRateLimit({request:req,scope:"admin:contraponto:audio",limit:3,windowSeconds:3600});if(!limite.allowed)return reply({erro:"Limite de gerações atingido."},429);
const hex=(await narrarRoberta(script,voz)).toString("hex");
const salvo=await sql.begin(async tx=>{
const [atual]=await tx<{estado:string;versao:string}[]>`SELECT estado,updated_at::text AS versao FROM public.admin_contrapontos WHERE id=${id}::uuid FOR UPDATE`;
if(!atual||atual.estado==="Publicado"||atual.versao!==p.versao)return false;
await tx`INSERT INTO public.admin_contraponto_audio(contraponto_id,audio,texto_hash) VALUES(${id}::uuid,decode(${hex},'hex'),${p.texto_hash}) ON CONFLICT(contraponto_id) DO UPDATE SET audio=excluded.audio,texto_hash=excluded.texto_hash,gerado_em=now()`;
return true;
});
return salvo?reply({ok:true}):reply({erro:"O texto mudou durante a geração. Abra novamente."},409);
}catch(e){console.error("Contraponto áudio",e instanceof Error?e.name:"erro");return reply({erro:e instanceof ErroVoz?e.message:"Não foi possível gerar o áudio."},503);}
}
