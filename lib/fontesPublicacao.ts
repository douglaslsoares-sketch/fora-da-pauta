export type TrechoFonte = { texto: string; href?: string };

/** Mantém a referência integral e transforma somente URLs HTTP(S) válidas em links. */
export function trechosFonte(fonte: string): TrechoFonte[] {
  const trechos: TrechoFonte[] = [];
  const urls = /https?:\/\/[^\s<>"']+/gi;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = urls.exec(fonte)) !== null) {
    const bruto = match[0];
    let url = bruto.replace(/[.,;:!?]+$/, "");
    // Mantém parênteses equilibrados dentro de URLs, retirando apenas os fechamentos do texto.
    while (url.endsWith(")") && (url.match(/\)/g)?.length ?? 0) > (url.match(/\(/g)?.length ?? 0)) url = url.slice(0, -1);
    while (url.endsWith("]") && (url.match(/\]/g)?.length ?? 0) > (url.match(/\[/g)?.length ?? 0)) url = url.slice(0, -1);
    let valido = false;
    try {
      const destino = new URL(url);
      valido = (destino.protocol === "http:" || destino.protocol === "https:") && !!destino.hostname && !destino.username && !destino.password;
    } catch {}
    if (!valido) continue;
    if (match.index > cursor) trechos.push({ texto: fonte.slice(cursor, match.index) });
    trechos.push({ texto: url, href: url });
    cursor = match.index + url.length;
  }
  if (cursor < fonte.length) trechos.push({ texto: fonte.slice(cursor) });
  return trechos;
}
