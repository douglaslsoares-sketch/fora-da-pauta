import dados from "@/data/eleicoes/gerado/medicoes-nacionais.json";
import {medicaoNacionalValida, type ContextoAplicacao, type BaseMedicaoNacional} from "@/lib/eleicoes/vinculo-evidencia-aplicacao";

const base:BaseMedicaoNacional=dados;
const reais=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export const medicaoNacional=(c:ContextoAplicacao,uf:string)=>medicaoNacionalValida(c,base,uf);
export const coberturaMedicoes=dados.cobertura;

export function MedicaoConvenioNacional({contexto,uf}:{contexto:ContextoAplicacao;uf:string}) {
  const m=medicaoNacional(contexto,uf);
  if(!m) return null;
  return <section className="rounded-lg bg-[#14253A] p-3">
    <h6 className="text-sm font-medium text-slate-300">Medição físico-financeira registrada</h6>
    <p className="mt-1 text-2xl font-bold tabular-nums text-[#F4C64D]">{m.percentual.toLocaleString("pt-BR",{maximumFractionDigits:2})}%</p>
    <p className="mt-2 text-sm">Realizado no resumo: {reais(m.realizado)} de {reais(m.total)}.</p>
    <p className="mt-2 text-xs text-slate-300">Medição declarada para o instrumento inteiro. Não é percentual do valor da emenda nem comprovação de entrega à população.</p>
    <a href={dados.fonteMedicoes.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline">Fonte: Transferegov · consulta de {new Date(dados.coletadoEm).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</a>
  </section>;
}
