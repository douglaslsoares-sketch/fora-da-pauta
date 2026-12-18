export const NATUREZAS_APURACAO = {
  "nao-classificada": "A classificar",
  "fato-documentado": "Fato documentado",
  "declaracao-publica": "Declaração pública",
  "alegacao": "Alegação ou questionamento",
  "resposta": "Resposta ou esclarecimento",
  "decisao": "Decisão",
  "outro": "Outro registro público",
} as const;

export type NaturezaApuracao = keyof typeof NATUREZAS_APURACAO;
export type RascunhoAtividade = {
  chave: string;
  titulo: string;
  resumo: string;
  dataFato: string | null;
  natureza: NaturezaApuracao;
  notas: string;
  identidadeConferida: boolean;
  fonteConferida: boolean;
  dataConferida: boolean;
  contextoConferido: boolean;
};
export type RascunhoSalvo = RascunhoAtividade & {atualizadoEm:string};

export function validarRascunhoAtividade(valor: unknown): RascunhoAtividade | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  const v = valor as Record<string, unknown>;
  if (typeof v.chave!=="string" || !/^[a-f0-9]{64}$/.test(v.chave)) return null;
  function campo(x:unknown,max:number):string|null {
    return typeof x==="string" && x.length<=max && !x.includes("\u0000") ? x.trim() : null;
  }
  const titulo=campo(v.titulo,200), resumo=campo(v.resumo,2400), notas=campo(v.notas,2400);
  if(titulo===null||titulo.length<3||resumo===null||notas===null||
    typeof v.natureza!=="string"||!Object.prototype.hasOwnProperty.call(NATUREZAS_APURACAO,v.natureza)) return null;
  const dataFato=v.dataFato;
  if(dataFato!==null) {
    if(typeof dataFato!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(dataFato)||!/^[12]/.test(dataFato)) return null;
    const d=new Date(dataFato+"T00:00:00.000Z");
    if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==dataFato) return null;
  }
  if(typeof v.identidadeConferida!=="boolean"||typeof v.fonteConferida!=="boolean"||
    typeof v.dataConferida!=="boolean"||typeof v.contextoConferido!=="boolean"||
    (v.dataConferida && dataFato===null)||(v.fonteConferida&&!resumo)||(v.contextoConferido&&v.natureza==="nao-classificada")) return null;
  return {chave:v.chave,titulo,resumo,notas,dataFato,natureza:v.natureza as NaturezaApuracao,
    identidadeConferida:v.identidadeConferida,fonteConferida:v.fonteConferida,dataConferida:v.dataConferida,contextoConferido:v.contextoConferido};
}
