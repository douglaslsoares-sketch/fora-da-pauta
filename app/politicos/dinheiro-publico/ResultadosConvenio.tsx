import resultados from "@/data/eleicoes/gerado/resultados-convenios-londrina.json";

type Documento = {orgao:string;titulo:string;data:string;url:string};
type Evidencia = {classificacao:string;descricao:string;limite:string;documentos:Documento[]};
type Medicao = {total:number;realizado:number;percentual:number};
type Resultado = {numero:string;idProposta:string;medicao:Medicao|null;evidencia:Evidencia|null};
const dados = resultados as {coletadoEm:string;instrumentos:Resultado[];fontes:{nome:string;ok:boolean;fonte:{url:string;lastModified:string|null}|null;linhasVinculadas:number}[]};
const reais = (centavos:number) => (centavos/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const data = (v:string) => v.split("-").reverse().join("/");
const resumo = dados.fontes.find(x=>x.nome==="siconv_resumo_fisico_financeiro");
export const temEvidenciaResultado = (numero:string) => dados.instrumentos.some(x=>x.numero===numero && !!(x.medicao||x.evidencia));
export const coberturaResultados = {
  total: dados.instrumentos.length,
  medicao: dados.instrumentos.filter(x=>x.medicao).length,
  documental: dados.instrumentos.filter(x=>x.evidencia).length,
  entrega: dados.instrumentos.filter(x=>x.evidencia?.classificacao==="Entrega documentada").length,
  algumRegistro: dados.instrumentos.filter(x=>x.medicao||x.evidencia).length,
};

export function ResultadosConvenio({numero,ocultarMedicao=false}:{numero:string;ocultarMedicao?:boolean}) {
  const r=dados.instrumentos.find(x=>x.numero===numero);
  return <section className="space-y-3 rounded-lg border border-[#4C617C] p-3">
    <h6 className="font-semibold text-[#F4C64D]">O que foi entregue à população?</h6>
    {!ocultarMedicao && r?.medicao && <div className="rounded-lg bg-[#14253A] p-3">
      <p className="font-semibold">Medição físico-financeira registrada: {r.medicao.percentual.toLocaleString("pt-BR",{maximumFractionDigits:2})}%</p>
      <p className="mt-1 text-sm">Realizado no resumo: {reais(r.medicao.realizado)} de {reais(r.medicao.total)}.</p>
      <p className="mt-2 text-xs text-slate-300">Percentual de execução medido sobre o valor do resumo físico-financeiro, não sobre o valor global do convênio. Não comprova, sozinho, entrega efetiva ou funcionamento do serviço. Fonte consultada em {new Date(dados.coletadoEm).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})} (horário de Brasília).</p>
      {resumo?.fonte && <a className="mt-1 inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline" href={resumo.fonte.url} target="_blank" rel="noopener noreferrer">Transferegov — resumo físico-financeiro (ID proposta {r.idProposta})</a>}
    </div>}
    {r?.evidencia ? <div>
      <p className="font-semibold text-white">{r.evidencia.classificacao}</p>
      <p className="mt-1 text-sm">{r.evidencia.descricao}</p>
      <p className="mt-2 text-xs leading-5 text-slate-300">{r.evidencia.limite}</p>
      <ul className="mt-2 space-y-2">{r.evidencia.documentos.map(d=><li key={d.url}>
        <a className="inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline" href={d.url} target="_blank" rel="noopener noreferrer">{d.titulo}</a>
        <p className="text-xs text-slate-300">{d.orgao} · {data(d.data)}</p>
      </li>)}</ul>
    </div> : <p className="text-sm text-slate-300">Entrega não comprovada documentalmente neste recorte. Isso não significa que não houve entrega.</p>}
    {!ocultarMedicao && !r?.medicao && <p className="text-xs text-slate-300">Nenhum resumo físico-financeiro validado por ID exato neste recorte; não implica execução de 0%.</p>}
  </section>;
}
