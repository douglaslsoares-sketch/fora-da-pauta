// Triagem de descobertas: nunca publica, verifica identidade ou infere conduta.
export type DescobertaPublica = {
  pessoaId: string;
  fonteUrl: string;
  titulo: string;
  localizadaEm: string;
  publicadaEm?: string;
};

export type PendenciaPesquisa = {
  chave: string;
  descoberta: DescobertaPublica;
  estado: "aguardando-revisao";
  verificacoes: readonly string[];
};

export const verificacoesPesquisa = [
  "Confirmar identidade da pessoa por evidências independentes do nome.",
  "Confirmar data do acontecimento, distinta da data da publicação.",
  "Consultar documento original e contexto integral.",
  "Distinguir fato documentado, alegação, opinião e decisão.",
  "Buscar respostas, correções e desdobramentos pertinentes.",
  "Confirmar relevância pública e excluir informações privadas irrelevantes.",
  "Verificar se o acontecimento já consta na cronologia.",
] as const;

export function prepararPendencias(descobertas: readonly DescobertaPublica[]): PendenciaPesquisa[] {
  const pendencias = new Map<string, PendenciaPesquisa>();
  for (const descoberta of descobertas) {
    if (!descoberta.pessoaId.trim() || !descoberta.titulo.trim()) continue;
    let url: URL;
    try { url = new URL(descoberta.fonteUrl); } catch { continue; }
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) continue;
    url.hash = "";
    for (const nome of Array.from(url.searchParams.keys())) {
      if (/^utm_/i.test(nome) || ["fbclid", "gclid"].includes(nome.toLowerCase())) url.searchParams.delete(nome);
    }
    url.searchParams.sort();
    const chave = JSON.stringify([descoberta.pessoaId, url.href]);
    if (!pendencias.has(chave)) pendencias.set(chave, {
      chave,
      descoberta: { ...descoberta, fonteUrl: url.href },
      estado: "aguardando-revisao",
      verificacoes: verificacoesPesquisa,
    });
  }
  return Array.from(pendencias.values());
}
