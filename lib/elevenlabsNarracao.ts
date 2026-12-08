// Serviço exclusivamente no servidor. Nunca retorna a chave da API ao navegador.
import "server-only";
export const ROBERTA_MODELO="eleven_v4";
type Voz={voice_id:string;name:string};
export class ErroVoz extends Error{}
export async function localizarRoberta():Promise<Voz>{
 const key=process.env.ELEVENLABS_API_KEY?.trim();
 if(!key)throw new ErroVoz("Chave da ElevenLabs ainda não disponível nesta implantação.");
 const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 const nomes=new Set(["roberta smooth and confident","roberta suave e confiante"]);
 const encontradas=new Map<string,Voz>();
 let token="";
 for(let pagina=0;pagina<10;pagina++){
  const q=new URLSearchParams({search:"Roberta",page_size:"100",include_total_count:"false"});
  if(token)q.set("next_page_token",token);
  const r=await fetch("https://api.elevenlabs.io/v2/voices?"+q,{headers:{"xi-api-key":key},cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new ErroVoz("Consulta de vozes recusada pela ElevenLabs (HTTP "+r.status+"). Confira a chave e a permissão Vozes — Ler.");
  const d=await r.json();
  if(!Array.isArray(d.voices))throw new ErroVoz("Resposta de vozes inválida.");
  for(const v of d.voices)if(typeof v.name==="string"&&typeof v.voice_id==="string"&&/^[A-Za-z0-9_-]{10,100}$/.test(v.voice_id)&&nomes.has(normalizar(v.name)))encontradas.set(v.voice_id,{voice_id:v.voice_id,name:v.name});
  if(!d.has_more)break;
  if(typeof d.next_page_token!=="string"||!d.next_page_token||d.next_page_token===token||pagina===9)throw new ErroVoz("Não foi possível concluir a consulta das vozes.");
  token=d.next_page_token;
 }
 if(encontradas.size!==1)throw new ErroVoz(encontradas.size?"Mais de uma Roberta com o mesmo nome. Precisamos confirmar o identificador na biblioteca.":"Roberta – Smooth and Confident não foi encontrada entre as vozes disponíveis. Adicione-a em Minhas vozes na ElevenLabs.");
 return [...encontradas.values()][0];
}
export async function narrarRoberta(texto:string,voz:Voz){
 const key=process.env.ELEVENLABS_API_KEY?.trim();
 if(!key)throw new ErroVoz("Serviço de voz não configurado.");
 const r=await fetch("https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(voz.voice_id)+"?output_format=mp3_44100_64",{method:"POST",headers:{"xi-api-key":key,"Content-Type":"application/json","Accept":"audio/mpeg"},body:JSON.stringify({text:texto,model_id:ROBERTA_MODELO,language_code:"pt",voice_settings:{stability:0.5,similarity_boost:0.75,clone_strength:0}}),signal:AbortSignal.timeout(150000)});
 if(!r.ok)throw new ErroVoz("Geração recusada pela ElevenLabs (HTTP "+r.status+"). Confira os créditos e as permissões. O áudio anterior foi preservado.");
 const bytes=Buffer.from(await r.arrayBuffer());
 if(!r.headers.get("content-type")?.includes("audio/")||bytes.length<100||bytes.length>4000000)throw new ErroVoz("Áudio vazio, inválido ou acima de 4 MB. Reduza o texto. A gravação anterior foi preservada.");
 return bytes;
}
