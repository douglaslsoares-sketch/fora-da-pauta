"use client";
import {useState} from "react";
import Link from "next/link";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import {base,buscarPrestadores,consultarPrestadores,dataBR,etapas,moeda} from "@/lib/politicos/prestadores-saude";

const controle="mt-1 block min-h-12 w-full rounded-lg border border-[#4C617C] bg-[#14253A] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
const nomes=new Map(base.prestadores.map(p=>[p.cnes,p.nome]));
const anos=[...new Set(base.grupos.map(g=>g.ano))].sort((a,b)=>b-a);
export function ConsultaPrestadores(){
  const [busca,setBusca]=useState(""),[cnes,setCnes]=useState("2580055"),[ano,setAno]=useState(""),[etapa,setEtapa]=useState("");
  const prestadores=buscarPrestadores(busca);
  const grupos=consultarPrestadores(busca,cnes,ano,etapa);
  const quantidade=grupos.reduce((n,g)=>n+g.registros.length,0);
  const selecionado=nomes.get(cnes);
  return <div className="mt-5 space-y-5">
    <div data-editorial-ignore className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm font-medium">Buscar prestador<input aria-label="Buscar prestador" className={controle} value={busca} onChange={e=>{setBusca(e.target.value);setCnes("");}} placeholder="Nome ou número CNES"/></label>
      <label className="block text-sm font-medium">Prestador<select aria-label="Prestador" className={controle} value={cnes} onChange={e=>setCnes(e.target.value)}>
        <option value="">Todos os prestadores encontrados</option>{prestadores.map(p=><option key={p.cnes} value={p.cnes}>{p.nome}</option>)}
      </select></label>
      <label className="block text-sm font-medium">Ano do documento / recorte<select aria-label="Ano do documento / recorte" className={controle} value={ano} onChange={e=>setAno(e.target.value)}>
        <option value="">Todos os anos disponíveis</option>{anos.map(y=><option key={y} value={y}>{y}</option>)}
      </select></label>
      <label className="block text-sm font-medium">Etapa documentada<select aria-label="Etapa documentada" className={controle} value={etapa} onChange={e=>setEtapa(e.target.value)}>
        <option value="">Todas as etapas</option>{Object.entries(etapas).map(([id,nome])=><option key={id} value={id}>{nome}</option>)}
      </select></label>
    </div>
    <section id="texto-prestadores-saude" className="space-y-5" aria-labelledby="prestador-titulo">
      <h2 id="prestador-titulo" className="text-xl font-bold">{selecionado??"Prestadores encontrados"}{cnes&&<span className="mt-1 block text-sm font-normal text-slate-300">CNES {cnes} · Londrina, PR</span>}</h2>
      <p role="status" className="text-sm text-slate-300">{quantidade} {quantidade===1?"registro documentado":"registros documentados"} neste recorte.</p>
      {quantidade>0&&<PublicacaoAudioButton rootId="texto-prestadores-saude" titulo={"Repasses a prestadores de saúde — "+(selecionado??"Londrina")} rotulo="Ouvir consulta de prestadores"/>}
      <p className="rounded-lg border border-[#4C617C] p-3 text-sm leading-relaxed text-slate-200">Valores em etapas distintas não devem ser somados: podem representar o mesmo recurso. Repasse a um prestador não prova a compra, o serviço entregue ou o pagamento ao profissional. Ausência de registro não significa ausência de repasse nem irregularidade.</p>
      {quantidade===0&&<p className="text-slate-300">Nenhum registro neste recorte piloto. Altere os filtros para consultar os documentos disponíveis.</p>}
      {grupos.map(g=><section key={g.id} className="rounded-xl border border-[#344760] bg-[#14253A] p-4" aria-labelledby={"grupo-"+g.id}>
        <p className="text-xs font-semibold text-[#F4C64D]">{g.ano} · {etapas[g.etapa]}</p>
        <h3 id={"grupo-"+g.id} className="mt-1 text-lg font-bold">{g.titulo}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{g.descricao}</p>
        <ul className="mt-3 divide-y divide-[#344760]">
          {g.registros.map(r=><li key={r.cnes+":"+(r.proposta??"")} className="space-y-1 py-3">
            {!cnes&&<p className="font-semibold">{nomes.get(r.cnes)} <span className="block text-xs font-normal text-slate-300">CNES {r.cnes}</span></p>}
            <p className="break-words text-2xl font-bold tabular-nums text-white">{moeda(r.centavos)}</p>
            {r.componentes&&<ul className="text-sm text-slate-300">{r.componentes.map(x=><li key={x.rotulo}>{x.rotulo}: {moeda(x.centavos)}</li>)}</ul>}
            {r.tipo&&<p className="text-sm">{r.tipo}</p>}{r.emenda&&<p className="text-sm">Emenda: {r.emenda}</p>}
            {r.indicacao&&<p className="text-sm">Indicação registrada: {r.indicacao}</p>}
            {r.proposta&&<p className="break-all text-sm">Proposta: {r.proposta}</p>}
            {r.deposito&&<p className="text-sm">Depósito ao município: {dataBR(r.deposito)}</p>}
            {r.repasse&&<p className="text-sm font-medium text-[#F4C64D]">Repasse ao prestador informado: {dataBR(r.repasse)}</p>}
            {r.dataAnuncio&&<p className="text-sm">Anúncio: {dataBR(r.dataAnuncio)}</p>}
            {r.documento&&<p className="text-sm text-slate-300">Instrumento: {r.documento}</p>}
            {r.finalidade&&<p className="text-sm text-slate-300">Finalidade: {r.finalidade}</p>}
            {r.ressalva&&<p className="rounded-md border border-[#F4C64D]/60 p-2 text-sm text-[#F4C64D]">{r.ressalva}</p>}
          </li>)}
        </ul>
        {g.completo&&g.totalQuadroCentavos!==undefined&&<p className="border-t border-[#344760] pt-3 text-sm text-slate-200">Total somente deste quadro: <strong className="tabular-nums">{moeda(g.totalQuadroCentavos)}</strong></p>}
        <a href={g.fonte.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4">{g.fonte.rotulo} · {g.fonte.local}</a>
      </section>)}
    </section>
    <details className="border-t border-[#344760] pt-2">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[#F4C64D]">Cobertura, fontes e próximos passos</summary>
      <p className="text-sm text-slate-300">Piloto de Londrina: {base.prestadores.length} estabelecimentos e entidades identificados por CNES, em {base.grupos.reduce((n,g)=>n+g.registros.length,0)} registros de quadros e comunicados selecionados. Não é a totalidade das contas municipais nem uma base nacional de prestadores. Revisão em {dataBR(base.revisadoEm)}.</p>
      <p className="mt-2 text-sm text-slate-300">Próximos passos: obter comprovantes das transferências, contratos e aditivos, notas fiscais, relatórios de produção e prestação de contas. Os valores do FNS e das emendas federais podem coincidir com estes repasses.</p>
      <a href={base.cadastroFonte.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline">Fonte dos identificadores dos prestadores</a>
    </details>
    <Link href="/politicos/investigacoes/santa-casa-londrina" className="inline-flex min-h-11 items-center text-sm font-medium text-[#F4C64D] underline">Investigação especial: Santa Casa de Londrina (trilha distinta)</Link>
  </div>;
}
