// Política de voz compartilhada entre o painel e a rota de geração.
const editoriaisRoberta = new Set([
  "o-poder-de-informar",
  "a-engrenagem-invisivel-do-poder",
]);

export function vozEditorialPorSlug(slug: string | null | undefined): "Roberta" | "Marim" {
  return slug && editoriaisRoberta.has(slug) ? "Roberta" : "Marim";
}
