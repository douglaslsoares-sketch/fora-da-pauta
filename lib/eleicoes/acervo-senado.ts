import { urlArtigoPermitida } from "./evidencia-atividade";
import type { PublicacaoDeFonte } from "./localizar-publicacoes";

// Amostras históricas: três páginas verificadas de cada mês selecionado.
// A data no caminho é a de publicação, não necessariamente a do acontecimento.
export const FONTE_ACERVO = "Agência Senado — Últimas notícias";
export const PERIODO_ACERVO = "2026/11";
export const PAGINAS_ACERVO = 3;
export const PERIODOS_ACERVO = [
  {periodo:"2026/11",mes:"Novembro",dias:30},
  {periodo:"2022/10",mes:"Outubro",dias:31},
  {periodo:"2018/10",mes:"Outubro",dias:31},
] as const;
function configuracao(periodo:string) {
  const config=PERIODOS_ACERVO.find(p=>p.periodo===periodo);
  if(!config)throw new Error("Período fora do piloto");
  return config;
}
export function enderecoAcervo(pagina:number,periodo:string=PERIODO_ACERVO):string {
  configuracao(periodo);
  if(!Number.isInteger(pagina)||pagina<1||pagina>PAGINAS_ACERVO)throw new Error("Página fora do piloto");
  return "https://www12.senado.leg.br/noticias/materias/"+periodo+(pagina===1?"":"/lista/"+pagina);
}
function tituloHtml(s:string):string {
  return s.replace(/<[^>]*>/g," ").replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,e=>{
    const mapa:Record<string,string>={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&nbsp;":" "};
    const v=e.toLowerCase();
    if(v in mapa)return mapa[v];
    const n=v.startsWith("&#x")?parseInt(v.slice(3,-1),16):Number(v.slice(2,-1));
    return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):" ";
  }).replace(/\s+/g," ").trim();
}
export function extrairAcervo(html:string,pagina:number,periodo:string=PERIODO_ACERVO):PublicacaoDeFonte[] {
  const config=configuracao(periodo);
  const base=enderecoAcervo(pagina,periodo);
  const seguro=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|nav|aside|footer|header|form|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  if(!new RegExp("Matérias\\s*[-–]\\s*"+config.mes+"\\s+de\\s+"+periodo.slice(0,4),"i").test(tituloHtml(seguro)))throw new Error("Acervo não reconhecido");
  const items=new Map<string,PublicacaoDeFonte>();
  for(const m of seguro.matchAll(/<a\b([^>]*?)>([\s\S]*?)<\/a\s*>/gi)){
    const href=m[1].match(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const titulo=tituloHtml(m[2]);
    if(!href||titulo.length<8||titulo.length>400)continue;
    try {
      const url=urlArtigoPermitida(new URL(href[1]??href[2],base).href,FONTE_ACERVO);
      if(!url)continue;
      const data=new URL(url).pathname.match(/^\/noticias\/materias\/(\d{4}\/\d{2})\/(\d{2})\//);
      if(!data||data[1]!==periodo||Number(data[2])<1||Number(data[2])>config.dias)continue;
      // O caminho informa somente o dia; usar início do dia em Brasília
      // como representação de data, nunca como horário confirmado do fato.
      items.set(url,{url,titulo,publicadaEm:periodo.replace("/","-")+"-"+data[2]+"T00:00:00-03:00"});
    }catch{continue;}
  }
  // As páginas verificadas apresentam 20 entradas cada. Não avançar
  // automaticamente diante de HTML incompleto, repetido ou alterado.
  if(items.size!==20)throw new Error("Lista histórica incompleta ou não reconhecida");
  return [...items.values()];
}
export async function consultarAcervo(pagina:number,periodo:string=PERIODO_ACERVO,fetcher:typeof fetch=fetch):Promise<PublicacaoDeFonte[]> {
  const resposta=await fetcher(enderecoAcervo(pagina,periodo),{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000),headers:{Accept:"text/html"}});
  if(!resposta.ok||!resposta.body||!resposta.headers.get("content-type")?.includes("text/html"))throw new Error("Acervo indisponível");
  const reader=resposta.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
  let bytes=0,html="";
  try {
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1500000)throw new Error("Limite de leitura");html+=decoder.decode(value,{stream:true});}
    html+=decoder.decode();
  }finally{await reader.cancel().catch(()=>{});}
  return extrairAcervo(html,pagina,periodo);
}

