import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {consumeRateLimit} from "@/lib/rateLimit";
import {identificarVideo,formatar,limparTexto,type Trecho} from "@/lib/transcricoes";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=45;
type Track={baseUrl?:string;languageCode?:string;kind?:string};
type Player={playabilityStatus?:{status?:string};captions?:{playerCaptionsTracklistRenderer?:{captionTracks?:Track[]}};videoDetails?:{title?:string}};
const resposta=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
function player(html:string):Player|null{
const m=/\bytInitialPlayerResponse\s*=\s*/.exec(html);if(!m)return null;
const inicio=html.indexOf("{",m.index+m[0].length);if(inicio<0)return null;
let nivel=0,aspas=false,escape=false;
for(let i=inicio;i<html.length;i++){const c=html[i];
if(aspas){if(escape)escape=false;else if(c==="\\")escape=true;else if(c==='"')aspas=false;continue;}
if(c==='"')aspas=true;
else if(c==="{")nivel++;
else if(c==="}"&&--nivel===0){return JSON.parse(html.slice(inicio,i+1)) as Player;}
}
return null;
}
export async function POST(request:Request){
if(request.headers.get("origin")!==new URL(request.url).origin)return resposta({erro:"Origem não autorizada."},403);
if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))return resposta({erro:"Acesso negado."},401);
const b=await request.json().catch(()=>null);
let id:string;
try{if(typeof b?.link!=="string"||b.link.length>2048)throw Error();id=identificarVideo(b.link);}catch{return resposta({erro:"Cole um link válido do YouTube."},400);}
try{
const limite=await consumeRateLimit({request,scope:"admin:transcricoes",limit:20,windowSeconds:3600});
if(!limite.allowed)return resposta({erro:"Limite de consultas atingido. Tente mais tarde."},429);
const url="https://www.youtube.com/watch?v="+id+"&hl=pt-BR";
const r=await fetch(url,{cache:"no-store",redirect:"error",headers:{"Accept-Language":"pt-BR,pt;q=0.9,en;q=0.5"},signal:AbortSignal.timeout(14000)});
if(!r.ok)return resposta({erro:"O YouTube não liberou a consulta automática. Use a importação manual."},502);
const html=await r.text();if(html.length>12000000)throw Error();
const p=player(html);
const tracks=p?.captions?.playerCaptionsTracklistRenderer?.captionTracks??[];
const ordem=(t:Track)=>{const l=t.languageCode?.toLowerCase()??"";return l==="pt-br"?0:l==="pt"?1:l==="pt-pt"?2:l.startsWith("pt")?3:4;};
const track=[...tracks].filter(t=>t.baseUrl).sort((a,b)=>ordem(a)-ordem(b)||Number(a.kind==="asr")-Number(b.kind==="asr"))[0];
if(!track?.baseUrl)return resposta({erro:"Não foi possível localizar legendas públicas. O vídeo pode não ter transcrição disponível ou o YouTube pode ter limitado a consulta do servidor."},422);
const destino=new URL(track.baseUrl);
if(destino.protocol!=="https:"||destino.hostname!=="www.youtube.com"||destino.port||destino.username||destino.password||destino.pathname!=="/api/timedtext")throw Error();
destino.searchParams.set("fmt","json3");
const legendas=await fetch(destino,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(14000)});
if(!legendas.ok)return resposta({erro:"O YouTube não disponibilizou as legendas ao servidor. Importe o texto manualmente."},502);
const texto=await legendas.text();if(!texto||texto.length>6000000)throw Error();
const dados=JSON.parse(texto) as {events?:{tStartMs?:number;segs?:{utf8?:string}[]}[]};
const trechos:Trecho[]=(dados.events??[]).filter(e=>typeof e.tStartMs==="number"&&Number.isFinite(e.tStartMs)&&Array.isArray(e.segs)).map(e=>({segundos:e.tStartMs!/1000,texto:limparTexto(e.segs!.map(s=>s.utf8??"").join(""))})).filter(e=>e.texto);
if(!trechos.length)return resposta({erro:"A transcrição retornou vazia. Use a importação manual."},422);
return resposta({id,titulo:p?.videoDetails?.title??"",idioma:track.languageCode??"",automatica:track.kind==="asr",...formatar(trechos)});
}catch{return resposta({erro:"Não foi possível obter as legendas automaticamente. Abra o vídeo, copie a opção Mostrar transcrição e importe abaixo."},503);}
}
