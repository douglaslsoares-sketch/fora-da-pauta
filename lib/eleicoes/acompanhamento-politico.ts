import "server-only";
import { candidaturas } from "@/data/eleicoes/candidaturas";
import { rotuloResultado2026, venceuEleicao2026 } from "./resultado-tse-2026";
import type { Candidatura } from "@/data/eleicoes/tipos";

// A seleção acompanha pessoas que participaram das eleições, não só vencedores.
// A candidatura é o identificador público da fonte; a identidade política
// consolidada, quando confirmada, permanece vinculada no banco do Telegram.
export const candidaturasPorId = new Map(candidaturas.map(p => [p.id, p]));
export const idsAcompanhaveis = new Set(candidaturas.map(p => p.id));
export const idsEleitosEm2026 = new Set(candidaturas.filter(venceuEleicao2026).map(p => p.id));

export function situacaoEleitoral2026(pessoa: Candidatura): string {
  // Não inferir posse ou exercício a partir da eleição.
  return rotuloResultado2026(pessoa);
}
