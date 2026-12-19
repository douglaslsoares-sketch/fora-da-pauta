import { FONTE_ACERVO_PARANA, URL_ACERVO_PARANA } from "./rss-piloto";
import { urlArtigoPermitida } from "./evidencia-atividade";
import type { PublicacaoDeFonte } from "./localizar-publicacoes";

export const PERIODO_PARANA="2022/10";
export const PAGINAS_PARANA=1;
function textoHtml(s:string):string {
  return s.replace(/<[^>]*>/g," ").replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,e=>{
    const mapa:Record<string,string>={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&nbsp;":" "};
    const v=e.toLowerCase();
    if(v in mapa)return mapa[v];
    const n=v.startsWith("&#x")?parseInt(v.slice(3,-1),16):Number(v.slice(2,-1));
    return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):" ";
  }).replace(/\s+/g," ").trim();
}
function atributo(html:string,nome:string):string {
  const m=html.match(new RegExp("\\s"+nome+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i"));
  return m?.[1]??m?.[2]??"";
}
// A amostra verificada contém 50 notícias. O filtro pode retornar apenas a
// parte mais recente do intervalo: não presumir cobertura de todos os dias.
export function extrairAcervoParana(html:string):PublicacaoDeFonte[] {
  const seguro=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|nav|aside|footer|header|form|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const items=new Map<string,PublicacaoDeFonte>();
  let data:string|null=null;
  for(const m of seguro.matchAll(/<article\b([^>]*?)>([\s\S]*?)<\/article\s*>/gi)){
    const classes=atributo(m[1],"class").split(/\s+/);
    if(classes.includes("item-date")){
      const dia=textoHtml(m[2]).match(/^(\d{1,2}) de outubro de 2022$/i);
      const n=Number(dia?.[1]);
      data=Number.isInteger(n)&&n>=1&&n<=7?"2022-10-"+String(n).padStart(2,"0"):null;
      continue;
    }
    if(!classes.includes("item-news"))continue;
    if(!data)throw new Error("Data da matéria fora do piloto");
    const h=m[2].match(/<h3\b[^>]*>\s*<a\b([^>]*?)>([\s\S]*?)<\/a\s*>\s*<\/h3\s*>/i);
    if(!h)throw new Error("Título histórico não reconhecido");
    const href=atributo(h[1],"href");
    const url=href?urlArtigoPermitida(new URL(href,URL_ACERVO_PARANA).href,FONTE_ACERVO_PARANA):null;
    const titulo=textoHtml(h[2]);
    if(!url||titulo.length<8||titulo.length>400||items.has(url))throw new Error("Matéria histórica inválida ou repetida");
    const resumo=m[2].match(/<p\b[^>]*>\s*<a\b([^>]*?)>([\s\S]*?)<\/a\s*>\s*<\/p\s*>/i);
    const resumoUrl=resumo?atributo(resumo[1],"href"):"";
    const texto=resumo&&resumoUrl&&urlArtigoPermitida(new URL(resumoUrl,URL_ACERVO_PARANA).href,FONTE_ACERVO_PARANA)===url?textoHtml(resumo[2]):undefined;
    items.set(url,{url,titulo,texto,publicadaEm:data+"T00:00:00-03:00"});
  }
  if(items.size!==50)throw new Error("Lista histórica incompleta ou não reconhecida");
  return [...items.values()];
}
export async function consultarAcervoParana(fetcher:typeof fetch=fetch):Promise<PublicacaoDeFonte[]> {
  const r=await fetcher(URL_ACERVO_PARANA,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000),headers:{Accept:"text/html"}});
  if(!r.ok||!r.body||!r.headers.get("content-type")?.includes("text/html"))throw new Error("Acervo indisponível");
  const reader=r.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
  let bytes=0,html="";
  try{
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2000000)throw new Error("Limite de leitura");html+=decoder.decode(value,{stream:true});}
    html+=decoder.decode();
  }finally{await reader.cancel().catch(()=>{});}
  return extrairAcervoParana(html);
}
