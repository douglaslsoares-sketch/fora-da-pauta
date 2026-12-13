import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {localizarRoberta,narrarRoberta,ErroVoz} from "@/lib/elevenlabsNarracao";
import {consumeRateLimit} from "@/lib/rateLimit";
export const runtime="nodejs";
export const maxDuration=180;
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
  if(d?.voz==="roberta"){
   try{
    const bytes=await narrarRoberta(texto,await localizarRoberta());
    return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"audio/mpeg","Cache-Control":"no-store","Content-Disposition":"attachment; filename=curta-roberta.mp3"}});
   }catch(e){return erro(e instanceof ErroVoz?e.message:"Falha ao gerar a voz Roberta.",502);}
  }
  const key=process.env.OPENAI_API_KEY;if(!key)return erro("Serviço de voz não configurado.",503);
  const res=await fetch("https://api.openai.com/v1/audio/speech",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4o-mini-tts",voice:"marin",input:texto,response_format:"mp3",instructions:"Português brasileiro, conversa informal e tranquila com uma única pessoa, como se vocês estivessem sentados à mesa comentando algo que ouviram no noticiário. Voz próxima, serena e curiosa. Fale em grupos de sentido, ligando as palavras naturalmente, sem separar cada palavra nem dar o mesmo peso a todas as frases. As três primeiras expressões são exemplos de coisas que ouvimos no cotidiano: diga-as com simplicidade, sem dramatização. Em 'Mas quem é esse mercado?', faça uma breve mudança de intenção, como uma dúvida que acaba de surgir. As perguntas seguintes devem soar como uma reflexão compartilhada, com entonações variadas, não como uma lista de perguntas lida em voz alta. Deixe as pausas nascerem do sentido, sem intervalos longos ou repetitivos. Finalize com um convite discreto e afetuoso. Use a sua voz natural, sem impostação, sussurro, tom teatral ou comercial. Não tente atingir uma duração fixa. Respeite integralmente as palavras fornecidas e pronuncie Fora da Pauta ponto org de modo fluido."}),signal:AbortSignal.timeout(45000)});
  if(!res.ok)return erro("Não foi possível gerar a voz Marin.",502);
  const bytes=await res.arrayBuffer();if(!bytes.byteLength)return erro("Áudio vazio.",502);
  return new Response(bytes,{headers:{"Content-Type":"audio/mpeg","Cache-Control":"no-store","Content-Disposition":"attachment; filename=curta-marin.mp3"}});
 }catch{return erro("Falha ao gerar a narração.",503);}
}
