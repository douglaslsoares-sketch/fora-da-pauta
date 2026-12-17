import { FONTES_AUTOMATICAS, urlPublicacaoDaFonte } from "./rss-piloto";

export type ResultadoAnalise = {
  estado: "possivel-atividade" | "somente-mencao" | "texto-indisponivel";
  atividade: string | null;
  evidencia: string | null;
};

const semTexto: ResultadoAnalise = {estado:"texto-indisponivel",atividade:null,evidencia:null};
function normalizar(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/\s+/g," ").trim();
}
function escapar(s: string) { return s.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&"); }
function nomesParaBusca(nomes: readonly string[]) {
  return [...new Set(nomes.map(normalizar).filter(n=>n.split(" ").length>=2 && n.length>=5))].sort((a,b)=>b.length-a.length);
}
function limitarTrecho(s: string, max=25) {
  return s.replace(/\u0000/g,"").trim().split(/\s+/).slice(0,max).join(" ").slice(0,260);
}
function trechoDoNome(frase: string, nomes: string[], max=25) {
  // Usa os termos originais (inclusive acentos), preservando o conteúdo atribuído à fonte.
  const palavras=frase.trim().split(/\s+/);
  const normalizadas=palavras.map(x=>normalizar(x).replace(/[^\p{L}\p{N}]/gu,""));
  for(const nome of nomes) {
    const n=nome.split(" ");
    const i=normalizadas.findIndex((_,j)=>n.every((v,k)=>v===normalizadas[j+k]));
    if(i>=0) {
      const inicio=Math.max(0,i-3);
      return limitarTrecho(palavras.slice(inicio,inicio+max).join(" "),max);
    }
  }
  return limitarTrecho(frase,max);
}

// As regras abaixo são propositalmente estreitas. Não fazem avaliação moral,
// não confirmam identidade nem inferem a data, o mandato ou o ambiente.
const regras = [
  {verbos:"participou|compareceu|esteve",categoria:"Possível participação em atividade pública"},
  {verbos:"prestou homenagem|prestou homenagens|homenageou",categoria:"Possível homenagem pública"},
  {verbos:"apresentou (?:um |uma |o |a )?(?:projeto|proposta|emenda|requerimento)",categoria:"Possível apresentação de iniciativa"},
  {verbos:"votou (?:a favor|contra)",categoria:"Possível posicionamento em votação"},
  {verbos:"declarou|afirmou|disse|anunciou",categoria:"Possível declaração pública"},
];
export function analisarAtividade(paragrafos: readonly string[], nomesOriginais: readonly string[]): ResultadoAnalise {
  const nomes=nomesParaBusca(nomesOriginais);
  if(!nomes.length || !paragrafos.length) return semTexto;
  const alternativa=nomes.map(escapar).join("|");
  const mencao=new RegExp("(?:^|[^\\p{L}\\p{N}])(?:"+alternativa+")(?=$|[^\\p{L}\\p{N}])","u");
  let evidenciaMencao:string|null=null;
  for(const paragrafo of paragrafos.slice(0,150)) {
    const frases=paragrafo.slice(0,12000).split(/(?<=[.!?])\s+(?=[\p{Lu}])/u);
    for(let i=0;i<frases.length;i++) {
      const frase=frases[i], texto=normalizar(frase);
      if(!mencao.test(texto)) continue;
      evidenciaMencao??=trechoDoNome(frase,nomes);
      // A participação em lista é inferida somente quando há uma atribuição explícita
      // no período anterior e o próximo período identifica os integrantes da lista.
      if(i>0 && /^entre el[ae]s[,:]/.test(texto) &&
         /^(?:durante o dia,\s*)?autoridades (?:estiveram|compareceram) [^.!?]{1,120} para prestar homenagens?\b/.test(normalizar(frases[i-1]))) {
        return {estado:"possivel-atividade",atividade:"Possível participação em homenagem pública",
          evidencia:limitarTrecho(frases[i-1],14)+" […] "+trechoDoNome(frase,nomes,10)};
      }
      // Sujeito explícito no começo da frase, sem inferir ações apenas por proximidade.
      if(/[?]/.test(frase) || /[“”"«»]/.test(frase)) continue;
      for(const regra of regras) {
        const sujeito=new RegExp("^(?:(?:a|o) (?:deputad[oa](?: federal| estadual)?|senador[ao]?|ministr[oa]|prefeit[oa]|governador[aa]?|veread[oa]r(?:a)?|ex-deputad[oa]|ex-ministr[oa]) )?(?:"+alternativa+")\\s+(?:"+regra.verbos+")(?:\\s|[.,;:]|$)","u");
        if(sujeito.test(texto)) return {estado:"possivel-atividade",atividade:regra.categoria,evidencia:trechoDoNome(frase,nomes)};
      }
    }
  }
  return evidenciaMencao ? {estado:"somente-mencao",atividade:null,evidencia:evidenciaMencao} : semTexto;
}
function textoHtml(s:string) {
  return s.replace(/<[^>]*>/g," ").replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,entidade=>{
    const mapa: Record<string,string>={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&nbsp;":" "};
    const e=entidade.toLowerCase();
    if(e in mapa) return mapa[e];
    const n=e.startsWith("&#x")?parseInt(e.slice(3,-1),16):Number(e.slice(2,-1));
    return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):" ";
  }).replace(/\s+/g," ").trim();
}
export function extrairParagrafos(html:string):string[] {
  // Nunca usar menus, resultados de busca, rodapés ou conteúdo fora do artigo.
  const seguro=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|nav|aside|footer|header|form|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const artigos=[...seguro.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/gi)];
  if(artigos.length!==1) return [];
  return [...artigos[0][1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)].slice(0,150).map(m=>textoHtml(m[1])).filter(x=>x.length>0);
}
export function urlArtigoPermitida(url:string,fonte:string):string|null {
  const f=FONTES_AUTOMATICAS.find(f=>f.nome===fonte);
  if(!f) return null;
  const segura=urlPublicacaoDaFonte(url,f.url);
  if(!segura) return null;
  const u=new URL(segura);
  // Restrição adicional: somente caminhos de matérias editoriais.
  const rotas:Record<string,RegExp>={
    "agenciabrasil.ebc.com.br": /^\/[\w-]+\/noticia\/\d{4}-\d{2}\/[\w-]+\/?$/,
    "www.camara.leg.br": /^\/noticias\/\d+[-\w]*\/?$/i,
    "www12.senado.leg.br": /^\/noticias\/materias\/\d{4}\/\d{2}\/\d{2}\/[\w-]+\/?$/i,
  };
  if(!rotas[u.hostname]?.test(u.pathname)) return null;
  u.search="";u.hash="";
  return u.href;
}
export async function obterParagrafosArtigo(url:string,fonte:string,fetcher:typeof fetch=fetch):Promise<string[]> {
  const segura=urlArtigoPermitida(url,fonte);
  if(!segura) return [];
  try {
    const r=await fetcher(segura,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000),headers:{Accept:"text/html"}});
    if(!r.ok||!r.body||!r.headers.get("content-type")?.includes("text/html")) return [];
    const reader=r.body.getReader(); const decoder=new TextDecoder();
    let total=0,html="";
    try {
      while(true) {const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>1500000)return [];html+=decoder.decode(value,{stream:true});}
      html+=decoder.decode();
    } finally {await reader.cancel().catch(()=>{});}
    return extrairParagrafos(html);
  } catch {return [];}
}
