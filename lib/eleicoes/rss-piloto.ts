import { localizarPublicacoes, type PessoaParaPesquisa, type PublicacaoDeFonte } from "./localizar-publicacoes";

// Fonte publicada no catálogo https://agenciabrasil.ebc.com.br/feed/.
// Não aceitar URLs de visitantes nem seguir redirecionamentos.
export const FONTE_PILOTO = "https://agenciabrasil.ebc.com.br/rss/politica/feed.xml";
const LIMITE_BYTES = 1_000_000;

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

// Leitor deliberadamente limitado a RSS com item, title e link textuais.
// XML complexo ou Atom exige adaptador próprio; não processar DTD/entidades externas.
export function lerRssPiloto(xml: string): PublicacaoDeFonte[] {
  if (new TextEncoder().encode(xml).length > LIMITE_BYTES || /<!DOCTYPE|<!ENTITY/i.test(xml) || !/<rss(?:\s|>)/i.test(xml) || !/<\/rss\s*>\s*$/i.test(xml)) {
    throw new Error("Formato RSS não suportado ou resposta inválida");
  }
  const campo = (item: string, nome: string) => {
    const m = item.match(new RegExp("<" + nome + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + nome + "\\s*>", "i"));
    return m ? textoXml(m[1]) : "";
  };
  const publicacoes: PublicacaoDeFonte[] = [];
  for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)) {
    const titulo = campo(m[1], "title");
    const url = campo(m[1], "link");
    if (!titulo || !url) continue;
    const data = Date.parse(campo(m[1], "pubDate"));
    publicacoes.push({ titulo, url, texto: campo(m[1], "description"), publicadaEm: Number.isFinite(data) ? new Date(data).toISOString() : undefined });
    if (publicacoes.length >= 200) break;
  }
  if (!publicacoes.length && /<item(?:\s|>)/i.test(xml)) throw new Error("Itens RSS não reconhecidos");
  return publicacoes;
}

// Somente chamada explícita de servidor. Sem agendamento, persistência ou publicação.
export async function consultarFontePiloto(pessoas: readonly PessoaParaPesquisa[], fetcher: typeof fetch = fetch) {
  const resposta = await fetcher(FONTE_PILOTO, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000), headers: { Accept: "application/rss+xml, application/xml, text/xml" } });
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
    await reader.cancel();
  }
  return localizarPublicacoes(pessoas, lerRssPiloto(xml), new Date().toISOString());
}
