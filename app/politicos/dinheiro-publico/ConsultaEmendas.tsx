"use client";

import { useMemo, useState } from "react";
import dados from "@/data/eleicoes/gerado/emendas-londrina.json";
import { ExecucaoConvenio, FonteExecucao } from "./ExecucaoConvenio";

import { coberturaResultados, temEvidenciaResultado } from "./ResultadosConvenio";
import { coberturaFluxo, correspondeFluxo, DestaqueFluxo, type FiltroFluxo } from "./FluxoFinanceiro";

type Valor = number | null;
type Registro = {
  codigo: string; ano: number; tipo: string; autor: string; codigoAutor: string; apoiamento: string;
  localidade: string; funcao: string; subfuncao: string; programa: string; acao: string; plano: string;
  classificacao: string; empenhado: Valor; liquidado: Valor; pago: Valor; restosInscritos: Valor; restosCancelados: Valor; restosPagos: Valor;
};
type Convenio = { codigo: string; numero: string; data: string; objeto: string; valor: Valor; convenente: string };
type Parceria = { codigo: string; numero: string; situacao: string; objeto: string; inicio: string; fim: string; valor: Valor; recebedor: string; repassador: string };
type Plano = { codigo: string; beneficiario: string; programa: string; situacao: string; planoAcao: string; situacaoAcao: string; objeto: string; valor: Valor };
type Recebimento = { codigo: string; competencia: string; tipo: string; natureza: string; favorecido: string; valor: Valor };

const d = dados as {
  municipio: string; uf: string; ibge: string; coletadoEm: string;
  fonte: { url: string; lastModified: string | null; sha256: string; bytes: number };
  linhasSemCodigoValido: number; duplicatasChave: number;
  registros: Registro[]; convenios: Convenio[]; parcerias: Parceria[]; planosPix: Plano[]; recebimentos: Recebimento[];
};
const anos = [...new Set(d.registros.map(r => r.ano))].sort((a,b)=>b-a);
const normalize = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const reais = (n: Valor) => n === null ? "Não informado" : (n/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const date = (v: string | null) => v && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}) : "Não informada";
const sum = (arr: Registro[], key: "empenhado"|"liquidado"|"pago"|"restosPagos") => {
  if (!arr.length || arr.some(r=>r[key]===null)) return null;
  const total = arr.reduce((s,r)=>s+(r[key] as number),0);
  return Number.isSafeInteger(total) ? total : null;
};
const fields = [["empenhado","Empenhado"], ["liquidado","Liquidado"], ["pago","Pago"], ["restosPagos","Restos a pagar pagos"]] as const;
const inputStyle = "mt-1 min-h-11 w-full rounded-lg border border-[#4C617C] bg-[#0C192B] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";

