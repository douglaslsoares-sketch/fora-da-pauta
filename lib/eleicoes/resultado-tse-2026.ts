import type { Candidatura } from "../../data/eleicoes/tipos";

export const FONTE_RESULTADO_TSE_2026 = "https://dadosabertos.tse.jus.br/dataset/candidatos-2026";
type Resultado = NonNullable<Candidatura["resultadoEleitoral"]>;
export type RetratoTse = {
  versao: number;
  baseGitBlobSha: string;
  fonteOficial: string;
  auditoria: { resultadosAssociados: number; identidadesEmRevisao: number };
  grupos: { resultado: Resultado; ids: string[] }[];
  idsEmRevisao: string[];
};
export function associarResultadosEleitorais(base: Candidatura[], retrato: RetratoTse, shaBase: string): Candidatura[] {
  // O retrato foi validado contra uma versão específica do cadastro.
  // Alterar a base exige refazer a conferência, não reaproveitar vínculos antigos.
  if (retrato.versao !== 1 || shaBase !== retrato.baseGitBlobSha) {
    console.warn("Base eleitoral divergente do retrato auditado do TSE; resultados em revisão.");
    return base.map(p => ({...p, resultadoEleitoral: undefined, resultadoEleitoralEmRevisao: true}));
  }
  const resultados = new Map<string, Resultado>();
  const revisao = new Set(retrato.idsEmRevisao);
  for (const grupo of retrato.grupos) {
    for (const id of grupo.ids) {
      if (resultados.has(id) || revisao.has(id)) throw new Error("Resultado eleitoral duplicado ou em revisão");
      resultados.set(id, grupo.resultado);
    }
  }
  if (resultados.size !== retrato.auditoria.resultadosAssociados || revisao.size !== retrato.auditoria.identidadesEmRevisao) throw new Error("Retrato eleitoral inconsistente");
  return base.map(p => ({
    ...p,
    resultadoEleitoral: resultados.get(p.id),
    resultadoEleitoralEmRevisao: revisao.has(p.id),
  }));
}

export function venceuEleicao2026(pessoa: Candidatura): boolean {
  if (pessoa.eleicao !== 2026 || pessoa.resultadoEleitoralEmRevisao) return false;
  const r = pessoa.resultadoEleitoral;
  if (!r) return false;
  const rotulo = r.situacaoTse.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim();
  return (r.codigoTse === "1" && rotulo === "ELEITO") ||
         (r.codigoTse === "2" && rotulo === "ELEITO POR QP") ||
         (r.codigoTse === "3" && rotulo === "ELEITO POR MEDIA");
}

export function rotuloResultado2026(pessoa: Candidatura): string {
  if (pessoa.resultadoEleitoralEmRevisao) return "Resultado em revisão de identidade";
  if (venceuEleicao2026(pessoa)) return "Eleição de 2026: vitória confirmada";
  const texto = (pessoa.resultadoEleitoral?.situacaoTse ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim();
  if (texto === "NAO ELEITO") return "Não se elegeu em 2026";
  if (texto === "SUPLENTE") return "Suplente em 2026";
  if (/2\s*[º°O]?\s*TURNO|SEGUNDO TURNO/.test(texto)) return "Classificação para o segundo turno — desfecho não confirmado na base";
  return "Resultado de 2026 ainda não confirmado";
}
