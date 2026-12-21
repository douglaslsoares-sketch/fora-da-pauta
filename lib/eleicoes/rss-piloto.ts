import { localizarPublicacoes, type PessoaParaPesquisa, type PublicacaoDeFonte } from "./localizar-publicacoes";

// Fonte publicada no catálogo https://agenciabrasil.ebc.com.br/feed/.
// Não aceitar URLs de visitantes nem seguir redirecionamentos.
export const FONTE_PILOTO = "https://agenciabrasil.ebc.com.br/rss/politica/feed.xml";
export const FONTES_AUTOMATICAS = [
  { nome: "Agência Brasil — Política", url: FONTE_PILOTO },
  { nome: "Agência Brasil — Direitos Humanos", url: "https://agenciabrasil.ebc.com.br/rss/direitos-humanos/feed.xml" },
  { nome: "Agência Brasil — Economia", url: "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml" },
  { nome: "Agência Brasil — Últimas notícias", url: "https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml" },
  { nome: "Agência Câmara — Últimas notícias", url: "https://www.camara.leg.br/noticias/rss/ultimas-noticias" },
  { nome: "Agência Senado — Últimas notícias", url: "https://www12.senado.leg.br/noticias/feed/todasnoticias/RSS" },
  // A atuação de interesse público não se limita à editoria de política.
  // Incluir também iniciativas comunitárias, serviços públicos, educação,
  // saúde e acontecimentos judiciais, sem presumir conduta nem mandato.
  { nome: "Agência Brasil — Geral", url: "https://agenciabrasil.ebc.com.br/rss/geral/feed.xml" },
  { nome: "Agência Brasil — Justiça", url: "https://agenciabrasil.ebc.com.br/rss/justica/feed.xml" },
  { nome: "Agência Brasil — Educação", url: "https://agenciabrasil.ebc.com.br/rss/educacao/feed.xml" },
  { nome: "Agência Brasil — Saúde", url: "https://agenciabrasil.ebc.com.br/rss/saude/feed.xml" },
] as const;
// Fonte histórica, não um RSS. O piloto utiliza uma página da consulta
// por data da comunicação institucional do Governo do Paraná.
export const FONTE_ACERVO_PARANA = "Agência Estadual de Notícias — Governo do Paraná";
export const URL_ACERVO_PARANA = "https://www.parana.pr.gov.br/aen/noticias?combine=&field_editoria_target_id=All&created=4&created_range%5Bmin%5D=01%2F10%2F2022&created_range%5Bmax%5D=07%2F10%2F2022&sort_bef_combine=created_DESC&sort_by=created&sort_order=DESC";
export const FONTES_ARTIGOS = [...FONTES_AUTOMATICAS,{nome:FONTE_ACERVO_PARANA,url:URL_ACERVO_PARANA}] as const;
const LIMITE_BYTES = 1_000_000;

// Somente endereços de artigos do próprio domínio cadastrado. Alguns feeds
// institucionais ainda anunciam links HTTP; converter apenas esses para HTTPS.
export function urlPublicacaoDaFonte(url: string, fonteUrl: string): string | null {
  if (!FONTES_ARTIGOS.some(f => f.url === fonteUrl) || url.length > 2000) return null;
  try {
    const artigo = new URL(url);
    if (!["http:", "https:"].includes(artigo.protocol) || artigo.username || artigo.password || artigo.port ||
        artigo.hostname !== new URL(fonteUrl).hostname) return null;
    artigo.protocol = "https:";
    return artigo.href;
  } catch { return null; }
}


function textoXml(valor: string): string {
  return valor.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, entidade => {
      const mapa: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
      if (entidade in mapa) return mapa[entidade];
      const n = entidade.startsWith("&#x") ? parseInt(entidade.slice(3, -1), 16) : Number(entidade.slice(2, -1));
      return Number.isInteger(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : entidade;
    }).trim();
}

