import dadosLondrina from "@/data/eleicoes/gerado/emendas-londrina.json";
import resultados from "@/data/eleicoes/gerado/resultados-convenios-londrina.json";
import execucao from "@/data/eleicoes/gerado/execucao-convenios-londrina.json";
import { vinculoAplicacaoValido, type ContextoAplicacao } from "@/lib/eleicoes/vinculo-evidencia-aplicacao";
import { ResultadosConvenio, temEvidenciaResultado } from "./ResultadosConvenio";
import { DocumentosExecucaoConvenio, FonteExecucao } from "./ExecucaoConvenio";

const base = {
  ibge: dadosLondrina.ibge,
  fontesCGU: [dadosLondrina.fonte.sha256, resultados.fonteCGU, execucao.fonteCGU],
  fontesConvenios: [resultados.fonteVinculo.sha256, execucao.fontes.find(f=>f.nome==="convenios" && f.ok)?.fonte?.sha256 ?? ""],
  vinculos: dadosLondrina.convenios,
};

export function aplicacaoPilotoValida(c: ContextoAplicacao): boolean {
  return vinculoAplicacaoValido(c,base) &&
    resultados.instrumentos.some(x=>x.numero===c.numero) &&
    execucao.instrumentos.some(x=>x.numero===c.numero);
}

export function evidenciaAplicacaoPiloto(c: ContextoAplicacao): boolean {
  return aplicacaoPilotoValida(c) && temEvidenciaResultado(c.numero);
}

export function AplicacaoConvenioLondrina({contexto}:{contexto:ContextoAplicacao}) {
  if(!aplicacaoPilotoValida(contexto)) return null;
  return <div className="mt-3 space-y-3 rounded-lg border border-[#4C617C] p-3">
    <p className="font-semibold">Convênio {contexto.numero}</p>
    <p className="text-xs text-slate-300">Recorte aprofundado de Londrina. Os documentos correspondem ao instrumento inteiro, que pode ter mais de uma fonte de recursos.</p>
    <ResultadosConvenio numero={contexto.numero}/>
    <DocumentosExecucaoConvenio numero={contexto.numero}/>
    <FonteExecucao/>
  </div>;
}
