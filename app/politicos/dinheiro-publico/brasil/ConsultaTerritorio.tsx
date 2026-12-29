"use client";

import {useEffect, useMemo, useState} from "react";
import Link from "next/link";
import resumo from "@/data/eleicoes/gerado/resumo-emendas-territorio.json";

type Valor = number | null;
type Cidade = [string,string,number,number,number,number|null,number|null,Valor,Valor,Valor,Valor,number];
type Linha = {codigo:string;ano:number;tipo:string;autor:string;funcao:string;subfuncao:string;acao:string;programa:string;plano:string;apoiamento:string;valores:Valor[]};
type Detalhe = {ibge:string;municipio:string;uf:string;fonteCGU:string;registros:Linha[]};
const base = "/dados/politicos/emendas-territorio";
const n = (x:number) => x.toLocaleString("pt-BR");
const real = (x:Valor) => x===null ? "Não informado" : (x/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const norm = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const nomes:Record<string,string> = {AC:"Acre",AL:"Alagoas",AP:"Amapá",AM:"Amazonas",BA:"Bahia",CE:"Ceará",DF:"Distrito Federal",ES:"Espírito Santo",GO:"Goiás",MA:"Maranhão",MT:"Mato Grosso",MS:"Mato Grosso do Sul",MG:"Minas Gerais",PA:"Pará",PB:"Paraíba",PR:"Paraná",PE:"Pernambuco",PI:"Piauí",RJ:"Rio de Janeiro",RN:"Rio Grande do Norte",RS:"Rio Grande do Sul",RO:"Rondônia",RR:"Roraima",SC:"Santa Catarina",SP:"São Paulo",SE:"Sergipe",TO:"Tocantins"};
const exclusoes = resumo.exclusoes as Record<string,number>;
const labels = ["Empenhado","Liquidado","Pago","Restos a pagar pagos"];
const input = "mt-1 w-full min-h-11 rounded-lg border border-[#4C617C] bg-[#0C192B] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
const data = (v:string|null) => v && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}) : "Não informada";

function DetalhesPiloto({cidade,uf}:{cidade:Cidade;uf:string}) {
  const [det,setDet]=useState<Detalhe|null>(null);
  const [erro,setErro]=useState(false);
  const [ano,setAno]=useState("");
  const [busca,setBusca]=useState("");
  const [limite,setLimite]=useState(15);
  useEffect(()=>{
    const abort = new AbortController();
    fetch(`${base}/detalhes/${cidade[0]}.json?v=${resumo.fonteCGU.sha256}`,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error("HTTP");return r.json();}).then((d:Detalhe)=>{
      if(d.ibge!==cidade[0] || d.uf!==uf || d.fonteCGU!==resumo.fonteCGU.sha256 || !Array.isArray(d.registros) || d.registros.length!==cidade[3]) throw Error("Versão divergente");
      if(!abort.signal.aborted)setDet(d);
    }).catch(()=>{if(!abort.signal.aborted)setErro(true);});
    return ()=>abort.abort();
  },[cidade,uf]);
  const grupos=useMemo(()=>{
    const map = new Map<string,Linha[]>();
    for(const r of det?.registros??[]){
      if(ano && String(r.ano)!==ano)continue;
      if(!norm([r.codigo,r.autor,r.tipo,r.funcao,r.subfuncao,r.acao,r.programa,r.plano].join(" ")).includes(norm(busca)))continue;
      const ant=map.get(r.codigo)??[];ant.push(r);map.set(r.codigo,ant);
    }
    return [...map.entries()];
  },[det,ano,busca]);
  const somar=(rs:Linha[],i:number):Valor=>rs.some(r=>r.valores[i]===null)?null:rs.reduce((s,r)=>s+(r.valores[i]??0),0);
  if(erro)return <p role="alert" className="mt-4 text-sm text-slate-200">Não foi possível validar os detalhes deste município nesta versão. Os totais do índice continuam disponíveis.</p>;
  if(!det)return <p role="status" className="mt-4 text-sm text-slate-300">Carregando os registros individuais…</p>;
  const anos=[...new Set(det.registros.map(x=>x.ano))].sort((a,b)=>b-a);
  return <section className="mt-5 border-t border-[#344760] pt-4">
    <h3 className="text-lg font-bold">Emendas e autoria — recorte piloto</h3>
    <p className="mt-1 text-sm text-slate-300">Os dados abaixo identificam autor e finalidade orçamentária. O recebimento, contratos e entrega ainda não foram cruzados neste município.</p>
    <label className="mt-3 block text-sm">Ano da emenda<select className={input} value={ano} onChange={e=>{setAno(e.target.value);setLimite(15);}}><option value="">Todos os anos</option>{anos.map(y=><option key={y}>{y}</option>)}</select></label>
    <label className="mt-3 block text-sm">Autor, código, finalidade ou tipo<input className={input} placeholder="Ex.: saúde" value={busca} onChange={e=>{setBusca(e.target.value);setLimite(15);}}/></label>
    <p className="mt-3 text-sm text-slate-300" role="status">{n(grupos.length)} códigos de emenda nas linhas selecionadas.</p>
    {grupos.length===0 && <p className="mt-2 text-sm">Nenhuma linha corresponde ao filtro.</p>}
    <div className="mt-3 space-y-2">{grupos.slice(0,limite).map(([codigo,rs])=>{
      const autores=[...new Set(rs.map(r=>r.autor))].join(" · ");
      return <details key={codigo} className="rounded-lg border border-[#344760] bg-[#0C192B] p-3">
        <summary className="min-h-11 cursor-pointer py-1"><span className="text-xs text-slate-300">{rs[0].ano} · {codigo}</span><span className="block font-semibold text-[#F4C64D]">{autores || "Autor não informado"}</span><span className="block text-sm">{[...new Set(rs.map(r=>r.funcao))].join(" · ")}</span></summary>
        <p className="mt-2 text-sm">{[...new Set(rs.map(r=>r.tipo))].join(" · ")}</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">{labels.map((l,i)=><div key={l}><dt className="text-xs text-slate-300">{l}</dt><dd className="font-semibold tabular-nums">{real(somar(rs,i))}</dd></div>)}</dl>
        {rs.map((r,i)=><div key={i} className="mt-3 border-t border-[#344760] pt-3 text-sm">
          <p className="font-medium">{r.funcao} · {r.subfuncao}</p>
          <p className="mt-1">{r.acao}</p><p className="mt-1 text-slate-300">{r.programa} · {r.plano || "Plano não informado"}</p>
          <p className="mt-1 text-slate-300">Apoiamento/solicitante (campo CGU): {r.apoiamento || "Não informado"}</p>
          <p className="mt-1 text-slate-300">Pago: {real(r.valores[2])} · Restos a pagar pagos: {real(r.valores[3])}</p>
        </div>)}
      </details>;
    })}</div>
    {grupos.length>limite&&<button type="button" onClick={()=>setLimite(v=>v+15)} className="mt-3 min-h-11 w-full rounded-lg border border-[#F4C64D] px-3 font-semibold text-[#F4C64D]">Carregar mais emendas</button>}
  </section>;
}

