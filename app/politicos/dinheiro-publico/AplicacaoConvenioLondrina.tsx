import type { ReactNode } from "react";
import ponte from "@/data/eleicoes/gerado/ponte-aplicacao-londrina.json";
import dadosLondrina from "@/data/eleicoes/gerado/emendas-londrina.json";
import resultados from "@/data/eleicoes/gerado/resultados-convenios-londrina.json";
import execucao from "@/data/eleicoes/gerado/execucao-convenios-londrina.json";
import { vinculoAplicacaoValido, contextoAplicacaoArquivado, type ContextoAplicacao } from "@/lib/eleicoes/vinculo-evidencia-aplicacao";
import { ResultadosConvenio, temEvidenciaResultado } from "./ResultadosConvenio";
import { DocumentosExecucaoConvenio, FonteExecucao } from "./ExecucaoConvenio";

const base = {
  ibge: dadosLondrina.ibge,
  fontesCGU: [dadosLondrina.fonte.sha256, resultados.fonteCGU, execucao.fonteCGU],
  fontesConvenios: [resultados.fonteVinculo.sha256, execucao.fontes.find(f=>f.nome==="convenios" && f.ok)?.fonte?.sha256 ?? ""],
  vinculos: dadosLondrina.convenios,
};

export function aplicacaoPilotoValida(c: ContextoAplicacao): boolean {
  return vinculoAplicacaoValido(contextoAplicacaoArquivado(c,ponte),base) &&
    resultados.instrumentos.some(x=>x.numero===c.numero) &&
    execucao.instrumentos.some(x=>x.numero===c.numero);
}

export function evidenciaAplicacaoPiloto(c: ContextoAplicacao): boolean {
  return aplicacaoPilotoValida(c) && temEvidenciaResultado(c.numero);
}

export function AplicacaoConvenioLondrina({contexto,medicaoAtual}:{contexto:ContextoAplicacao;medicaoAtual?:ReactNode}) {
  if(!aplicacaoPilotoValida(contexto)) return null;
  return <div className="mt-3 space-y-3 rounded-lg border border-[#4C617C] p-3">
    <p className="font-semibold">Convênio {contexto.numero}</p>
    <p className="text-xs text-slate-300">Recorte documental de Londrina, consultado em 28/12/2026. Os vínculos do Paraná permaneceram idênticos na atualização nacional. Os documentos correspondem ao instrumento inteiro, não apenas à emenda.</p>
    {medicaoAtual}
    <ResultadosConvenio numero={contexto.numero} ocultarMedicao={!!medicaoAtual}/>
    <DocumentosExecucaoConvenio numero={contexto.numero}/>
    <FonteExecucao/>
  </div>;
}
