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

type Mudanca = { baseVigente: string | number; fonteTse: string | number };
type Correcao = { id: string; campos: { numero?: Mudanca; nomeCompleto?: Mudanca }; resultadoNaFonte: Resultado; criterio: string };
export type ReconciliacaoTse = {
  versao: number;
  baseGitBlobSha: string;
  sha256Zip: string;
  fonteOficial: string;
  correcoes: Correcao[];
  novas: Candidatura[];
};

export function reconciliarCadastro(
  base: Candidatura[], retrato: RetratoTse, shaBase: string, revisao: ReconciliacaoTse,
): Candidatura[] {
  const associados = associarResultadosEleitorais(base, retrato, shaBase);
  const auditoria = retrato.auditoria as RetratoTse["auditoria"] & { sha256Zip?: string; candidaturasNovasNaFonte?: number };
  // Uma revisão não é transportada para outro cadastro nem outro ZIP.
  if (revisao.versao !== 1 || shaBase !== revisao.baseGitBlobSha || shaBase !== retrato.baseGitBlobSha ||
      !auditoria.sha256Zip || revisao.sha256Zip !== auditoria.sha256Zip ||
      revisao.fonteOficial !== retrato.fonteOficial) {
    console.warn("Reconciliação cadastral incompatível com o retrato oficial; revisão não aplicada.");
    return associados;
  }
  const idsBase = new Set(base.map(p => p.id));
  const pendentes = new Set(retrato.idsEmRevisao);
  const correcoes = new Map<string, Correcao>();
  const idsNovos = new Set<string>();
  for (const c of revisao.correcoes) {
    const campos = Object.keys(c.campos);
    if (campos.length !== 1 || !pendentes.has(c.id) || !idsBase.has(c.id) ||
        correcoes.has(c.id) || !c.criterio || !c.resultadoNaFonte) {
      throw Error("Correção cadastral inconsistente com a revisão eleitoral");
    }
    const campo = campos[0];
    if (campo !== "numero" && campo !== "nomeCompleto") throw Error("Campo cadastral não autorizado");
    // Mudanças de nome têm revisão individual. Um número sozinho nunca vincula históricos.
    if (campo === "nomeCompleto" && c.id !== "80002549451") throw Error("Nome sem revisão individual");
    const m = c.campos[campo]!;
    if ((campo === "numero" && (typeof m.fonteTse !== "number" || !Number.isInteger(m.fonteTse))) ||
        (campo === "nomeCompleto" && (typeof m.fonteTse !== "string" || !m.fonteTse.trim()))) throw Error("Valor cadastral inválido");
    correcoes.set(c.id,c);
  }
  if (revisao.novas.length !== auditoria.candidaturasNovasNaFonte) throw Error("Cobertura das novas fichas divergente");
  for (const p of revisao.novas) {
    if (!/^\d{8,20}$/.test(p.id) || idsBase.has(p.id) || idsNovos.has(p.id) ||
        p.eleicao !== 2026 || !p.nomeCompleto || !p.nomeUrna || !p.resultadoEleitoral ||
        p.resultadoEleitoralEmRevisao || !p.fonteOficial) throw Error("Nova ficha eleitoral inválida ou duplicada");
    idsNovos.add(p.id);
  }
  return [...associados.map(p => {
    const c = correcoes.get(p.id);
    if (!c) return p;
    if (c.campos.numero) {
      if (c.campos.numero.baseVigente !== p.numero) throw Error("Número anterior divergente");
      return {...p, numero: c.campos.numero.fonteTse as number, resultadoEleitoral: c.resultadoNaFonte, resultadoEleitoralEmRevisao: false};
    }
    const m = c.campos.nomeCompleto!;
    if (m.baseVigente !== p.nomeCompleto) throw Error("Nome anterior divergente");
    return {...p, nomeCompleto: m.fonteTse as string, resultadoEleitoral: c.resultadoNaFonte, resultadoEleitoralEmRevisao: false};
  }), ...revisao.novas.map(p => p.situacaoTse.startsWith("#") ? {...p, situacao: "nao-informada" as const} : p)];
}