// Uma lista de links relacionados pode estar no fim ou no meio da notícia.
// Remover só chamadas independentes depois de um cabeçalho explícito.
// Um parágrafo com texto editorial encerra o bloco e é preservado.
function semChamadasRelacionadas(html:string):string {
  if(!/relacionadas|leia tamb[eé]m/i.test(html))return html;
  let chamadas=false;
  const saida:string[]=[];
  for(const parte of html.split(/\r?\n|<(?:br|\/?(?:p|div|h[1-6]|li|ul|ol|section))\b[^>]*>/gi)){
    const linha=textoXml(parte).trim();
    if(!linha)continue;
    if(/^(?:(?:notícias|matérias)\s+)?relacionadas\s*:?$|^leia também\s*:?$/i.test(linha)){
      chamadas=true;
      continue;
    }
    if(chamadas&&/<a\b/i.test(parte)){
      const semLinks=textoXml(parte.replace(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi,""));
      if(!/[\p{L}\p{N}]/u.test(semLinks))continue;
    }
    chamadas=false;
    saida.push(parte);
  }
  return saida.join("\n");
}

// Limpar a marcação antes que a conversão para texto misture a legenda
// e o crédito da imagem com o parágrafo que vem logo depois.
function textoEditorialRss(valor:string):string {
  const html=valor.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1")
    .replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
    .replace(/<(figure|figcaption|script|style|aside|nav)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ")
    .replace(/<(?:br|\/?(?:p|div|h[1-6]|li))\b[^>]*>/gi,"\n");
  return textoXml(semChamadasRelacionadas(html)).split(/\r?\n/).map(linha=>linha.trim())
    .map(linha=>linha.replace(/(?:^|\s)(?:©|&copy;|(?:fotos?|imagens?|imagem|créditos? (?:da foto|da imagem))\s*:)\s*.*$/iu,"").trim())
    .filter(Boolean).join(" ");
}

// Leitor deliberadamente limitado a RSS com item, title e link textuais.
// XML complexo ou Atom exige adaptador próprio; não processar DTD/entidades externas.
export function lerRssPiloto(xml: string): PublicacaoDeFonte[] {
  if (new TextEncoder().encode(xml).length > LIMITE_BYTES || /<!DOCTYPE|<!ENTITY/i.test(xml) || !/<rss(?:\s|>)/i.test(xml) || !/<\/rss\s*>\s*$/i.test(xml)) {
    throw new Error("Formato RSS não suportado ou resposta inválida");
  }
  const campo = (item: string, nome: string) => {
    const m = item.match(new RegExp("<" + nome + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + nome + "\\s*>", "i"));
    if(!m)return "";
    return nome==="description"||nome==="content:encoded"?textoEditorialRss(m[1]):textoXml(m[1]);
  };
  const publicacoes: PublicacaoDeFonte[] = [];
  for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)) {
    const titulo = campo(m[1], "title");
    const url = campo(m[1], "link");
    if (!titulo || !url) continue;
    const data = Date.parse(campo(m[1], "pubDate"));
    publicacoes.push({ titulo, url, texto: [campo(m[1], "description"), campo(m[1], "content:encoded")].filter(Boolean).join(" "), publicadaEm: Number.isFinite(data) ? new Date(data).toISOString() : undefined });
    if (publicacoes.length >= 200) break;
  }
  if (!publicacoes.length && /<item(?:\s|>)/i.test(xml)) throw new Error("Itens RSS não reconhecidos");
  return publicacoes;
}

// Somente chamada explícita de servidor. Sem agendamento, persistência ou publicação.
export async function consultarRss(url: string, fetcher: typeof fetch = fetch) {
  if (!FONTES_AUTOMATICAS.some(fonte => fonte.url === url)) throw new Error("Fonte não cadastrada");
  const resposta = await fetcher(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000), headers: { Accept: "application/rss+xml, application/xml, text/xml" } });
  if (!resposta.ok || !resposta.body) throw new Error("Fonte RSS indisponível");
  const reader = resposta.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let xml = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > LIMITE_BYTES) throw new Error("Limite de tamanho RSS excedido");
      xml += decoder.decode(value, { stream: true });
    }
    xml += decoder.decode();
  } finally {
    await reader.cancel().catch(()=>{});
  }
  return lerRssPiloto(xml);
}

export async function consultarFontePiloto(pessoas: readonly PessoaParaPesquisa[], fetcher: typeof fetch = fetch) {
  return localizarPublicacoes(pessoas, await consultarRss(FONTE_PILOTO, fetcher), new Date().toISOString());
}


