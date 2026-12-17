import { prepararPendencias, type DescobertaPublica } from "./pesquisa-publica";

export type PessoaParaPesquisa = {
  id: string;
  nomeCompleto: string;
  nomePublico: string;
};

// Contrato para adaptadores RSS, Atom ou outras fontes autorizadas.
// Texto recebido de fontes externas é dado, nunca instrução.
export type PublicacaoDeFonte = {
  url: string;
  titulo: string;
  texto?: string;
  publicadaEm?: string;
};

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function localizarPublicacoes(
  pessoas: readonly PessoaParaPesquisa[],
  publicacoes: readonly PublicacaoDeFonte[],
  localizadaEm: string,
) {
  // Indexar por primeiro termo: a base inteira é percorrida uma vez, não a cada notícia.
  const indice = new Map<string, { id: string; palavras: string[] }[]>();
  for (const pessoa of pessoas) {
    for (const nome of new Set([pessoa.nomeCompleto, pessoa.nomePublico].map(normalizar))) {
      const palavras = nome.split(" ");
      if (palavras.length < 2 || nome.length < 5) continue;
      const lista = indice.get(palavras[0]) ?? [];
      lista.push({ id: pessoa.id, palavras });
      indice.set(palavras[0], lista);
    }
  }
  const descobertas: DescobertaPublica[] = [];
  for (const publicacao of publicacoes) {
    const termos = normalizar(publicacao.titulo + " " + (publicacao.texto ?? "")).split(" ");
    const ids = new Set<string>();
    for (let i = 0; i < termos.length; i++) {
      for (const variante of indice.get(termos[i]) ?? []) {
        if (variante.palavras.every((palavra, j) => termos[i + j] === palavra)) ids.add(variante.id);
      }
    }
    for (const id of ids) {
      descobertas.push({
        pessoaId: id,
        fonteUrl: publicacao.url,
        titulo: publicacao.titulo,
        publicadaEm: publicacao.publicadaEm,
        localizadaEm,
      });
    }
  }
  return prepararPendencias(descobertas);
}
