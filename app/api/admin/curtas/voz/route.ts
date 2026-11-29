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
 let d;try{d=JSON.parse(body)}catch{return erro("Dados inválidos.",400);}const texto=typeof d?.texto==="string"?d.texto.trim():"";
 if(!texto||texto.length>2000)return erro("Informe uma narração de até 2.000 caracteres.",400);
 try{
  const limit=await consumeRateLimit({request,scope:"admin:curtas:voz",limit:10,windowSeconds:3600});
  if(!limit.allowed)return erro("Limite de gerações atingido.",429);
  const key=process.env.OPENAI_API_KEY;if(!key)return erro("Serviço de voz não configurado.",503);
  const res=await fetch("https://api.openai.com/v1/audio/speech",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4o-mini-tts",voice:"marin",input:texto,response_format:"mp3",instructions:"Fale em português brasileiro como uma pessoa conversando tranquilamente com outra, próxima, curiosa e espontânea. Evite voz de locutora de rádio, leitura de manchetes, solenidade, ênfase publicitária e cadência mecânica. Ritmo moderado, sem pressa, com pequenas variações naturais de velocidade e intensidade. Na abertura, reproduza as expressões do noticiário como exemplos cotidianos. Faça uma pausa perceptível antes de 'Mas quem é esse mercado?', como quem convida o interlocutor a pensar. Formule as perguntas com curiosidade genuína e dê tempo para cada uma ser assimilada; faça pausas naturais entre elas, sem cantar ou exagerar a subida da voz. Termine com um convite simples e acolhedor, não como anúncio. Não force uma duração específica. Não acrescente nem omita palavras. Pronuncie Fora da Pauta ponto org naturalmente."}),signal:AbortSignal.timeout(45000)});
  if(!res.ok)return erro("Não foi possível gerar a voz Marin.",502);
  const bytes=await res.arrayBuffer();if(!bytes.byteLength)return erro("Áudio vazio.",502);
  return new Response(bytes,{headers:{"Content-Type":"audio/mpeg","Cache-Control":"no-store","Content-Disposition":"attachment; filename=curta-marin.mp3"}});
 }catch{return erro("Falha ao gerar a narração.",503);}
}
