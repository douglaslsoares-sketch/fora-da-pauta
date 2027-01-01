/** Interpreta consultas simples sem mudar o significado dos dados eleitorais. */
const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[?!.,;:]+/g, " ").replace(/\s+/g, " ").trim();

export function parametrosRepresentantes(texto: string, pagina: number): URLSearchParams {
  const termo = normalizar(texto);
  const parametros = new URLSearchParams({ pagina: String(pagina), escopo: "acompanhamento", municipais: "1" });

  // Consultas municipais só abrangem locais de fato existentes na base.
  if (/\blondrina\b/.test(termo) && /\b(vereador(?:es|as?)?|prefeit[oa]s?|representantes|vice[- ]prefeit[oa]s?)\b/.test(termo)) {
    const cargos = new Set<string>();
    if (/\bvereador(?:es|as?)?\b/.test(termo)) cargos.add("vereador");
    if (/\bvice[- ]prefeit[oa]s?\b/.test(termo)) cargos.add("vice-prefeito");
    if (/\bprefeit[oa]s?\b/.test(termo.replace(/\bvice[- ]prefeit[oa]s?\b/g, ""))) cargos.add("prefeito");
    if (/\brepresentantes\b/.test(termo)) {
      cargos.add("prefeito"); cargos.add("vice-prefeito"); cargos.add("vereador");
    }
    parametros.set("municipio", "Londrina");
    parametros.set("cargos", [...cargos].join(","));
    return parametros;
  }

  const nome = termo.replace(/^(?:quem (?:e|foi)|qual (?:e )?a trajetoria d[aeo]|(?:quero|gostaria de) conhecer|conhecer)\s+(?:(?:o|a)\s+)?/, "").trim();
  parametros.set("q", nome || texto.trim());
  return parametros;
}
