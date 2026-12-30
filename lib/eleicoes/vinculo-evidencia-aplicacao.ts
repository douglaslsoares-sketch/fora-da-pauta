export type ContextoAplicacao = {
  ibge: string;
  codigo: string;
  numero: string;
  fonteCGU: string;
  fonteConvenios: string;
  conflito?: boolean;
  shaPacote?: string;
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

// A transição de uma versão só autoriza consultar documentos históricos
// quando o pacote estadual completo (não apenas um valor) foi revalidado
// como idêntico. A fonte dos documentos continua sendo a versão arquivada.
export type PonteAplicacao = {
  ibge:string; fonteCGU:string; conveniosArquivados:string; conveniosAtuais:string;
  pacoteArquivado:string; pacoteAtual:string; validacaoDelta:string;
};

export function contextoAplicacaoArquivado(c:ContextoAplicacao, p:PonteAplicacao):ContextoAplicacao {
  if (!c.conflito && c.ibge===p.ibge && c.fonteCGU===p.fonteCGU &&
    shaValido(c.fonteCGU) && shaValido(p.conveniosArquivados) &&
    shaValido(p.conveniosAtuais) && c.fonteConvenios===p.conveniosAtuais &&
    shaValido(p.pacoteArquivado) && shaValido(p.validacaoDelta) &&
    p.pacoteArquivado===p.pacoteAtual && c.shaPacote===p.pacoteAtual) {
    return {...c,fonteConvenios:p.conveniosArquivados};
  }
  return c;
}

export type MedicaoConvenio = {total:number;realizado:number;percentual:number};
export type BaseMedicaoNacional = {
  fonteCGU:string;
  fonteConvenios:{sha256:string};
  fonteMedicoes:{sha256:string};
  pacotes:Record<string,string>;
  instrumentos:Record<string,{medicao:MedicaoConvenio;vinculos:readonly (readonly string[])[]}>;
};

export function medicaoNacionalValida(c:ContextoAplicacao,b:BaseMedicaoNacional,uf:string):MedicaoConvenio|null {
  if(c.conflito || !/^\d{7}$/.test(c.ibge) || !/^\d{12}$/.test(c.codigo) ||
    !/^\d{5,12}$/.test(c.numero) || !/^[A-Z]{2}$/.test(uf) ||
    !shaValido(c.fonteCGU) || b.fonteCGU!==c.fonteCGU ||
    !shaValido(c.fonteConvenios) || b.fonteConvenios.sha256!==c.fonteConvenios ||
    !shaValido(b.fonteMedicoes.sha256) || !c.shaPacote || !shaValido(c.shaPacote) ||
    b.pacotes[uf]!==c.shaPacote) return null;
  const item=b.instrumentos[c.numero];
  if(!item || !item.vinculos.some(v=>v[0]===c.ibge && v[1]===c.codigo)) return null;
  const m=item.medicao;
  if(!Number.isSafeInteger(m.total) || !Number.isSafeInteger(m.realizado) ||
    m.total<=0 || m.realizado<0 || m.realizado>m.total ||
    !Number.isFinite(m.percentual) || m.percentual<0 || m.percentual>100 ||
    Math.abs(m.realizado/m.total*100-m.percentual)>0.010000001)return null;
  return m;
}