export function ConsultaTerritorio(){
  const [uf,setUf]=useState("PR");
  const [cidades,setCidades]=useState<Cidade[]>([]);
  const [carregado,setCarregado]=useState("");
  const [erro,setErro]=useState("");
  const [busca,setBusca]=useState("");
  const [selecionada,setSelecionada]=useState("");
  const [tentativa,setTentativa]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    fetch(`${base}/${uf}.json?v=${resumo.fonteCGU.sha256}`,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error("HTTP");return r.json();}).then(d=>{
      if(d.uf!==uf || d.fonteCGU!==resumo.fonteCGU.sha256 || !Array.isArray(d.municipios) || d.municipios.length!==resumo.estados.find(e=>e.uf===uf)?.municipios)throw Error("Versão divergente");
      if(!abort.signal.aborted){setCidades(d.municipios);setCarregado(uf);setErro("");}
    }).catch(()=>{if(!abort.signal.aborted){setErro(uf);setCarregado("");}});
    return ()=>abort.abort();
  },[uf,tentativa]);
  const atual=carregado===uf ? cidades : [];
  const filtradas=useMemo(()=>atual.filter(c=>norm(c[1]).includes(norm(busca)) || c[0].includes(busca.trim())).sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")),[atual,busca]);
  const cidade=atual.find(c=>c[0]===selecionada);
  const estado=resumo.estados.find(x=>x.uf===uf);
  const piloto=cidade&&resumo.pilotos.some(x=>x.ibge===cidade[0]);
  const mudarUF=(v:string)=>{setUf(v);setBusca("");setSelecionada("");setErro("");setCarregado("");};
  return <>
    <section className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4" aria-label="Cobertura nacional">
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-xs text-slate-300">Territórios municipais no cadastro IBGE</dt><dd className="text-2xl font-bold text-[#F4C64D] tabular-nums">{n(resumo.municipios)}</dd></div>
        <div><dt className="text-xs text-slate-300">Com linhas de emendas validadas</dt><dd className="text-2xl font-bold text-[#F4C64D] tabular-nums">{n(resumo.municipiosComRegistros)}</dd></div>
        <div><dt className="text-xs text-slate-300">Unidades federativas</dt><dd className="text-xl font-bold tabular-nums">{resumo.estados.length}</dd></div>
        <div><dt className="text-xs text-slate-300">Códigos de emenda distintos no recorte</dt><dd className="text-xl font-bold tabular-nums">{n(resumo.codigosUnicos)}</dd></div>
      </dl>
      <p className="mt-3 text-xs leading-5 text-slate-300">CGU: arquivo de {data(resumo.fonteCGU.lastModified)}. Consulta em {data(resumo.coletadoEm)}. Identificação por código municipal e UF, conferidos no cadastro IBGE. Excluímos linhas sem município correspondente, sem código válido de emenda e classificações conflitantes. Não é um inventário de todos os recursos federais, estaduais ou municipais.</p>
    </section>
    <section className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4">
      <h2 className="text-lg font-bold">Consultar município</h2>
      <details className="mt-2 rounded-lg border border-[#344760] p-2">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[#F4C64D]">Cidades com autoria e emendas detalhadas</summary>
        <div className="grid grid-cols-2 gap-2">
          {resumo.pilotos.map(p=><button key={p.ibge} type="button" onClick={()=>{if(p.uf!==uf){mudarUF(p.uf);}setBusca("");setSelecionada(p.ibge);}} className="min-h-11 rounded-lg border border-[#4C617C] px-2 py-1 text-sm text-white">{p.nome} ({p.uf})</button>)}
          <Link href="/politicos/dinheiro-publico" className="flex min-h-11 items-center text-sm text-[#F4C64D] underline">Londrina (PR): análise aprofundada</Link>
        </div>
      </details>
      <label className="mt-3 block text-sm font-medium">Estado ou DF<select value={uf} onChange={e=>mudarUF(e.target.value)} className={input}>{resumo.estados.slice().sort((a,b)=>nomes[a.uf].localeCompare(nomes[b.uf],"pt-BR")).map(x=><option key={x.uf} value={x.uf}>{nomes[x.uf]} ({x.uf})</option>)}</select></label>
      {estado&&<p className="mt-2 text-sm text-slate-300">{n(estado.comRegistros)} de {n(estado.municipios)} territórios com linhas validadas nesta UF.</p>}
      <label className="mt-3 block text-sm font-medium">Buscar município pelo nome ou código IBGE<input value={busca} onChange={e=>{setBusca(e.target.value);setSelecionada("");}} className={input} placeholder="Ex.: Londrina"/></label>
      {erro===uf ? <div className="mt-3"><p role="alert" className="text-sm">Não foi possível carregar ou validar os dados desta UF.</p><button type="button" onClick={()=>{setErro("");setTentativa(v=>v+1);}} className="min-h-11 text-[#F4C64D] underline">Tentar novamente</button></div> : carregado!==uf ? <p role="status" className="mt-3 text-sm text-slate-300">Carregando municípios…</p> : <>
        <label className="mt-3 block text-sm font-medium">Selecione o município<select value={selecionada} onChange={e=>setSelecionada(e.target.value)} className={input}><option value="">Escolher ({n(filtradas.length)} encontrados)</option>{filtradas.map(c=><option value={c[0]} key={c[0]}>{c[1]}{c[3]===0?" — sem linhas validadas":""}</option>)}</select></label>
        {!filtradas.length&&<p role="status" className="mt-2 text-sm text-slate-300">Nenhum município corresponde à busca.</p>}
      </>}
    </section>
    {cidade&&<section aria-live="polite" className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4">
      <h2 className="text-xl font-bold">{cidade[1]} ({uf})</h2>
      <p className="mt-1 text-xs text-slate-300">Código IBGE {cidade[0]}</p>
      {cidade[3]>0?<>
        <p className="mt-3 font-medium">{n(cidade[2])} códigos de emenda · {n(cidade[3])} linhas de classificação · anos {cidade[5]}–{cidade[6]}</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">{labels.map((l,i)=><div key={l} className="rounded-lg bg-[#0C192B] p-3"><dt className="text-sm text-slate-300">{l}</dt><dd className="mt-1 font-bold text-[#F4C64D] tabular-nums">{real(cidade[7+i] as Valor)}</dd></div>)}</dl>
        <p className="mt-3 text-xs leading-5 text-slate-300">Somas das linhas válidas de todos os anos da emenda, não dos anos de pagamento. Restos pagos exibidos separadamente. Uma emenda pode aparecer em mais de um município; não some os municípios para estimar o valor total da emenda.</p>
      </>:<p className="mt-3 text-sm">Nenhuma linha com código de emenda válido foi localizada neste município. Isso não comprova ausência de emendas ou repasses.</p>}
      {(cidade[4]>0||cidade[11]>0)&&<p className="mt-2 text-xs text-slate-300">{n(cidade[4])} linhas sem código válido e {n(cidade[11])} chaves conflitantes foram excluídas do recorte municipal.</p>}
      {cidade[0]==="4113700"?<Link href="/politicos/dinheiro-publico" className="mt-4 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Acessar a fiscalização aprofundada de Londrina</Link> : piloto?<DetalhesPiloto key={cidade[0]} cidade={cidade} uf={uf}/>:<p className="mt-4 text-sm text-slate-300">Cobertura atual: resumo orçamentário municipal. Autores, documentos, recebedores, contratos, medições e entregas ainda não foram detalhados aqui.</p>}
      <a href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline">Consultar o Portal da Transparência</a>
    </section>}
    <details className="mt-6 rounded-xl border border-[#344760] p-4">
      <summary className="min-h-11 cursor-pointer font-semibold text-[#F4C64D]">Como os registros foram identificados</summary>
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
