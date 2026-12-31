"use client";
import {useEffect,useState} from "react";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import fonte from "@/data/politicos/fns-municipios.json";
import {buscarMunicipiosFNS,validarPacoteFNS,type ManifestoFNS,type PacoteFNS} from "@/lib/politicos/fns-municipios";

const manifest:ManifestoFNS=fonte;
const nomes:Record<string,string>={AC:"Acre",AL:"Alagoas",AM:"Amazonas",AP:"Amapá",BA:"Bahia",CE:"Ceará",ES:"Espírito Santo",GO:"Goiás",MA:"Maranhão",MG:"Minas Gerais",MS:"Mato Grosso do Sul",MT:"Mato Grosso",PA:"Pará",PB:"Paraíba",PE:"Pernambuco",PI:"Piauí",PR:"Paraná",RJ:"Rio de Janeiro",RN:"Rio Grande do Norte",RO:"Rondônia",RR:"Roraima",RS:"Rio Grande do Sul",SC:"Santa Catarina",SE:"Sergipe",SP:"São Paulo",TO:"Tocantins"};
const dinheiro=(v:number)=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const n=(v:number)=>v.toLocaleString("pt-BR");
const data=(d:string)=>d.slice(8,10)+"/"+d.slice(5,7)+"/"+d.slice(0,4);
const periodo=(ano:string)=>manifest.fontes[ano].ate.endsWith("-12-31")?ano+" · janeiro a dezembro":ano+" · janeiro a "+new Date(manifest.fontes[ano].ate+"T12:00:00Z").toLocaleDateString("pt-BR",{month:"long",timeZone:"America/Sao_Paulo"});
const controle="mt-1 block min-h-12 w-full rounded-lg border border-[#4C617C] bg-[#14253A] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
export function ConsultaSaude(){
  const [uf,setUf]=useState("PR"),[busca,setBusca]=useState(""),[ibge,setIbge]=useState("4113700"),[ano,setAno]=useState(Object.keys(manifest.fontes).sort().at(-1)??"2026");
  const [pack,setPack]=useState<PacoteFNS|null>(null),[erro,setErro]=useState(false),[tentativa,setTentativa]=useState(0);
  useEffect(()=>{
    const ac=new AbortController();let ativo=true;
    const meta=manifest.arquivos[uf];
    if(!meta)return()=>{ativo=false;ac.abort();};
    (async()=>{
      try{
        if(!crypto?.subtle)throw Error("Verificação indisponível");
        const resp=await fetch("/dados/politicos/saude-fns/"+uf+".json?v="+meta.sha256,{signal:ac.signal});
        if(!resp.ok)throw Error("HTTP");
        const raw=await resp.arrayBuffer();
        if(raw.byteLength!==meta.bytes)throw Error("Tamanho");
        const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw)),b=>b.toString(16).padStart(2,"0")).join("");
        if(sha!==meta.sha256)throw Error("Hash");
        const loaded=validarPacoteFNS(JSON.parse(new TextDecoder().decode(raw)),uf,manifest);
        if(ativo){setPack(loaded);setErro(false);}
      }catch{if(ativo){setErro(true);setPack(null);}}
    })();
    return()=>{ativo=false;ac.abort();};
  },[uf,tentativa]);
  const ativo=pack?.uf===uf?pack:null;
  const cidades=buscarMunicipiosFNS(ativo?.municipios??[],busca);
  const cidade=ativo?.municipios.find(c=>c.ibge===ibge);
  const p=cidade?.periodos[ano];
  const s=manifest.fontes[ano];
  return <div className="mt-6 space-y-5">
    <div data-editorial-ignore className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm font-medium">Período<select aria-label="Período" value={ano} onChange={e=>setAno(e.target.value)} className={controle}>
        {Object.keys(manifest.fontes).sort().reverse().map(y=><option value={y} key={y}>{periodo(y)}</option>)}
      </select></label>
      <label className="block text-sm font-medium">Estado<select aria-label="Estado" value={uf} onChange={e=>{setUf(e.target.value);setIbge("");setBusca("");setPack(null);setErro(false);}} className={controle}>
        {Object.keys(manifest.arquivos).sort((a,b)=>nomes[a].localeCompare(nomes[b],"pt-BR")).map(v=><option key={v} value={v}>{nomes[v]} ({v})</option>)}
      </select></label>
      <label className="block text-sm font-medium">Buscar município<input aria-label="Buscar município" className={controle} placeholder="Nome ou código IBGE" value={busca} onChange={e=>{setBusca(e.target.value);setIbge("");}} /></label>
      <label className="block text-sm font-medium">Município<select aria-label="Município" value={ibge} onChange={e=>setIbge(e.target.value)} disabled={!ativo} className={controle}>
        <option value="">Escolher município</option>{cidades.map(c=><option value={c.ibge} key={c.ibge}>{c.nome}</option>)}
      </select></label>
    </div>
    {erro?<div role="status" className="rounded-lg border border-[#4C617C] p-4"><p>Não foi possível verificar este arquivo. Nenhum valor estimado foi exibido.</p><button type="button" onClick={()=>{setErro(false);setTentativa(v=>v+1);}} className="mt-2 min-h-11 font-medium text-[#F4C64D] underline">Tentar novamente</button></div>:!ativo?<p role="status" className="text-slate-300">Verificando repasses do estado…</p>:null}
    {ativo&&cidades.length===0&&<p role="status" className="text-sm text-slate-300">Nenhum município neste recorte corresponde à busca. Isso não comprova ausência de repasses.</p>}
    <section id="texto-fns-municipio" className="space-y-4">
      {cidade&&<div className="rounded-xl border border-[#344760] bg-[#14253A] p-4">
        <h2 className="text-2xl font-bold">{cidade.nome} · {uf}</h2>
        <p className="mt-1 text-sm text-slate-300">{periodo(ano)} · Código IBGE {cidade.ibge}</p>
        {p?<><p className="mt-5 text-sm text-slate-300">Valor líquido informado pelo FNS</p><p className="break-words text-3xl font-bold tabular-nums text-[#F4C64D]">{dinheiro(p.liquido)}</p>
          <p className="mt-2 text-sm">Valor bruto informado: <strong>{dinheiro(p.bruto)}</strong></p>
          <div className="mt-4"><PublicacaoAudioButton rootId="texto-fns-municipio" titulo={"Repasses de saúde de "+cidade.nome+" — "+periodo(ano)} rotulo="Ouvir consulta de saúde"/></div>
          <p className="mt-5 text-sm text-slate-300">Por bloco e grupo de financiamento · valores líquidos</p>
          <ul className="mt-2 divide-y divide-[#344760]">
            {[...p.grupos].sort((a,b)=>b[3]-a[3]).map(g=><li key={g[0]+":"+g[1]} className="py-3"><p className="text-xs text-slate-300">{manifest.blocos[g[0]]}</p><p className="mt-1 text-sm font-medium">{manifest.grupos[g[1]]}</p><p className="font-semibold tabular-nums text-white">{dinheiro(g[3])}</p></li>)}
          </ul></>:<p className="mt-4 text-slate-300">Sem linhas municipais elegíveis neste arquivo. Não significa zero recebido.</p>}
      </div>}
      <aside className="rounded-xl border border-[#344760] p-4 text-sm text-slate-300">
        <p>Repasses federais fundo a fundo no recorte municipal. O valor líquido não comprova o gasto, a entrega de serviços ou o destino final em hospitais. Não some estes valores à consulta de emendas: pode haver sobreposição.</p>
        <p className="mt-2">A planilha não indica quanto chegou a cada hospital ou prestador. Para esse passo, consulte os comprovantes do fundo de saúde e contratos locais.</p>
      </aside>
    </section>
    <details className="border-t border-[#344760] pt-2">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[#F4C64D]">Cobertura, metodologia e fontes</summary>
      <p className="text-sm text-slate-300">{n(s.municipios)} municípios com registros no recorte de {periodo(ano)}; {n(s.linhasMunicipais)} linhas municipais validadas. Valores somados em centavos por município, bloco e grupo, a partir do arquivo oficial.</p>
      <p className="mt-2 text-sm">Total líquido somado neste recorte nacional: <strong>{dinheiro(s.liquido)}</strong>.</p>
      <p className="mt-2 text-sm text-slate-300">Última liberação registrada no recorte: {data(s.ultimaLiberacao)}. {n(Object.values(s.exclusoes).reduce((a,b)=>a+b,0))} linhas fora do critério municipal foram excluídas, incluindo repasses estaduais e distritais. O DF não possui municípios. Não somamos saldos bancários, nem comparamos um ano parcial com um ano completo.</p>
      <a className="mt-2 inline-flex min-h-11 items-center font-medium text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer" href={s.urlFinal}>Arquivo oficial FNS (XLSX)</a>
      <p className="break-all text-xs text-slate-400">SHA-256: {s.sha256}</p>
      <a className="mt-2 block min-h-11 py-2 font-medium text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer" href="https://portalfns.saude.gov.br/consultas/">Consultar pagamentos detalhados no FNS</a>
      <a className="block min-h-11 py-2 font-medium text-[#F4C64D] underline" target="_blank" rel="noopener noreferrer" href="https://portalfns.saude.gov.br/downloads/">Todos os arquivos públicos do FNS</a>
    </details>
  </div>;
}