function PedidoDeInformacao({ codigo, convenios, parcerias }: { codigo: string; convenios: Convenio[]; parcerias: Parceria[] }) {
  const [aviso,setAviso]=useState("");
  const instrumentos = [...convenios.map(x=>`convênio nº ${x.numero}`), ...parcerias.map(x=>`parceria nº ${x.numero}`)].join("; ");
  const mensagem = `Solicito informações e documentos públicos referentes à emenda parlamentar federal nº ${codigo}, com localidade de aplicação identificada em Londrina (PR)${instrumentos ? ` (${instrumentos})` : ""}. Favor informar: valor autorizado e valores efetivamente transferidos; órgão ou instituição responsável pelo recebimento e pela execução; extratos da conta específica (com ocultação de dados pessoais protegidos), saldo na data da resposta, contrapartidas, rendimentos, devoluções comprovadas e discriminações de transferências OBTV para conta do convenente; conciliação dos pagamentos com os recursos recebidos, números e links de contratos, licitações e notas fiscais; plano de trabalho original, metas e alterações aprovadas; justificativa de saldos e diferenças identificadas; situação da prestação de contas; e evidências das entregas ou dos serviços realizados para a população. Caso alguma informação não esteja sob responsabilidade deste órgão, solicito a indicação do órgão competente. Obrigado(a).`;
  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem);
      setAviso("Texto copiado. Você pode colá-lo no canal oficial.");
    } catch {
      setAviso("Não foi possível copiar automaticamente. Selecione o texto abaixo e copie manualmente.");
    }
  }
  return <details className="rounded-lg border border-[#344760] p-3">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#F4C64D]">Preparar pedido de informação</summary>
    <p className="mt-2 text-slate-300">Confira o texto e encaminhe ao órgão responsável. Nenhuma mensagem é enviada automaticamente.</p>
    <label className="mt-3 block font-semibold">Texto do pedido<textarea readOnly value={mensagem} rows={7} className={inputStyle+" font-normal text-sm"}/></label>
    <button type="button" onClick={copiar} className="mt-2 min-h-11 w-full rounded-lg border border-[#F4C64D] font-semibold text-[#F4C64D]">Copiar pedido</button>
    <p role="status" className="mt-1 text-xs text-slate-300">{aviso}</p>
    <a href="https://falabr.cgu.gov.br/" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Acessar Fala.BR (órgãos federais)</a>
    <a href="https://portal.londrina.pr.gov.br/acesso-a-informacao-fazenda" target="_blank" rel="noopener noreferrer" className="block min-h-11 py-2 font-semibold text-[#F4C64D] underline">Acesso à informação — Prefeitura de Londrina, Fazenda (quando responsável)</a>
  </details>;
}

