import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {consumeRateLimit} from "@/lib/rateLimit";
export const runtime="nodejs";
export const maxDuration=60;
const erro=(erro:string,status:number)=>NextResponse.json({erro},{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return erro("Origem não autorizada.",403);
 if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))return erro("Acesso negado.",401);
 if(Number(request.headers.get("content-length")||0)>8000)return erro("Texto muito longo.",413);
 const body=await request.text();if(body.length>8000)return erro("Texto muito longo.",413);
 const d=JSON.parse(body);const texto=typeof d?.texto==="string"?d.texto.trim():"";
 if(!texto||texto.length>2000)return erro("Informe uma narração de até 2.000 caracteres.",400);
 try{
  const limit=await consumeRateLimit({request,scope:"admin:curtas:voz",limit:10,windowSeconds:3600});
  if(!limit.allowed)return erro("Limite de gerações atingido.",429);
  const key=process.env.OPENAI_API_KEY;if(!key)return erro("Serviço de voz não configurado.",503);
  const res=await fetch("https://api.openai.com/v1/audio/speech",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4o-mini-tts",voice:"marin",input:texto,response_format:"mp3",instructions:"Narre em português brasileiro, em tom feminino natural, conversacional e jornalístico. Respeite a entonação interrogativa e as pausas breves. Não acrescente palavras. Pronuncie Fora da Pauta ponto org naturalmente."}),signal:AbortSignal.timeout(45000)});
  if(!res.ok)return erro("Não foi possível gerar a voz Marin.",502);
  const bytes=await res.arrayBuffer();if(!bytes.byteLength)return erro("Áudio vazio.",502);
  return new Response(bytes,{headers:{"Content-Type":"audio/mpeg","Cache-Control":"no-store","Content-Disposition":"attachment; filename=curta-marin.mp3"}});
 }catch{return erro("Falha ao gerar a narração.",503);}
}
