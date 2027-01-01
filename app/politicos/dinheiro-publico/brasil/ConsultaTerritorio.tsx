"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import {PesquisaPorVoz} from "@/components/PesquisaPorVoz";
import {encontrarMunicipioFalado,normalizarMunicipio} from "@/lib/politicos/municipio-voz";
import type {IndiceTerritorio,MunicipioTerritorio} from "@/lib/eleicoes/indice-territorio";
import {RadarFiscalizacao} from "./RadarFiscalizacao";
import type {Radar,ItemRadar} from "@/lib/eleicoes/radar-fiscalizacao";
import Link from "next/link";
import {GraficoValores} from "@/components/GraficoValores";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";

import resumo from "@/data/eleicoes/gerado/resumo-emendas-territorio.json";
import rastreamento from "@/data/eleicoes/gerado/resumo-rastreamento-nacional.json";
import { MedicaoConvenioNacional, medicaoNacional, coberturaMedicoes } from "../MedicaoConvenioNacional";
import { dataReferenciaCadastro, pontoAtencaoConvenio } from "@/lib/eleicoes/pontos-atencao-convenios";
import { AplicacaoConvenioLondrina, aplicacaoPilotoValida, evidenciaAplicacaoPiloto } from "../AplicacaoConvenioLondrina";
import {carregarObrasgov,ObrasVinculadas,MetodologiaObrasgov} from "../ObrasVinculadasNacionais";
import {obrasDoVinculo,correspondeFiltro,type IndiceObras,type RegistroObra,type FiltroObras} from "@/lib/eleicoes/obrasgov-vinculos";

type Valor = number | null;
type Cidade = [string,string,number,number,number,number|null,number|null,Valor,Valor,Valor,Valor,number];
type Linha = {codigo:string;ano:number;tipo:string;autor:string;funcao:string;subfuncao:string;acao:string;programa:string;plano:string;apoiamento:string;valores:Valor[]};
type Vinculo = {codigo:string;numero:string;objeto:string;valor:Valor;conflito?:boolean};
type Recebimento = {codigo:string;favorecido:string;competencia:string;natureza:string;valor:Valor};
type Parceria = Vinculo & {recebedor:string;situacao:string};
type GrupoPagamento = {registros:number;valor:Valor};
type Instrumento = {situacao:string;fim:string;repasse:Valor;desembolsado:Valor;saldo:Valor;contrapartidaIngressada:Valor;rendimentos:Valor;global:Valor;pagamentos:{registros:number;conflitos:number;semMovimento:number;fiscais:GrupoPagamento;intermediarios:GrupoPagamento;outros:GrupoPagamento}};
type Detalhe = {registros:Linha[];convenios:Vinculo[];recebimentos:Recebimento[];parcerias:Parceria[]};
type Pacote = {uf:string;fonteCGU:string;municipios:Record<string,Detalhe>;instrumentos:Record<string,Instrumento>};
const referenciaAtencao=dataReferenciaCadastro(rastreamento.fonteConvenios.lastModified);
const manifest = rastreamento.arquivos as Record<string,{sha256:string;bytes:number;municipios:number;linhas:number}>;
async function carregarPacote(uf:string,signal:AbortSignal):Promise<Pacote>{
  const meta=manifest[uf];
  if(!meta || !globalThis.DecompressionStream || !globalThis.crypto?.subtle)throw Error("Navegador sem suporte à validação");
  const resp=await fetch(`/dados/politicos/rastreamento-nacional/${uf}.b64?v=${meta.sha256}`,{signal});
  if(!resp.ok)throw Error("HTTP");
  const encoded=(await resp.text()).trim();
  if(encoded.length!==meta.bytes)throw Error("Arquivo incompleto");
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw))).map(x=>x.toString(16).padStart(2,"0")).join("");
  if(sha!==meta.sha256)throw Error("Integridade divergente");
  const pack=JSON.parse(new TextDecoder().decode(raw)) as Pacote;
  if(pack.uf!==uf || pack.fonteCGU!==resumo.fonteCGU.sha256 || Object.keys(pack.municipios).length!==meta.municipios || Object.values(pack.municipios).reduce((a,x)=>a+x.registros.length,0)!==meta.linhas)throw Error("Versão divergente");
  return pack;
}
const base = "/dados/politicos/emendas-territorio";
const n = (x:number) => x.toLocaleString("pt-BR");
const real = (x:Valor) => x===null ? "Não informado" : (x/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const nomes:Record<string,string> = {AC:"Acre",AL:"Alagoas",AP:"Amapá",AM:"Amazonas",BA:"Bahia",CE:"Ceará",DF:"Distrito Federal",ES:"Espírito Santo",GO:"Goiás",MA:"Maranhão",MT:"Mato Grosso",MS:"Mato Grosso do Sul",MG:"Minas Gerais",PA:"Pará",PB:"Paraíba",PR:"Paraná",PE:"Pernambuco",PI:"Piauí",RJ:"Rio de Janeiro",RN:"Rio Grande do Norte",RS:"Rio Grande do Sul",RO:"Rondônia",RR:"Roraima",SC:"Santa Catarina",SP:"São Paulo",SE:"Sergipe",TO:"Tocantins"};
const exclusoes = resumo.exclusoes as Record<string,number>;
const labels = ["Empenhado","Liquidado","Pago","Restos a pagar pagos"];
const input = "mt-1 w-full min-h-11 rounded-lg border border-[#4C617C] bg-[#0C192B] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
const data = (v:string|null) => v && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}) : "Não informada";

