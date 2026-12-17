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
  const nomes = pessoas.map(pessoa => ({
    id: pessoa.id,
    // Evitar correspondência por prenome isolado; nomes curtos exigem outra estratégia.
    variantes: [...new Set([pessoa.nomeCompleto, pessoa.nomePublico].map(normalizar))]
      .filter(nome => nome.split(" ").length >= 2 && nome.length >= 5),
  }));
  const descobertas: DescobertaPublica[] = [];
  for (const publicacao of publicacoes) {
    const texto = " " + normalizar(publicacao.titulo + " " + (publicacao.texto ?? "")) + " ";
    for (const pessoa of nomes) {
      if (!pessoa.variantes.some(nome => texto.includes(" " + nome + " "))) continue;
      descobertas.push({
        pessoaId: pessoa.id,
        fonteUrl: publicacao.url,
        titulo: publicacao.titulo,
        publicadaEm: publicacao.publicadaEm,
        localizadaEm,
      });
    }
  }
  return prepararPendencias(descobertas);
}
