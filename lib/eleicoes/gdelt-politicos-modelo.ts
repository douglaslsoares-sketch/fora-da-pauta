import { localizarPublicacoes, type PessoaParaPesquisa, type PublicacaoDeFonte } from "./localizar-publicacoes";
import { urlReferenciaWeb, PREFIXO_GDELT } from "./referencia-web";

export const GDELT_URL="https://api.gdeltproject.org/api/v2/doc/doc";
export const GDELT_PROJETO="https://www.gdeltproject.org/";
export const TAMANHO_LOTE_GDELT=8;
const MAX_ARTIGOS=100;

function nomeConsulta(nome:string):string {
  return nome.normalize("NFC").replace(/[^\p{L}\p{M}\p{N}\s'-]/gu," ").replace(/\s+/g," ").trim();
}

export function construirConsultaGdelt(pessoas:readonly PessoaParaPesquisa[]):URL {
  if(!pessoas.length||pessoas.length>TAMANHO_LOTE_GDELT)throw new Error("Lote inválido");
  const nomes=[...new Set(pessoas.flatMap(p=>[p.nomePublico,p.nomeCompleto]).map(nomeConsulta)
    .filter(n=>n.length>=5&&n.length<=120&&n.split(" ").length>=2).map(n=>n.toUpperCase()))];
  if(!nomes.length)throw new Error("Não há nomes completos para pesquisa");
  const consulta=nomes.length===1?'"'+nomes[0]+'"':"("+nomes.map(n=>'"'+n+'"').join(" OR ")+")";
  const url=new URL(GDELT_URL);
  url.search=new URLSearchParams({query:consulta,mode:"ArtList",format:"json",maxrecords:String(MAX_ARTIGOS),timespan:"60d",sort:"DateDesc"}).toString();
  return url;
}

export type ArtigoGdelt={url:string;titulo:string;fonte:string};
export function lerArtigosGdelt(valor:unknown):ArtigoGdelt[] {
  if(!valor||typeof valor!=="object"||Array.isArray(valor)||!("articles" in valor)||!Array.isArray(valor.articles))throw new Error("Resposta GDELT inválida");
  const refs=new Map<string,ArtigoGdelt>();
  for(const item of valor.articles.slice(0,MAX_ARTIGOS)){
    if(!item||typeof item!=="object")continue;
    const url=urlReferenciaWeb(item.url),titulo=typeof item.title==="string"?[...item.title.replace(/\u0000/g,"").trim()].slice(0,400).join(""):"";
    if(!url||!titulo||refs.has(url))continue;
    refs.set(url,{url,titulo,fonte:PREFIXO_GDELT+new URL(url).hostname});
  }
  // seendate é o instante de indexação, não a publicação ou a data do fato.
  return [...refs.values()];
}

// O resultado agrupado não informa qual nome acionou a busca. Somente
// vincular se o título contiver o nome público/civil, e sempre como hipótese.
export function localizarReferenciasGdelt(pessoas:readonly PessoaParaPesquisa[],artigos:readonly ArtigoGdelt[],agora:string){
  const publicacoes:PublicacaoDeFonte[]=artigos.map(a=>({url:a.url,titulo:a.titulo}));
  const porUrl=new Map(artigos.map(a=>[a.url,a.fonte]));
  return localizarPublicacoes(pessoas,publicacoes,agora).map(p=>({...p,fonte:porUrl.get(p.descoberta.fonteUrl)??PREFIXO_GDELT+new URL(p.descoberta.fonteUrl).hostname}));
}

export class FalhaGdelt extends Error {
  constructor(readonly motivo:"limite"|"indisponivel"|"formato"){super(motivo);}
}

export async function consultarGdelt(pessoas:readonly PessoaParaPesquisa[],fetcher:typeof fetch=fetch):Promise<ArtigoGdelt[]> {
  const url=construirConsultaGdelt(pessoas);
  let resposta:Response;
  try {
    resposta=await fetcher(url,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(13000),headers:{Accept:"application/json"}});
  }catch{throw new FalhaGdelt("indisponivel");}
  if(resposta.status===429){await resposta.body?.cancel().catch(()=>{});throw new FalhaGdelt("limite");}
  if(!resposta.ok||!resposta.body){await resposta.body?.cancel().catch(()=>{});throw new FalhaGdelt("indisponivel");}
  const leitor=resposta.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
  let texto="",bytes=0;
  try {
    while(true){
      const {value,done}=await leitor.read();if(done)break;
      bytes+=value.byteLength;if(bytes>1000000)throw new FalhaGdelt("formato");
      texto+=decoder.decode(value,{stream:true});
    }
    texto+=decoder.decode();
    return lerArtigosGdelt(JSON.parse(texto));
  } catch(erro){if(erro instanceof FalhaGdelt)throw erro;throw new FalhaGdelt("formato");}
  finally {await leitor.cancel().catch(()=>{});}
}
