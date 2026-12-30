const BASE_CAMARA = "https://dadosabertos.camara.leg.br/api/v2";

export type MateriaRelacionada = {
  identificacao: string;
  ementa: string | null;
  url: string;
};

export type ContextoVotacaoCamara = {
  id: string;
  resultado: string | null;
  abertura: string | null;
  possiveisObjetos: MateriaRelacionada[];
  materiasAfetadas: MateriaRelacionada[];
  totalPossiveis: number;
  totalAfetadas: number;
  fonte: string;
};

export function idVotacaoCamaraValido(id: string): boolean {
  return /^\d{1,12}-\d{1,10}$/.test(id);
}

export function fonteVotacaoCamara(id: string): string | null {
  return idVotacaoCamaraValido(id) ? `${BASE_CAMARA}/votacoes/${id}` : null;
}

export function pertenceACamara(id: string, fonte: string): boolean {
  return fonteVotacaoCamara(id) === fonte;
}

function objeto(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === "object" && !Array.isArray(valor) ? valor as Record<string, unknown> : null;
}

function texto(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  return valor.trim() || null;
}

function numero(valor: unknown): string | null {
  const s = typeof valor === "number" || typeof valor === "string" ? String(valor) : "";
  return /^\d{1,12}$/.test(s) ? s : null;
}

function materias(valor: unknown): MateriaRelacionada[] {
  if (!Array.isArray(valor)) return [];
  const porId = new Map<string, MateriaRelacionada>();
  for (const item of valor) {
    const externo = objeto(item);
    if (!externo) continue;
    const p = objeto(externo.proposicao) ?? objeto(externo.proposicao_) ?? externo;
    const id = numero(p.id ?? p.idProposicao);
    if (!id) continue;
    const sigla = texto(p.siglaTipo);
    const n = numero(p.numero);
    const ano = numero(p.ano);
    const identificacao = sigla && n && ano ? `${sigla} ${n}/${ano}` : `Proposição ${id}`;
    const ementa = texto(p.ementa);
    if (!porId.has(id) || (!porId.get(id)?.ementa && ementa)) {
      porId.set(id, { identificacao, ementa, url: `${BASE_CAMARA}/proposicoes/${id}` });
    }
  }
  return [...porId.values()];
}

export function normalizarContextoVotacaoCamara(id: string, payload: unknown): ContextoVotacaoCamara | null {
  const fonte = fonteVotacaoCamara(id);
  const dados = objeto(objeto(payload)?.dados);
  if (!fonte || !dados || dados.id !== id) return null;
  const possiveis = materias(dados.objetosPossiveis);
  const afetadas = materias(dados.proposicoesAfetadas);
  return {
    id,
    resultado: texto(dados.descricao),
    abertura: texto(objeto(dados.ultimaAberturaVotacao)?.descricao),
    possiveisObjetos: possiveis.slice(0, 20),
    materiasAfetadas: afetadas.slice(0, 20),
    totalPossiveis: possiveis.length,
    totalAfetadas: afetadas.length,
    fonte,
  };
}
