export type ContextoAplicacao = {
  ibge: string;
  codigo: string;
  numero: string;
  fonteCGU: string;
  fonteConvenios: string;
  conflito?: boolean;
};

export type BaseAplicacao = {
  ibge: string;
  fontesCGU: readonly string[];
  fontesConvenios: readonly string[];
  vinculos: readonly {codigo:string;numero:string}[];
};

const shaValido = (v:string) => /^[a-f0-9]{64}$/.test(v);

// Sem aproximação por nome, valor ou ano. As versões das fontes e o vínculo
// municipal precisam coincidir antes de reutilizar uma evidência documental.
export function vinculoAplicacaoValido(c: ContextoAplicacao, b: BaseAplicacao): boolean {
  return !c.conflito &&
    /^\d{7}$/.test(c.ibge) && c.ibge===b.ibge &&
    /^\d{12}$/.test(c.codigo) && /^\d{5,12}$/.test(c.numero) &&
    shaValido(c.fonteCGU) && shaValido(c.fonteConvenios) &&
    b.fontesCGU.length>0 && b.fontesCGU.every(s=>s===c.fonteCGU) &&
    b.fontesConvenios.length>0 && b.fontesConvenios.every(s=>s===c.fonteConvenios) &&
    b.vinculos.some(v=>v.codigo===c.codigo && v.numero===c.numero);
}
