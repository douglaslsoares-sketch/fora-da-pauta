import dadosExecucao from "@/data/eleicoes/gerado/execucao-convenios-londrina.json";

import { ResultadosConvenio } from "./ResultadosConvenio";
import { FluxoFinanceiro } from "./FluxoFinanceiro";

type V = number | null;
type Contrato = {id:string;numero:string;objeto:string;assinatura:string;inicio:string;fim:string;valor:V;fornecedor:string};
type Licitacao = {id:string;numero:string;processo:string;modalidade:string;situacao:string;homologacao:string;valor:V;contratos:Contrato[]};
type Meta = {id:string;numero:string;descricao:string;quantidade:string;unidade:string;inicio:string;fim:string;valor:V};
type Instrumento = {
  numero:string;situacao:string;subsituacao:string;inicio:string;fim:string;limitePrestacao:string;
  valorGlobal:V;repasse:V;contrapartida:V;desembolsado:V;licitacoes:Licitacao[];metas:Meta[];
};
type Fonte = {nome:string;ok:boolean;fonte:{url:string;lastModified:string|null;sha256:string}|null;erro:string|null;linhasVinculadas:number};
const dados = dadosExecucao as {fonteCGU:string;coletadoEm:string;instrumentos:Instrumento[];fontes:Fonte[]};
const reais = (n: V) => n===null ? "Não informado" : (n/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const data = (v: string) => {
  if (!v) return "Não informada";
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) return v;
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0,10).split("-").reverse().join("/");
  return v;
};

export function ExecucaoConvenio({numero}: {numero:string}) {
  const inst=dados.instrumentos.find(x=>x.numero===numero);
  if (!inst) return <p className="mt-2 text-sm text-slate-300">Detalhamento do instrumento não localizado no recorte do Transferegov.</p>;
  return <div className="mt-3 space-y-3 rounded-xl border border-[#344760] bg-[#0C192B] p-3">
    <h5 className="font-semibold text-[#F4C64D]">Acompanhamento do convênio no Transferegov</h5>
    <p className="text-sm">Situação oficial: <strong>{inst.situacao || "Não informada"}</strong>{inst.subsituacao ? ` · ${inst.subsituacao}` : ""}</p>
    <p className="text-xs text-slate-300">Vigência: {data(inst.inicio)} a {data(inst.fim)}. Prazo de prestação de contas: {data(inst.limitePrestacao)}.</p>
    <dl className="grid gap-2 sm:grid-cols-2">
      {([["Valor global do convênio",inst.valorGlobal],["Repasse previsto no instrumento",inst.repasse],["Contrapartida",inst.contrapartida],["Desembolsado no convênio",inst.desembolsado]] as const).map(([label,v])=><div key={label}><dt className="text-xs text-slate-300">{label}</dt><dd className="font-semibold">{reais(v)}</dd></div>)}
    </dl>
    <p className="text-xs text-slate-300">Os valores são do instrumento inteiro, que pode ter outras fontes de recursos. Não são atribuídos integralmente a esta emenda. Cadastro original do recorte: {new Date(dados.coletadoEm).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}; confira a data do fluxo financeiro abaixo.</p>
    <FluxoFinanceiro numero={numero}/>
    <ResultadosConvenio numero={numero}/>
    <DocumentosExecucaoConvenio numero={numero}/>
    <a href="https://www.gov.br/transferegov/pt-br/sistemas/acesso-livre" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Conferir instrumento no Transferegov</a>
    <p className="text-xs text-slate-300">Confira as evidências e os limites informados acima antes de concluir que houve entrega.</p>
  </div>;
}

export function DocumentosExecucaoConvenio({numero}: {numero:string}) {
  const inst=dados.instrumentos.find(x=>x.numero===numero);
  if (!inst) return null;
  const contratos=inst.licitacoes.flatMap(x=>x.contratos);
  return <>
    <details>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#F4C64D]">Licitações ({inst.licitacoes.length}) e contratos ({contratos.length})</summary>
      {!inst.licitacoes.length && <p className="text-slate-300">Nenhuma licitação vinculada pelo número do convênio neste recorte.</p>}
      {inst.licitacoes.map(l=><div key={l.id} className="mt-2 border-t border-[#344760] pt-3">
        <p className="font-semibold">Licitação {l.numero || "sem número informado"} · ID {l.id}</p>
        <p className="mt-1 text-slate-300">{[l.modalidade,l.situacao].filter(Boolean).join(" · ") || "Situação e modalidade não informadas"}</p>
        <p className="mt-1">Processo {l.processo || "não informado"} · Valor da licitação: {reais(l.valor)}</p>
        {l.contratos.length ? l.contratos.map(c=><div key={c.id} className="mt-3 rounded-lg bg-[#14253A] p-3">
          <p className="font-semibold">Contrato {c.numero || "sem número informado"} · ID {c.id}</p>
          <p className="mt-1">{c.objeto || "Objeto não informado"}</p>
          <p className="mt-1 text-slate-300">Fornecedor pessoa jurídica identificado na fonte: {c.fornecedor || "Não identificado neste recorte"}</p>
          <p className="mt-1">Valor contratual: <strong>{reais(c.valor)}</strong></p>
          <p className="mt-1 text-xs text-slate-300">Assinatura: {data(c.assinatura)}. Vigência: {data(c.inicio)} a {data(c.fim)}.</p>
        </div>) : <p className="mt-2 text-slate-300">Nenhum contrato vinculado por ID de licitação neste recorte.</p>}
      </div>)}
    </details>
    <details>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#F4C64D]">Metas do plano de trabalho ({inst.metas.length})</summary>
      <p className="text-xs text-slate-300">Metas planejadas. Não comprovam realização ou conclusão.</p>
      {inst.metas.map(m=><div key={m.id} className="mt-2 border-t border-[#344760] pt-3">
        <p className="font-semibold">{m.descricao || "Descrição não informada"}</p>
        <p className="mt-1 text-slate-300">Meta {m.numero || "não informada"} · {m.quantidade || "Quantidade não informada"} {m.unidade}</p>
        <p className="mt-1">Valor previsto: {reais(m.valor)}</p>
        <p className="mt-1 text-xs text-slate-300">Período planejado: {data(m.inicio)} a {data(m.fim)}.</p>
      </div>)}
    </details>
  </>;
}

export function FonteExecucao() {
  return <details className="mt-4 rounded-lg border border-[#344760] p-3 text-sm">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#F4C64D]">Fontes do detalhamento de convênios</summary>
    <p className="mt-1 text-slate-300">Vínculo pelo número do convênio e pelo ID da licitação, sem atribuir valores integrais do instrumento à emenda.</p>
    <ul className="mt-3 space-y-2">
      {dados.fontes.filter(f=>f.nome!=="resumoFisicoFinanceiro").map(f=><li key={f.nome}>{f.fonte && f.ok ? <a href={f.fonte.url} target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">{f.nome} — arquivo original</a> : <span>{f.nome}: fonte não validada</span>} · {f.linhasVinculadas} registro(s) vinculados</li>)}
    </ul>
  </details>;
}