function contextoAplicacao(ibge:string, fonteCGU:string, v:Vinculo, uf:string) {
  return {ibge, codigo:v.codigo, numero:v.numero, fonteCGU, fonteConvenios:rastreamento.fonteConvenios.sha256, shaPacote:manifest[uf]?.sha256, conflito:v.conflito};
}

function Caminho({codigo,det,instrumentos,ibge,fonteCGU,uf,obras,atualizacaoObras}:{codigo:string;det:Detalhe;instrumentos:Pacote["instrumentos"];ibge:string;fonteCGU:string;uf:string;obras:RegistroObra[];atualizacaoObras:string}){
  const cv=det.convenios.filter(x=>x.codigo===codigo);
  const pontos=cv.flatMap(v=>{const p=pontoAtencaoConvenio(v,instrumentos[v.numero],referenciaAtencao);return p?[{v,p}]:[];});
  const rec=det.recebimentos.filter(x=>x.codigo===codigo);
  const par=det.parcerias.filter(x=>x.codigo===codigo);
  const aplicacao=cv.map(v=>contextoAplicacao(ibge,fonteCGU,v,uf)).filter(c=>aplicacaoPilotoValida(c)||!!medicaoNacional(c,uf));
  const comEvidencia=aplicacao.filter(c=>evidenciaAplicacaoPiloto(c)||!!medicaoNacional(c,uf)).length;
  return <div className="mt-4 border-t border-[#344760] pt-4 space-y-2">
    <h4 className="font-semibold text-[#F4C64D]">Caminho do recurso</h4>
    {obras.length>0&&atualizacaoObras&&<ObrasVinculadas registros={obras} atualizacao={atualizacaoObras}/>}
    {pontos.length>0&&<details className="border-b border-[#344760] pb-2">
      <summary className="min-h-11 cursor-pointer py-2 font-medium text-[#F4C64D]">Pontos para esclarecer · {n(pontos.length)}</summary>
      <p className="mt-1 text-xs text-slate-300">Cadastro Transferegov de {data(rastreamento.fonteConvenios.lastModified)}. Estes registros não comprovam irregularidade, atraso ou paralisação de obra.</p>
      {pontos.map(({v,p})=><div key={v.numero} className="mt-3 rounded-lg border border-[#4C617C] p-3 text-sm">
        <p className="font-semibold">Convênio {v.numero}</p>
        <p className="mt-1">{p.titulo}</p>
        {p.categoria==="vigencia"&&<p className="mt-1 text-xs text-slate-300">Fim informado: {instrumentos[v.numero].fim}</p>}
        <p className="mt-1 text-slate-300">{p.explicacao}</p>
        <a className="mt-2 inline-flex min-h-11 items-center text-[#F4C64D] underline" href="https://www.gov.br/transferegov/pt-br/sistemas/acesso-livre" target="_blank" rel="noopener noreferrer">Consultar documentos na fonte</a>
      </div>)}
    </details>}
    <details className="border-b border-[#344760] pb-2">
      <summary className="min-h-11 cursor-pointer py-2 font-medium">Recebedores identificados · {n(rec.length)} linha(s)</summary>
      {rec.length===0?<p className="mt-1 text-sm text-slate-300">Nenhum registro de pessoa jurídica vinculou esta emenda e este município no arquivo consultado. Não comprova ausência de transferência.</p>:<>
        <p className="mt-1 text-sm text-slate-300">{n(rec.length)} linha(s) da CGU, por competência, para favorecidos com localização neste município. Não correspondem necessariamente a pagamentos finais.</p>
        <ul className="mt-2 space-y-2">{rec.map((r,i)=><li key={i} className="rounded-lg border border-[#344760] p-2 text-sm"><p className="font-medium">{r.favorecido}</p><p className="text-xs text-slate-300">{r.natureza} · {r.competencia}</p><p>{real(r.valor)}</p></li>)}</ul>
      </>}
    </details>
    <details className="border-b border-[#344760] pb-2">
      <summary className="min-h-11 cursor-pointer py-2 font-medium">Convênios e pagamentos · {n(cv.length)} vínculo(s)</summary>
      {!cv.length?<p className="mt-1 text-sm text-slate-300">Não encontramos convênio com vínculo exato entre código e localidade nesta base. Outros tipos de transferência podem existir.</p>:cv.map(v=>{
        const inst=instrumentos[v.numero];
        return <div key={v.numero} className="mt-3 rounded-lg border border-[#4C617C] p-3">
          <p className="font-semibold">Convênio {v.numero}</p>
          <p className="mt-1 text-sm">{v.objeto || "Objeto não validado neste vínculo."}</p>
          <p className="mt-1 text-xs text-slate-300">{v.conflito?"Classificações divergentes: valor do vínculo não exibido.":"Valor informado no registro CGU: "+real(v.valor)}</p>
          {!inst?<p className="mt-2 text-sm text-slate-300">Cadastro financeiro não localizado ou não validado no Transferegov.</p>:<>
            <p className="mt-2 text-sm">Situação informada: <strong>{inst.situacao||"Não informada"}</strong>{inst.fim?" · fim previsto "+inst.fim:""}</p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
              {([["Repasse previsto",inst.repasse],["Desembolsado",inst.desembolsado],["Saldo da conta informado",inst.saldo],["Contrapartida ingressada",inst.contrapartidaIngressada],["Rendimentos",inst.rendimentos]] as [string,Valor][]).map(([l,x])=><div className="rounded bg-[#14253A] p-2" key={l}><dt className="text-xs text-slate-300">{l}</dt><dd className="font-semibold tabular-nums">{real(x)}</dd></div>)}
            </dl>
            <p className="mt-2 text-xs text-slate-300">Valores do instrumento inteiro, não parcelas atribuíveis exclusivamente à emenda. Saldo da fonte não é extrato bancário em tempo real; saldo positivo não implica atraso ou desvio.</p>
            <details className="mt-2">
              <summary className="min-h-11 cursor-pointer text-sm font-semibold text-[#F4C64D]">Movimentos de pagamento publicados ({n(inst.pagamentos.registros)})</summary>
              <dl className="space-y-2 text-sm">{([["Com documento fiscal",inst.pagamentos.fiscais],["OBTV para convenente (intermediária)",inst.pagamentos.intermediarios],["Outros documentos ou sem classificação",inst.pagamentos.outros]] as [string,GrupoPagamento][]).map(([l,g])=><div key={l}><dt>{l} · {n(g.registros)} registro(s)</dt><dd className="font-semibold">{real(g.valor)}</dd></div>)}</dl>
              {(inst.pagamentos.conflitos>0||inst.pagamentos.semMovimento>0)&&<p className="mt-2 text-xs text-slate-300">Excluídos {n(inst.pagamentos.conflitos)} identificadores conflitantes e {n(inst.pagamentos.semMovimento)} linhas sem identificador.</p>}
              <p className="mt-2 text-xs text-slate-300">Não é conciliação bancária. Valores ausentes não são zero; transferências intermediárias não equivalem a despesa final; documentos fiscais não provam entrega.</p>
            </details>
          </>}
          <a className="mt-2 inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline" href="https://portal.transferegov.sistema.gov.br/" target="_blank" rel="noopener noreferrer">Consultar instrumento no Transferegov</a>
        </div>;
      })}
    </details>
    <details className="border-b border-[#344760] pb-2">
      <summary className="min-h-11 cursor-pointer py-2 font-medium">Parcerias registradas · {n(par.length)} vínculo(s)</summary>
      {!par.length?<p className="mt-1 text-sm text-slate-300">Nenhum vínculo exato localizado neste recorte.</p>:par.map(v=><div className="mt-2 rounded-lg border border-[#344760] p-3 text-sm" key={v.numero}><p className="font-medium">Parceria {v.numero}</p><p>{v.recebedor || "Recebedor não exibido"}</p><p>{v.objeto||"Objeto não validado"}</p><p className="mt-1 text-slate-300">{v.situacao||"Situação não validada"} · {real(v.valor)}</p></div>)}
    </details>
    <details className="border-b border-[#344760] pb-2">
      <summary className="min-h-11 cursor-pointer py-2 font-medium">Aplicação e entrega{comEvidencia>0? ` · ${n(comEvidencia)} instrumento(s) com evidência` : ""}</summary>
      {aplicacao.map(c=>{
        const medicao=medicaoNacional(c,uf)?<MedicaoConvenioNacional contexto={c} uf={uf}/>:undefined;
        return aplicacaoPilotoValida(c)?<AplicacaoConvenioLondrina key={c.numero} contexto={c} medicaoAtual={medicao}/>:<div key={c.numero} className="mt-3 space-y-2 rounded-lg border border-[#4C617C] p-3"><p className="font-semibold">Convênio {c.numero}</p>{medicao}<p className="text-xs text-slate-300">Entrega e funcionamento do serviço ainda não verificados documentalmente neste recorte.</p></div>;
      })}
      {!cv.length&&<p className="mt-1 text-sm text-slate-300">Não há convênio vinculado por código e localidade neste recorte. Outros instrumentos ou transferências podem existir.</p>}
      {aplicacao.length<cv.length&&<p className="mt-2 text-sm text-slate-300">Há convênios neste recorte sem medição ou documento integrado. Isso não indica execução de 0%. Consulte o instrumento na fonte oficial.</p>}
      {cv.length>0&&<a href="https://www.gov.br/transferegov/pt-br/sistemas/acesso-livre" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline">Consultar instrumentos e documentos no Transferegov</a>}
      <p className="mt-2 text-xs text-slate-300">A falta de documento integrado não significa ausência de entrega. Registros administrativos e medições não substituem uma avaliação independente.</p>
    </details>
    <p className="pt-2 text-sm text-slate-300"><strong className="text-white">Aplicação e entrega:</strong> não verificadas automaticamente. Exigem contratos, notas, medições, prestação de contas e evidência do benefício ao cidadão.</p>
  </div>;
}

function DetalhesNacionais({cidade,uf,emendaInicial=""}:{cidade:Cidade;uf:string;emendaInicial?:string}) {
  const [pack,setPack]=useState<Pacote|null>(null);
  const [erro,setErro]=useState(false);
  const [ano,setAno]=useState("");
  const [busca,setBusca]=useState(emendaInicial);
  const [limite,setLimite]=useState(15);
  const [somenteEvidencias,setSomenteEvidencias]=useState(false);
  const [somenteAtencao,setSomenteAtencao]=useState(false);
  const [indiceObras,setIndiceObras]=useState<IndiceObras|null>(null);
  const [erroObras,setErroObras]=useState(false);
  const [somenteObras,setSomenteObras]=useState(false);
  const [filtroObras,setFiltroObras]=useState<FiltroObras>("todas");
  useEffect(()=>{
    let ativo=true;
    carregarObrasgov().then(i=>{if(ativo)setIndiceObras(i);}).catch(()=>{if(ativo)setErroObras(true);});
    return ()=>{ativo=false;};
  },[]);
  useEffect(()=>{
    const abort = new AbortController();
    carregarPacote(uf,abort.signal).then(p=>{
      const d=p.municipios[cidade[0]];
      if(!d || !Array.isArray(d.registros) || d.registros.length!==cidade[3])throw Error("Cidade divergente");
      if(!abort.signal.aborted)setPack(p);
    }).catch(()=>{if(!abort.signal.aborted)setErro(true);});
    return ()=>abort.abort();
  },[cidade,uf]);
  const det=pack?.municipios[cidade[0]]??null;
  const fontePack=pack?.fonteCGU??"";
  const codigosComEvidencia=useMemo(()=>new Set((det?.convenios??[]).filter(v=>{const c=contextoAplicacao(cidade[0],fontePack,v,uf);return evidenciaAplicacaoPiloto(c)||!!medicaoNacional(c,uf);}).map(v=>v.codigo)),[det,cidade,fontePack,uf]);
  const codigosComAtencao=useMemo(()=>new Set((det?.convenios??[]).filter(v=>pontoAtencaoConvenio(v,pack?.instrumentos[v.numero],referenciaAtencao)).map(v=>v.codigo)),[det,pack]);
  const obrasPorCodigo=useMemo(()=>{
    const mapa=new Map<string,RegistroObra[]>();
    for(const v of det?.convenios??[]){
      if(!pack?.instrumentos[v.numero])continue;
      const obras=obrasDoVinculo(indiceObras,contextoAplicacao(cidade[0],fontePack,v,uf),uf);
      if(obras.length)mapa.set(v.codigo,[...(mapa.get(v.codigo)??[]),...obras]);
    }
    return mapa;
  },[det,pack,indiceObras,cidade,fontePack,uf]);
  const opcoesObras=useMemo(()=>{
    const opcoes:{valor:FiltroObras;label:string}[]=[{valor:"todas",label:"Todos os projetos e obras"},{valor:"Concluída",label:"Obras concluídas"},{valor:"Em execução",label:"Obras em execução"},{valor:"Paralisada",label:"Obras paralisadas"},{valor:"Inacabada",label:"Obras inacabadas"},{valor:"Cadastrada",label:"Obras cadastradas"},{valor:"Cancelada",label:"Obras canceladas"},{valor:"prazo",label:"Prazo previsto ultrapassado"},{valor:"dados",label:"Situação e medição a esclarecer"}];
    return opcoes.map(o=>({...o,quantidade:[...obrasPorCodigo.values()].filter(rows=>rows.some(r=>correspondeFiltro(r.projeto,o.valor))).length})).filter(o=>o.valor==="todas"||o.quantidade>0);
  },[obrasPorCodigo]);
  const grupos=useMemo(()=>{
    const map = new Map<string,Linha[]>();
    for(const r of det?.registros??[]){
      if(ano && String(r.ano)!==ano)continue;
      if(somenteEvidencias && !codigosComEvidencia.has(r.codigo))continue;
      if(somenteAtencao && !codigosComAtencao.has(r.codigo))continue;
      if(somenteObras && !obrasPorCodigo.get(r.codigo)?.some(x=>correspondeFiltro(x.projeto,filtroObras)))continue;
      const ant=map.get(r.codigo)??[];ant.push(r);map.set(r.codigo,ant);
    }
    const consulta=normalizarMunicipio(busca)
      .replace(/^(?:(?:quero|gostaria de) (?:ver|consultar|pesquisar)|(?:me )?mostre|buscar|pesquisar|consultar) /,"")
      .replace(/^(?:as |os )?(?:emendas?|recursos|repasses) (?:para|de|do|da) /,"");
    const termos=consulta.split(" ").filter(t=>t&&!["de","do","da","dos","das","para","em","no","na","a","o"].includes(t));
    const grupos=[...map.entries()];
    if(!termos.length)return grupos;
    return grupos.filter(([codigo,rs])=>{
      const campos=normalizarMunicipio([
        ...rs.flatMap(r=>[r.codigo,r.autor,r.tipo,r.funcao,r.subfuncao,r.acao,r.programa,r.plano,r.apoiamento]),
        ...(det?.recebimentos??[]).filter(x=>x.codigo===codigo).map(x=>x.favorecido),
        ...(det?.convenios??[]).filter(x=>x.codigo===codigo).flatMap(x=>[x.numero,x.objeto]),
        ...(det?.parcerias??[]).filter(x=>x.codigo===codigo).flatMap(x=>[x.numero,x.recebedor,x.objeto])
      ].join(" "));
      return termos.every(t=>campos.includes(t));
    });
  },[det,ano,busca,somenteEvidencias,codigosComEvidencia,somenteAtencao,codigosComAtencao,somenteObras,obrasPorCodigo,filtroObras]);
  const somar=(rs:Linha[],i:number):Valor=>rs.some(r=>r.valores[i]===null)?null:rs.reduce((s,r)=>s+(r.valores[i]??0),0);
  if(erro)return <p role="alert" className="mt-4 text-sm text-slate-200">Não foi possível validar os detalhes deste município nesta versão. Os totais do índice continuam disponíveis.</p>;
  if(!det)return <p role="status" className="mt-4 text-sm text-slate-300">Carregando os registros individuais…</p>;
  const anos=[...new Set(det.registros.map(x=>x.ano))].sort((a,b)=>b-a);
  return <section className="mt-5 border-t border-[#344760] pt-4">
    <h3 className="text-xl font-semibold text-[#F4C64D]">Emendas e caminho do dinheiro</h3>
    <p className="mt-1 text-sm text-slate-300">Abra uma emenda para acompanhar o recurso. Não é uma auditoria conclusiva.</p>
    <label htmlFor="busca-emenda-rastreamento" className="mt-3 block text-sm">Buscar emenda</label>
    <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3">
      <input id="busca-emenda-rastreamento" aria-label="Buscar emenda" className="col-start-1 row-start-1 min-h-14 min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-[#0C192B] placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-[#F4C64D]" placeholder="Autor, instituição, finalidade ou código" value={busca} onChange={e=>{setBusca(e.target.value);setLimite(15);}} autoComplete="off"/>
      <PesquisaPorVoz onTexto={texto=>{setBusca(texto);setLimite(15);}} onParcial={texto=>{setBusca(texto);setLimite(15);}} onInicio={()=>{setBusca("");setLimite(15);}} compacto alvo="emenda"/>
      {!!busca&&<button type="button" onClick={()=>{setBusca("");setLimite(15);}} className="col-span-2 w-fit text-sm font-semibold text-[#F4C64D] underline">Limpar busca de emendas</button>}
    </div>
    <details className="mt-2">
      <summary className="min-h-11 cursor-pointer py-2 text-sm text-[#F4C64D]">Ano da emenda: {ano || "Todos"}</summary>
      <label className="block text-sm">Filtrar por ano<select className={input} value={ano} onChange={e=>{setAno(e.target.value);setLimite(15);}}><option value="">Todos os anos</option>{anos.map(y=><option key={y}>{y}</option>)}</select></label>
    </details>
    {codigosComEvidencia.size>0&&<label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium"><input type="checkbox" checked={somenteEvidencias} onChange={e=>{setSomenteEvidencias(e.target.checked);if(e.target.checked){setAno("");setBusca("");}setLimite(15);}} className="h-5 w-5 shrink-0 accent-[#F4C64D]"/>Emendas com medição ou documento de resultado ({n(codigosComEvidencia.size)})</label>}
    {codigosComAtencao.size>0&&<label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium"><input type="checkbox" checked={somenteAtencao} onChange={e=>{setSomenteAtencao(e.target.checked);if(e.target.checked){setAno("");setBusca("");}setLimite(15);}} className="h-5 w-5 shrink-0 accent-[#F4C64D]"/>Emendas com pontos para esclarecer ({n(codigosComAtencao.size)})</label>}
    {somenteAtencao&&<p className="mt-1 text-xs text-slate-300">Situações administrativas do cadastro, não irregularidades comprovadas.</p>}
    {obrasPorCodigo.size>0&&<label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium"><input type="checkbox" checked={somenteObras} onChange={e=>{setSomenteObras(e.target.checked);setFiltroObras("todas");if(e.target.checked){setAno("");setBusca("");}setLimite(15);}} className="h-5 w-5 shrink-0 accent-[#F4C64D]"/>Emendas com projetos ou obras vinculados ({n(obrasPorCodigo.size)})</label>}
    {somenteObras&&<label className="mb-2 block text-sm">Situação da obra<select aria-label="Situação da obra" className={input} value={filtroObras} onChange={e=>{setFiltroObras(e.target.value as FiltroObras);setLimite(15);}}>{opcoesObras.map(o=><option key={o.valor} value={o.valor}>{o.label} ({n(o.quantidade)})</option>)}</select></label>}
    {erroObras&&<p role="status" className="mt-1 text-xs text-slate-300">Não foi possível validar a base de obras nesta consulta. Os demais dados continuam disponíveis.</p>}
    <p className="mt-2 text-sm text-slate-300" role="status">{n(grupos.length)} códigos de emenda no recorte selecionado.</p>
    {(ano || busca.trim())&&<p className="mt-1 text-xs text-slate-300">A pesquisa identifica a emenda; os valores apresentados incluem todas as linhas válidas do código no município e no ano selecionado. Vínculos financeiros podem abranger a emenda ou o instrumento inteiro.</p>}
    {grupos.length===0 && <p className="mt-2 text-sm">Nenhuma linha corresponde ao filtro.</p>}
    <div className="mt-3 space-y-2">{grupos.slice(0,limite).map(([codigo,rs])=>{
      const autores=[...new Set(rs.map(r=>r.autor))].join(" · ");
      return <details key={codigo} className="rounded-lg border border-[#344760] bg-[#0C192B] p-3">
        <summary className="min-h-11 cursor-pointer py-1">
          <span className="text-xs text-slate-300">{rs[0].ano} · {codigo}</span>
          <span className="mt-1 block font-semibold text-[#F4C64D]">{autores || "Autor não informado"}</span>
          <span className="block text-sm">{[...new Set(rs.map(r=>r.funcao))].join(" · ") || "Área não informada"}</span>
          <span className="mt-2 grid gap-1 sm:grid-cols-2">
            <span className="block text-sm"><span className="text-slate-300">Pago: </span><strong className="tabular-nums">{real(somar(rs,2))}</strong></span>
            <span className="block text-sm"><span className="text-slate-300">Restos a pagar pagos: </span><strong className="tabular-nums">{real(somar(rs,3))}</strong></span>
          </span>
        </summary>
        <p className="mt-3 text-sm">{[...new Set(rs.map(r=>r.tipo))].join(" · ")}</p>
        <details className="mt-2 border-b border-[#344760] pb-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Ver etapas do orçamento</summary>
          <p className="mb-2 text-xs text-slate-300">Valor autorizado: não informado nesta base.</p>
          <dl className="grid gap-2 sm:grid-cols-2">{labels.slice(0,2).map((l,i)=><div key={l}><dt className="text-xs text-slate-300">{l}</dt><dd className="font-semibold tabular-nums">{real(somar(rs,i))}</dd></div>)}</dl>
        </details>
        <h4 className="mt-3 font-semibold text-[#F4C64D]">Finalidade informada</h4>
        {rs.map((r,i)=><div key={i} className="mt-3 border-t border-[#344760] pt-3 text-sm">
          <p className="font-medium">{r.funcao} · {r.subfuncao}</p>
          <p className="mt-1">{r.acao}</p><p className="mt-1 text-slate-300">{r.programa} · {r.plano || "Plano não informado"}</p>
          <p className="mt-1 text-slate-300">Apoiamento/solicitante (campo CGU): {r.apoiamento || "Não informado"}</p>
          <p className="mt-1 text-slate-300">Pago: {real(r.valores[2])} · Restos a pagar pagos: {real(r.valores[3])}</p>
        </div>)}
        {pack&&<Caminho codigo={codigo} det={det} instrumentos={pack.instrumentos} ibge={cidade[0]} fonteCGU={pack.fonteCGU} uf={pack.uf} obras={obrasPorCodigo.get(codigo)??[]} atualizacaoObras={indiceObras?.atualizacao??""}/>}
      </details>;
    })}</div>
    {grupos.length>limite&&<button type="button" onClick={()=>setLimite(v=>v+15)} className="mt-3 min-h-11 w-full rounded-lg border border-[#F4C64D] px-3 font-semibold text-[#F4C64D]">Carregar mais emendas</button>}
  </section>;
}

export function ConsultaTerritorio({radar,indice}:{radar:Radar;indice:IndiceTerritorio}){
  const [cidades,setCidades]=useState<Cidade[]>([]);
  const [carregado,setCarregado]=useState("");
  const [erro,setErro]=useState("");
  const [busca,setBusca]=useState("");
  const [transcrevendo,setTranscrevendo]=useState(false);
  const [emendaRadar,setEmendaRadar]=useState("");
  const [selecaoRadar,setSelecaoRadar]=useState(0);
  const [tentativa,setTentativa]=useState(0);
  const campo=useRef<HTMLInputElement>(null);
  const municipio=useMemo(()=>{
    const codigo=busca.trim();
    if(/^\d{7}$/.test(codigo))return indice.municipios.find(m=>m.ibge===codigo)??null;
    return encontrarMunicipioFalado(busca,indice.municipios);
  },[busca,indice]);
  const uf=municipio?.uf??"";
  useEffect(()=>{
    if(!uf)return;
    const abort=new AbortController();
    fetch(`${base}/${uf}.json?v=${resumo.fonteCGU.sha256}`,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error("HTTP");return r.json();}).then(d=>{
      if(d.uf!==uf || d.fonteCGU!==resumo.fonteCGU.sha256 || !Array.isArray(d.municipios) || d.municipios.length!==resumo.estados.find(e=>e.uf===uf)?.municipios)throw Error("Versão divergente");
      if(!abort.signal.aborted){setCidades(d.municipios);setCarregado(uf);setErro("");}
    }).catch(()=>{if(!abort.signal.aborted){setErro(uf);setCarregado("");}});
    return ()=>abort.abort();
  },[uf,tentativa]);
  const termo=normalizarMunicipio(busca);
  const indexados=useMemo(()=>indice.municipios.map(m=>({m,nome:normalizarMunicipio(m.nome),buscavel:normalizarMunicipio(`${m.nome} ${m.uf} ${nomes[m.uf]??""}`)})),[indice]);
  const sugestoes=useMemo(()=>{
    if(municipio||termo.length<2)return [];
    const exatas=indexados.filter(c=>c.nome===termo);
    return (exatas.length?exatas:indexados.filter(c=>c.buscavel.startsWith(termo)||c.m.ibge.startsWith(termo)||c.nome.includes(termo))).map(c=>c.m);
  },[municipio,termo,indexados]);
  const cidade=carregado===uf&&municipio?cidades.find(c=>c[0]===municipio.ibge):undefined;
  const estado=resumo.estados.find(x=>x.uf===uf);
  function atualizarBusca(texto:string,parcial=false){
    setBusca(texto);setTranscrevendo(parcial);
    if(emendaRadar){setEmendaRadar("");setSelecaoRadar(v=>v+1);}
  }
  function escolher(m:MunicipioTerritorio){atualizarBusca(`${m.nome} (${m.uf})`);}
  const consultarRadar=(item:ItemRadar,codigo:string)=>{
    const m=indice.municipios.find(x=>x.ibge===item.ibge);
    setBusca(m?`${m.nome} (${m.uf})`:item.ibge);
    setTranscrevendo(false);setEmendaRadar(codigo);setSelecaoRadar(x=>x+1);
    document.getElementById("radar-fiscalizacao")?.removeAttribute("open");
    document.getElementById("consulta-territorio")?.focus();
  };
  return <>
    <section className="mt-5" aria-labelledby="consulta-territorio">
      <h2 id="consulta-territorio" tabIndex={-1} className="sr-only">Consultar município</h2>
      <label htmlFor="busca-municipio-rastreamento" className="text-sm font-medium">Município</label>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3">
        <div className="relative col-start-1 row-start-1 min-w-0">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
          <input id="busca-municipio-rastreamento" ref={campo} aria-label="Nome do município" type="search" autoComplete="off" value={busca} onChange={e=>atualizarBusca(e.target.value)} className={`min-h-14 w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 ${busca?"pr-12":"pr-3"} text-left text-base text-[#0C192B] caret-[#0C192B] outline-none placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-[#F4C64D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C192B] [&::-webkit-search-cancel-button]:hidden`} placeholder="Digite ou fale..."/>
          {busca&&<button type="button" aria-label="Limpar pesquisa" onClick={()=>{atualizarBusca("");campo.current?.focus();}} className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#F4C64D]"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5"><path d="m6 6 12 12M18 6 6 18"/></svg></button>}
        </div>
        <PesquisaPorVoz onTexto={atualizarBusca} onParcial={texto=>atualizarBusca(texto,true)} onInicio={()=>atualizarBusca("",true)} onFim={()=>setTranscrevendo(false)} compacto alvo="municipio"/>
      </div>
      {indice.ufsIndisponiveis.length>0&&<p role="status" className="mt-2 text-sm text-slate-300">Índice indisponível para: {indice.ufsIndisponiveis.join(", ")}. Consulte os documentos oficiais abaixo.</p>}
      <div aria-live="polite">
        {!municipio&&!transcrevendo&&sugestoes.length>0&&<>
          {sugestoes.length>12&&<p className="mt-2 text-sm text-slate-300">{n(sugestoes.length)} municípios encontrados. Informe mais letras ou o estado.</p>}
          <ul className="mt-3 space-y-2">{sugestoes.slice(0,12).map(m=><li key={m.ibge}><button type="button" onClick={()=>escolher(m)} className="flex min-h-12 w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-left font-medium text-[#0C192B] focus-visible:outline-2 focus-visible:outline-[#F4C64D]">{m.nome} ({m.uf}) <span aria-hidden="true">›</span></button></li>)}</ul>
        </>}
        {!municipio&&!transcrevendo&&termo.length>=2&&sugestoes.length===0&&<p className="mt-3 text-sm text-slate-300">Município não encontrado no índice. Confira o nome ou informe o estado.</p>}
        {municipio&&erro===uf&&<div className="mt-3"><p role="alert" className="text-sm">Não foi possível carregar ou validar os dados de {municipio.nome} ({uf}).</p><button type="button" onClick={()=>{setErro("");setTentativa(v=>v+1);}} className="min-h-11 text-[#F4C64D] underline">Tentar novamente</button></div>}
        {municipio&&erro!==uf&&carregado!==uf&&<p role="status" className="mt-3 text-sm text-slate-300">Carregando {municipio.nome} ({uf})…</p>}
        {municipio&&carregado===uf&&!cidade&&<p role="alert" className="mt-3 text-sm text-slate-300">O município não corresponde à versão carregada. Tente novamente.</p>}
      </div>
    </section>
    <RadarFiscalizacao radar={radar} consultar={consultarRadar}/>
    {cidade&&<section id="texto-emendas-municipio" aria-live="polite" className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4">
      <div id="texto-emendas-municipio-resumo"><h2 className="text-xl font-bold">{cidade[1]} ({uf})</h2>
      {cidade[3]>0?<>
        <p className="mt-1 text-sm text-slate-300">{n(cidade[2])} códigos de emenda · anos {cidade[5]}–{cidade[6]}</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-[#0C192B] p-3">
            <dt className="text-sm text-slate-300">Pago pela União (sem restos a pagar)</dt>
            <dd className="mt-1 text-2xl font-bold text-[#F4C64D] tabular-nums break-words">{real(cidade[9])}</dd>
          </div>
          <div className="rounded-lg bg-[#0C192B] p-3">
            <dt className="text-sm text-slate-300">Restos a pagar pagos</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums break-words">{real(cidade[10])}<span className="mt-1 block text-xs font-normal text-slate-300">Despesas empenhadas em exercícios anteriores e pagas depois.</span></dd>
          </div>
        </dl>
        <p className="mt-2 text-sm text-slate-300">Totais dos anos das emendas, não dos anos de pagamento. Aplicação e entrega não verificadas automaticamente.</p>
        <div className="mt-4"><PublicacaoAudioButton rootId="texto-emendas-municipio-resumo" titulo={"Emendas federais — "+cidade[1]} rotulo="Ouvir resumo do município"/></div>
        <GraficoValores titulo="Etapas da execução orçamentária" linhas={labels.slice(0,3).map((rotulo,i)=>({id:rotulo,rotulo,valor:cidade[7+i] as Valor}))} nota="Fonte: CGU. As etapas não se somam. Restos a pagar pagos aparecem separadamente; pagamento não comprova entrega."/>
      </>:<p className="mt-3 text-sm">Nenhuma linha com código de emenda válido foi localizada neste município. Isso não comprova ausência de emendas ou repasses.</p>}</div>
      <details className="mt-3 border-t border-[#344760] pt-1">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-[#F4C64D]">Ver orçamento e critérios deste município</summary>
        <p className="text-xs text-slate-300">Código IBGE {cidade[0]} · {n(cidade[3])} linhas de classificação.</p>
        {cidade[3]>0&&<>
          <p className="mt-3 text-xs leading-5 text-slate-300">Somas das linhas válidas de todos os anos da emenda, não dos anos de pagamento. Restos pagos exibidos separadamente. Uma emenda pode aparecer em mais de um município; não some os municípios para estimar o valor total da emenda. <a href="https://www.tesourotransparente.gov.br/temas/execucao-orcamentaria-e-financeira/restos-a-pagar" target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">Entenda os restos a pagar (Tesouro)</a>.</p>
        </>}
        {(cidade[4]>0||cidade[11]>0)&&<p className="mt-2 text-xs text-slate-300">{n(cidade[4])} linhas sem código válido e {n(cidade[11])} chaves conflitantes foram excluídas do recorte municipal.</p>}
      </details>
      {cidade[0]==="4113700"&&<Link href="/politicos/dinheiro-publico" className="mt-4 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Acessar a fiscalização aprofundada de Londrina</Link>}
      {cidade[3]>0&&<DetalhesNacionais key={cidade[0]+":"+selecaoRadar} cidade={cidade} uf={uf} emendaInicial={emendaRadar}/>} 
      <a href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Consultar o Portal da Transparência</a>
    </section>}
    <details className="mt-6 border-t border-[#344760] pt-2">
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-[#F4C64D]">Cobertura, metodologia e fontes</summary>
      <section className="mt-3 space-y-2" aria-label="Cobertura nacional">
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-xs text-slate-300">Territórios municipais no cadastro IBGE</dt><dd className="text-2xl font-bold text-[#F4C64D] tabular-nums">{n(resumo.municipios)}</dd></div>
        <div><dt className="text-xs text-slate-300">Com linhas de emendas validadas</dt><dd className="text-2xl font-bold text-[#F4C64D] tabular-nums">{n(resumo.municipiosComRegistros)}</dd></div>
        <div><dt className="text-xs text-slate-300">Unidades federativas</dt><dd className="text-xl font-bold tabular-nums">{resumo.estados.length}</dd></div>
        <div><dt className="text-xs text-slate-300">Códigos de emenda distintos no recorte</dt><dd className="text-xl font-bold tabular-nums">{n(resumo.codigosUnicos)}</dd></div>
      </dl>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#344760] pt-4">
        <div><dt className="text-xs text-slate-300">Convênios distintos vinculados</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.instrumentos)}</dd></div>
        <div><dt className="text-xs text-slate-300">Instrumentos com medição registrada</dt><dd className="text-xl font-bold tabular-nums">{n(coberturaMedicoes.instrumentosComMedicao)}</dd></div>
        <div><dt className="text-xs text-slate-300">Municípios com medição vinculada</dt><dd className="text-xl font-bold tabular-nums">{n(coberturaMedicoes.municipiosComMedicao)}</dd></div>
        <div><dt className="text-xs text-slate-300">Cadastro financeiro localizado</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.cadastros)}</dd></div>
        <div><dt className="text-xs text-slate-300">Linhas de recebimento PJ</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.recebimentos)}</dd></div>
        <div><dt className="text-xs text-slate-300">Movimentos de pagamento válidos</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.movimentos)}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-slate-300">Cadastro Transferegov: {data(rastreamento.fonteConvenios.lastModified)} · Pagamentos: {data(rastreamento.fontePagamentos.lastModified)}. Vínculos exatos por emenda/localidade e número de instrumento. Não some valores repetidos entre emendas.</p>
      <p className="mt-2 text-xs text-slate-300">Pontos para esclarecer: rejeição, aprovação com ressalvas ou complementação da prestação de contas; rescisão ou anulação do convênio; situação em execução com fim de vigência anterior à data do arquivo. Esses pontos administrativos não avaliam a situação de obras; consulte separadamente os dados do Obrasgov. Não inferimos irregularidades por saldo positivo, medição de 0% ou ausência de documentos. A ausência de pontos não é certificação de regularidade.</p>
      <p className="mt-3 text-xs leading-5 text-slate-300">CGU: arquivo de {data(resumo.fonteCGU.lastModified)}. Consulta em {data(resumo.coletadoEm)}. Identificação por código municipal e UF, conferidos no cadastro IBGE. Excluímos linhas sem município correspondente, sem código válido de emenda e classificações conflitantes. Não é um inventário de todos os recursos federais, estaduais ou municipais.</p>
      </section>
      {estado&&<p className="mt-2 text-sm text-slate-300">{n(estado.comRegistros)} de {n(estado.municipios)} territórios com linhas validadas nesta UF.</p>}
      <MetodologiaObrasgov/>
      <h3 className="mt-4 font-semibold">Como os registros foram identificados</h3>
      <p className="mt-2 text-sm text-slate-300">O parlamentar que indica o recurso não é necessariamente quem recebe ou executa. O valor federal pago não comprova aplicação na finalidade ou entrega.</p>
      <ul className="mt-2 space-y-2 text-sm text-slate-300">
        <li>{n(resumo.linhasValidas)} linhas de classificação validadas por código de município e UF.</li>
        <li>{n(exclusoes.semMunicipioIBGECorrespondente??0)} linhas sem município correspondente no cadastro (inclui localidade estadual, nacional ou não informada).</li>
        <li>{n(exclusoes.semCodigoEmendaValido??0)} linhas municipais sem código de emenda válido.</li>
        <li>{n(exclusoes.ufDivergente??0)} linhas com UF divergente.</li>
        <li>{n(exclusoes.duplicatasIdenticas??0)} duplicatas idênticas e {n(exclusoes.linhasConflitantes??0)} linhas com chave conflitante, excluídas.</li>
      </ul>
      <p className="mt-3 text-sm text-slate-300">Fontes: <a href="https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares" target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">CGU – dados abertos de emendas</a> e <a href="https://servicodados.ibge.gov.br/api/docs/localidades" target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">IBGE – API de localidades</a>. As linhas representam localização da aplicação do recurso informada na CGU; não comprovam recebimento ou entrega. Linhas excluídas podem representar valores públicos que precisam ser investigados por outras fontes, não ausência de recursos.</p>
      <p className="mt-3 break-all text-xs text-slate-300">SHA-256 CGU: {resumo.fonteCGU.sha256}</p>
    </details>
  </>;
}