export function ConsultaEmendas() {
  const [ano,setAno]=useState(String(anos[0] ?? ""));
  const [busca,setBusca]=useState("");
  const [tipo,setTipo]=useState("");
  const [limite,setLimite]=useState(20);
  const [comRecebimento,setComRecebimento]=useState(false);
  const [comEvidencias,setComEvidencias]=useState(false);
  const [filtroFluxo,setFiltroFluxo]=useState<FiltroFluxo>("");
  const tipos = useMemo(()=>[...new Set(d.registros.filter(r=>!ano||String(r.ano)===ano).map(r=>r.tipo))].sort((a,b)=>a.localeCompare(b,"pt-BR")),[ano]);
  const registros=useMemo(()=>d.registros.filter(r=>(!ano||String(r.ano)===ano)&&(!tipo||r.tipo===tipo)&&(!comRecebimento||d.recebimentos.some(x=>x.codigo===r.codigo))&&(!comEvidencias||d.convenios.some(x=>x.codigo===r.codigo&&temEvidenciaResultado(x.numero)))&&(!filtroFluxo||d.convenios.some(x=>x.codigo===r.codigo&&correspondeFluxo(x.numero,filtroFluxo)))&&normalize([r.autor,r.codigo,r.funcao,r.acao,r.programa,...d.recebimentos.filter(x=>x.codigo===r.codigo).map(x=>x.favorecido),...d.convenios.filter(x=>x.codigo===r.codigo).map(x=>x.convenente),...d.parcerias.filter(x=>x.codigo===r.codigo).map(x=>x.recebedor)].join(" ")).includes(normalize(busca.trim()))).sort((a,b)=>b.ano-a.ano||a.autor.localeCompare(b.autor,"pt-BR")||a.codigo.localeCompare(b.codigo)),[ano,tipo,busca,comRecebimento,comEvidencias,filtroFluxo]);
  const grupos = useMemo(()=>{
    const map = new Map<string,Registro[]>();
    for (const r of registros) { const prev=map.get(r.codigo) ?? []; prev.push(r); map.set(r.codigo,prev); }
    return [...map.entries()];
  },[registros]);
  return <>
    <section className="mt-6 rounded-2xl border border-[#344760] bg-[#14253A] p-4 sm:p-5">
      <p className="text-sm font-semibold text-[#F4C64D]">Recorte piloto · {d.municipio} ({d.uf})</p>
      <p className="mt-2 text-sm text-slate-200">Emendas federais cuja localidade de aplicação identifica o município pelo código IBGE {d.ibge}. Não abrange todos os repasses recebidos na cidade nem emendas estaduais ou municipais.</p>
      <p className="mt-2 text-xs text-slate-300">Fonte: Portal da Transparência (CGU). Arquivo modificado em {date(d.fonte.lastModified)}; consultado em {date(d.coletadoEm)}. Ano abaixo é o ano da emenda, não necessariamente o ano do pagamento.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Ano da emenda<select value={ano} className={inputStyle} onChange={e=>{setAno(e.target.value);setTipo("");setLimite(20);}}><option value="">Todos os anos disponíveis</option>{anos.map(y=><option key={y}>{y}</option>)}</select></label>
        <label className="text-sm font-medium">Tipo de emenda<select value={tipo} className={inputStyle} onChange={e=>{setTipo(e.target.value);setLimite(20);}}><option value="">Todos os tipos</option>{tipos.map(t=><option key={t}>{t}</option>)}</select></label>
      </div>
      <label className="mt-3 block text-sm font-medium">Autor, código, instituição ou finalidade<input value={busca} onChange={e=>{setBusca(e.target.value);setLimite(20);}} className={inputStyle} placeholder="Ex.: saúde ou nome da instituição" /></label>
      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium"><input type="checkbox" checked={comRecebimento} onChange={e=>{setComRecebimento(e.target.checked);setLimite(20);}} className="h-5 w-5 accent-[#F4C64D]"/>Mostrar apenas emendas com recebimento institucional registrado</label>
      <div className="mt-4 rounded-lg border border-[#4C617C] p-3 text-sm">
        <p className="font-semibold text-white">Evidências de execução e resultados</p>
        <p className="mt-1 text-slate-300">{coberturaResultados.algumRegistro} de {coberturaResultados.total} convênios com medição ou documento identificado: {coberturaResultados.medicao} com medição, {coberturaResultados.documental} com evidência documental; {coberturaResultados.entrega} com entrega documentada. Não houve vistoria independente.</p>
        <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 font-medium"><input type="checkbox" checked={comEvidencias} onChange={e=>{setComEvidencias(e.target.checked);if(e.target.checked){setAno("");setTipo("");setBusca("");setComRecebimento(false);setFiltroFluxo("");}setLimite(20);}} className="h-5 w-5 accent-[#F4C64D]"/>Mostrar emendas com evidências de execução ou resultado (todos os anos)</label>
      </div>
      <div className="mt-4 rounded-lg border border-[#4C617C] p-3 text-sm">
        <p className="font-semibold text-white">Acompanhar o caminho do dinheiro</p>
        <p className="mt-1 text-slate-300">{coberturaFluxo.saldoInformado} de {coberturaFluxo.total} convênios com saldo informado; {coberturaFluxo.saldoPositivo} com saldo positivo, {coberturaFluxo.repasseParcial} com repasse parcial{coberturaFluxo.fontePagamentosValidada?`; ${coberturaFluxo.comPagamentos} com movimentações de pagamento identificadas`:"; fonte de pagamentos ainda não validada"}. Há {coberturaFluxo.intermediarias} transferências intermediárias; {coberturaFluxo.discriminadas} com discriminação cuja soma coincide com a transferência. Não são classificações de irregularidade.</p>
        <label className="mt-2 block font-medium">Filtrar dados a acompanhar<select className={inputStyle} value={filtroFluxo} onChange={e=>{setFiltroFluxo(e.target.value as FiltroFluxo);if(e.target.value){setAno("");setTipo("");setBusca("");setComRecebimento(false);setComEvidencias(false);}setLimite(20);}}><option value="">Todos os dados</option><option value="saldo">Convênio com saldo positivo informado</option><option value="repasse">Convênio com repasse federal parcial</option><option value="intermediarias" disabled={!coberturaFluxo.fontePagamentosValidada}>Transferências intermediárias (OBTV)</option><option value="pagamentos" disabled={!coberturaFluxo.fontePagamentosValidada}>Movimentações de pagamento identificadas</option></select></label>
      </div>
      <button type="button" onClick={()=>{setAno("");setTipo("");setBusca("");setComRecebimento(false);setComEvidencias(false);setFiltroFluxo("");setLimite(20);}} className="mt-2 min-h-11 text-sm font-semibold text-[#F4C64D] underline">Limpar filtros · consultar todos os anos</button>
    </section>
    <section aria-live="polite" className="mt-6">
      <h2 className="text-xl font-bold">{grupos.length.toLocaleString("pt-BR")} emendas no recorte</h2>
      <p className="mt-1 text-sm text-slate-300">{registros.length.toLocaleString("pt-BR")} linhas de classificação orçamentária{d.linhasSemCodigoValido ? `; ${d.linhasSemCodigoValido} linhas sem identificador válido foram excluídas da base local` : ""}.</p>
      {registros.length>0 && <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.map(([k,t])=><div key={k} className="rounded-xl border border-[#344760] bg-[#14253A] p-4"><dt className="text-sm text-slate-300">{t}</dt><dd className="mt-1 text-xl font-bold tabular-nums text-[#F4C64D]">{reais(sum(registros,k))}</dd></div>)}
      </dl>}
      <p className="mt-3 text-xs leading-5 text-slate-300">Somas das linhas selecionadas. Restos a pagar pagos são exibidos separadamente. Não somamos convênios, parcerias ou planos de trabalho a esses valores, nem consideramos pagamento como prova de execução final.</p>
      {grupos.length===0 && <p className="mt-4 rounded-xl border border-[#344760] p-4 text-slate-200">Nenhuma linha deste recorte corresponde ao filtro. Isso não comprova ausência de emendas ou repasses.</p>}
      <div className="mt-4 space-y-3">
        {grupos.slice(0,limite).map(([codigo,rs])=>{
          const r=rs[0];
          const c=d.convenios.filter(x=>x.codigo===codigo);
          const p=d.parcerias.filter(x=>x.codigo===codigo);
          const px=d.planosPix.filter(x=>x.codigo===codigo);
          const rec=d.recebimentos.filter(x=>x.codigo===codigo);
          return <article key={codigo} className="rounded-xl border border-[#344760] bg-[#14253A] p-4">
            <p className="text-xs font-medium text-slate-300">{r.ano} · {codigo}</p>
            <p className="mt-2 text-xs font-medium text-slate-300">Autor da emenda — não necessariamente executor</p><h3 className="text-lg font-bold">{r.autor || "Autor não informado"}</h3>
            <p className="mt-1 text-sm text-slate-300">{r.tipo} · {r.localidade}</p>
            <p className="mt-2 font-medium">{[...new Set(rs.map(x=>x.funcao))].join(" · ")}</p>
            <dl className="mt-3 grid grid-cols-1 gap-3 border-y border-[#344760] py-3 sm:grid-cols-2">{fields.map(([k,t])=><div key={k}><dt className="text-xs text-slate-300">{t}</dt><dd className="font-semibold tabular-nums">{reais(sum(rs,k))}</dd></div>)}</dl>
            <p className="mt-3 text-sm text-slate-300">{rec.length ? `${rec.length} registro(s) de recebimento institucional identificado(s)` : "Sem recebimento institucional identificado neste recorte"}</p>
            {c.map(x=><DestaqueFluxo key={x.numero} numero={x.numero}/>)}
            {c.some(x=>temEvidenciaResultado(x.numero)) && <p className="mt-2 text-sm font-semibold text-[#F4C64D]">Há evidências de execução ou resultado nos documentos abaixo.</p>}
            <details className="mt-2" open={comEvidencias || filtroFluxo ? true : undefined}><summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#F4C64D]">Ver destino do dinheiro e documentos</summary>
              <div className="mt-4 space-y-4 text-sm">
                {rs.map((x,i)=><div key={x.classificacao+"-"+i} className="rounded-lg bg-[#0C192B] p-3"><p className="font-semibold">{x.funcao} · {x.subfuncao}</p><p className="mt-1 text-slate-200">{x.acao}</p><p className="mt-1 text-slate-300">{x.programa}</p><p className="mt-1 text-slate-300">Plano orçamentário: {x.plano || "Não informado"}</p><p className="mt-1 text-slate-300">Apoiador/solicitante (campo CGU): {x.apoiamento || "Não informado"}</p><p className="mt-1 text-slate-300">Empenhado: {reais(x.empenhado)} · Liquidado: {reais(x.liquidado)} · Pago: {reais(x.pago)}</p></div>)}
                <section><h4 className="font-semibold">Convênios localizados ({c.length})</h4>{c.length ? c.map((x,i)=><div key={i} className="mt-3 text-slate-200"><p>Nº {x.numero} · {x.data} · {reais(x.valor)} (valor do convênio). <strong className="block">Convenente: {x.convenente || "Não informado"}</strong>{x.objeto}</p><ExecucaoConvenio numero={x.numero}/></div>) : <p className="mt-1 text-slate-300">Nenhum vínculo identificado pelo código da emenda e localidade neste arquivo.</p>}</section>
                <section><h4 className="font-semibold">Parcerias identificadas ({p.length})</h4>{p.length ? p.map((x,i)=><p key={i} className="mt-2 text-slate-200">Nº {x.numero} · {x.situacao} · {reais(x.valor)} (valor da parceria). <strong className="block">Recebedor: {x.recebedor || "Não informado"}</strong><span className="block">Repassador: {x.repassador || "Não informado"}</span>{x.objeto}</p>) : <p className="mt-1 text-slate-300">Nenhum registro associado pelos critérios do recorte.</p>}</section>
                <section><h4 className="font-semibold">Planos de transferências especiais (Pix) ({px.length})</h4>{px.length ? px.map((x,i)=><p key={i} className="mt-2 text-slate-200">{x.beneficiario} · {x.planoAcao} · {x.situacao} · {reais(x.valor)} (valor informado no plano). {x.objeto}</p>) : <p className="mt-1 text-slate-300">Nenhum plano associado a este código e ao beneficiário municipal pelo critério adotado.</p>}</section>
                <section><h4 className="font-semibold">Recebimentos institucionais localizados ({rec.length} registros)</h4>{rec.length ? <><p className="mt-1 text-slate-300">Recebedores classificados como pessoas jurídicas pela CGU, com município e UF coincidentes. Estes registros identificam quem recebeu, não necessariamente quem forneceu bens ou serviços. Valores abaixo são linhas da fonte, não um total conciliado.</p><ul className="mt-2 space-y-2">{rec.map((x,i)=><li key={i} className="rounded-lg bg-[#0C192B] p-3"><p className="font-semibold text-white">{x.favorecido || "Nome não informado na fonte"}</p><p className="mt-1 font-medium">{/^\d{6}$/.test(x.competencia)?x.competencia.slice(4)+"/"+x.competencia.slice(0,4):x.competencia} · {reais(x.valor)}</p><p className="mt-1 text-slate-300">{x.natureza || "Natureza jurídica não informada"}</p></li>)}</ul></> : <p className="mt-1 text-slate-300">Não localizados no recorte; não significa que não houve recebimento.</p>}</section>
                <p className="rounded-lg border border-[#344760] p-3 text-slate-200">Valor autorizado ainda não verificado. As evidências de execução e entrega são apresentadas por convênio quando identificadas; a cobertura é parcial. Fornecedores e contratos aparecem somente onde identificados na fonte; não comprovam pagamento ou conclusão. Use o código da emenda e os números de convênio ou parceria para conferir documentos nos portais oficiais.</p>
                <PedidoDeInformacao codigo={codigo} convenios={c} parcerias={p}/>
              </div>
            </details>
          </article>;
        })}
      </div>
      <FonteExecucao/>
      {grupos.length>limite && <button type="button" onClick={()=>setLimite(v=>v+20)} className="mt-4 min-h-11 w-full rounded-lg border border-[#F4C64D] font-semibold text-[#F4C64D]">Carregar mais emendas</button>}
    </section>
  </>;
}
