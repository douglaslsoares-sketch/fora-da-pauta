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
  const indice = new Map<string, { id: string; palavras: string[]; completo: string[] }[]>();
  for (const pessoa of pessoas) {
    const nomeCompleto=normalizar(pessoa.nomeCompleto), completo=nomeCompleto.split(" ");
    for (const nome of new Set([nomeCompleto,normalizar(pessoa.nomePublico)])) {
      const palavras = nome.split(" ");
      if (palavras.length < 2 || nome.length < 5) continue;
      const lista = indice.get(palavras[0]) ?? [];
      lista.push({ id: pessoa.id, palavras, completo });
      indice.set(palavras[0], lista);
    }
  }
  const descobertas: DescobertaPublica[] = [];
  for (const publicacao of publicacoes) {
    const ids = new Set<string>();
    // O fim do título e o começo do texto não formam um nome.
    for(const campo of [publicacao.titulo,publicacao.texto??""]){
      const original=campo.normalize("NFC");
      const tokens=Array.from(original.matchAll(/[\p{L}\p{N}]+/gu));
      const termos=tokens.map(t=>normalizar(t[0]));
      for(let i=0;i<termos.length;i++){
        for(const variante of indice.get(termos[i])??[]){
          const {id,palavras,completo}=variante;
          if(ids.has(id)||!palavras.every((palavra,j)=>termos[i+j]===palavra))continue;
          // Um sobrenome composto ou um título seguido de outro sobrenome
          // pode coincidir só em parte com o nome de urna.
          const fim=i+palavras.length, seguinte=tokens[fim], ultimo=tokens[fim-1];
          if(seguinte&&/^\p{Lu}\p{Ll}/u.test(seguinte[0])&&!completo.includes(termos[fim])){
            const separador=original.slice(ultimo.index!+ultimo[0].length,seguinte.index);
            const tituloCurto=palavras.length===2&&/^(?:professor|professora|doutor|doutora|dr|dra)$/.test(palavras[0]);
            // Um nome público como D’Arc pode abrir nomes civis distintos.
            const nomeComApostrofo=palavras.length>=3&&palavras[palavras.length-2]==="d"&&
              /^['’]$/.test(original.slice(tokens[fim-2].index!+1,ultimo.index))&&completo.length>palavras.length;
            if(/^[-‐‑]$/.test(separador)||((tituloCurto||nomeComApostrofo)&&/^\s+$/.test(separador)))continue;
          }
          ids.add(id);
        }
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
