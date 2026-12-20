import { urlArtigoEstadual, type FonteEstadual } from "./fontes-estaduais";
import type { PublicacaoDeFonte } from "./localizar-publicacoes";

function entidades(s:string):string {
  return s.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,e=>{
    const mapa:Record<string,string>={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&nbsp;":" "};
    const x=e.toLowerCase();if(x in mapa)return mapa[x];
    const n=x.startsWith("&#x")?parseInt(x.slice(3,-1),16):Number(x.slice(2,-1));
    return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):" ";
  });
}
function texto(s:string){return entidades(s.replace(/<[^>]*>/g," ")).replace(/\s+/g," ").trim();}
function atributo(s:string,nome:string){
  const m=s.match(new RegExp("\\s"+nome+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>\"'=<`]+))","i"));
  return entidades(m?.[1]??m?.[2]??m?.[3]??"");
}
function dataNaUrl(url:string,fonte:FonteEstadual):string|undefined {
  const u=new URL(url);
  const m=fonte.uf==="RR"||fonte.uf==="PE"?u.pathname.match(/^\/(\d{4})\/(\d{2})\/(\d{2})\//):null;
  const sp=fonte.uf==="SP"?decodeURIComponent(u.search).match(/^\?(\d{2})\/(\d{2})\/(\d{4})\//):null;
  const data=m?m[1]+"-"+m[2]+"-"+m[3]:sp?sp[3]+"-"+sp[2]+"-"+sp[1]:null;
  if(!data)return undefined;
  const d=new Date(data+"T00:00:00Z");
  return Number.isFinite(d.getTime())&&d.toISOString().startsWith(data)?data+"T00:00:00-03:00":undefined;
}
export function extrairNoticiasEstaduais(html:string,fonte:FonteEstadual):PublicacaoDeFonte[] {
  const seguro=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|nav|aside|footer|header|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const noticias=new Map<string,{publicacao:PublicacaoDeFonte;prioridade:number}>();
  for(const m of seguro.matchAll(/<a\b([^>]*?)>([\s\S]*?)<\/a\s*>/gi)){
    // A listagem oficial da Alepa usa onNoticiaClick(id, "slug") nos títulos,
    // sem href. Reconstruir somente a rota pública conhecida; nunca executar JS.
    const envolto=/<h[1-6]\b[^>]*>\s*$/i.test(seguro.slice(Math.max(0,m.index!-300),m.index));
    const chamada=fonte.uf==="PA"&&envolto?atributo(m[1],"onclick").match(/^\s*onNoticiaClick\(\s*(\d+)\s*,\s*(["'])([\w-]+)\2\s*\)\s*;?\s*$/):null;
    const href=atributo(m[1],"href")|| (chamada?`/Comunicacao/Noticia/${chamada[1]}/${chamada[3]}`:"");
    const url=href?urlArtigoEstadual(href,fonte):null;
    if(!url)continue;
    const h=m[2].match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/i);
    // Em portais com URLs WordPress genéricas, aceitar somente links de títulos
    // no arquivo de notícias, não os links de serviços ou navegação.
    if(fonte.tituloRestrito&&!h&&!envolto)continue;
    const titulo=texto(h?.[1]??m[2]);
    if(titulo.length<12||titulo.length>400||/^(?:leia|saiba|veja|acesse|confira|clique|notícias|mais notícias)(?:\s+(?:mais|aqui|notícias|a matéria|na íntegra))?[.!… ]*$/i.test(titulo))continue;
    const prioridade=h||envolto?2:1;
    if((noticias.get(url)?.prioridade??0)>=prioridade)continue;
    const resumo=h?m[2].match(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/i):null;
    noticias.set(url,{prioridade,publicacao:{url,titulo,texto:resumo?texto(resumo[1]).slice(0,1000):undefined,publicadaEm:dataNaUrl(url,fonte)}});
  }
  // Ausência de links reconhecidos pode ser erro de formato, não ausência de notícias.
  if(noticias.size<(fonte.minimo??3))throw new FalhaListaEstadual("Estrutura da listagem não reconhecida");
  return [...noticias.values()].slice(0,30).map(n=>n.publicacao);
}
// Motivos estáveis e seguros: não expor exceções de rede, cabeçalhos ou URLs de redirecionamento.
class FalhaListaEstadual extends Error {}
// Portais antigos podem declarar charset no HTML em vez do Content-Type.
// A Alesp declara ISO-8859-1 e é interpretada pelos navegadores como Windows-1252.
export function decodificarHtmlEstadual(bytes:Uint8Array,tipo:string,uf?:string):string {
  const prefixo=new TextDecoder("windows-1252").decode(bytes.subarray(0,8192));
  const meta=[...prefixo.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)]
    .map(m=>atributo(m[0],"charset")||atributo(m[0],"content").match(/charset\s*=\s*([\w-]+)/i)?.[1])
    .find(Boolean);
  const charset=(tipo.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1]??meta??"utf-8").toLowerCase();
  if(!["utf-8","utf8","iso-8859-1","windows-1252","latin1"].includes(charset))throw new FalhaListaEstadual("Codificação da página não suportada");
  try{return new TextDecoder(charset,{fatal:true}).decode(bytes);}catch{
    if(uf==="SP"&&["utf-8","utf8"].includes(charset)&&(!meta||/^(?:iso-8859-1|windows-1252|latin1)$/i.test(meta)))return new TextDecoder("windows-1252").decode(bytes);
    throw new FalhaListaEstadual("Codificação da página inválida");
  }
}
export function diagnosticoListaEstadual(erro:unknown):string {
  return erro instanceof FalhaListaEstadual?erro.message:"Falha de conexão com o portal";
}
export async function consultarFonteEstadual(fonte:FonteEstadual,fetcher:typeof fetch=fetch):Promise<PublicacaoDeFonte[]> {
  const signal=AbortSignal.timeout(8000);
  try {
    const r=await fetcher(fonte.url,{redirect:"manual",cache:"no-store",signal,headers:{Accept:"text/html,application/xhtml+xml"}});
    if(r.status>=300&&r.status<400){await r.body?.cancel();throw new FalhaListaEstadual("Redirecionamento não cadastrado");}
    if(!r.ok){await r.body?.cancel();throw new FalhaListaEstadual("Servidor respondeu HTTP "+r.status);}
    const tipo=r.headers.get("content-type")??"";
    if(!r.body||!/(?:text\/html|application\/xhtml\+xml)/i.test(tipo)){
      await r.body?.cancel();throw new FalhaListaEstadual("Resposta não contém uma página HTML");
    }
    const reader=r.body.getReader(),partes:Uint8Array[]=[];
    let bytes=0;
    try {
      while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2000000)throw new FalhaListaEstadual("Página excede o limite de leitura");partes.push(value);}
    }finally{await reader.cancel().catch(()=>{});}
    const conteudo=new Uint8Array(bytes);let pos=0;for(const parte of partes){conteudo.set(parte,pos);pos+=parte.byteLength;}
    return extrairNoticiasEstaduais(decodificarHtmlEstadual(conteudo,tipo,fonte.uf),fonte);
  }catch(erro){
    if(signal.aborted)throw new FalhaListaEstadual("Tempo limite de consulta atingido");
    if(erro instanceof FalhaListaEstadual)throw erro;
    throw new FalhaListaEstadual("Falha de conexão com o portal");
  }
}

