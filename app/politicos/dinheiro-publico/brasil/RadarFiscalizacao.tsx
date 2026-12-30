import {useMemo,useState} from "react";
import type {Radar,ItemRadar} from "@/lib/eleicoes/radar-fiscalizacao";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";

const input="mt-1 w-full min-h-11 rounded-lg border border-[#4C617C] bg-[#0C192B] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
const data=(iso:string|null)=>iso?iso.slice(8,10)+"/"+iso.slice(5,7)+"/"+iso.slice(0,4):"Indisponível";
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const num=(x:number)=>x.toLocaleString("pt-BR");

export function RadarFiscalizacao({radar,consultar}:{radar:Radar;consultar:(item:ItemRadar,codigo:string)=>void}){
  const [uf,setUf]=useState("");
  const [motivo,setMotivo]=useState("");
  const [busca,setBusca]=useState("");
  const [limite,setLimite]=useState(12);
  const opcoes=useMemo(()=>[...new Map(radar.itens.flatMap(i=>i.motivos.map(m=>[m.id,m.titulo] as const))).entries()].sort((a,b)=>a[1].localeCompare(b[1],"pt-BR")),[radar]);
  const filtrados=useMemo(()=>radar.itens.filter(i=>(!uf||i.uf===uf)&&(!motivo||i.motivos.some(m=>m.id===motivo))&&norm([i.municipio,i.ibge,i.nome,i.identificador,...i.emendas].join(" ")).includes(norm(busca))),[radar,uf,motivo,busca]);
  const municipios=new Set(radar.itens.map(i=>i.ibge)).size;
  return <details className="mt-5 rounded-xl border border-[#4C617C] bg-[#14253A] p-4" id="radar-fiscalizacao">
    <summary className="min-h-11 cursor-pointer py-2 font-bold text-[#F4C64D]">Radar de fiscalização</summary>
    <div id="texto-radar-fiscalizacao" className="mt-1 space-y-2">
      <p className="text-sm">Identifique registros públicos que merecem esclarecimento, antes mesmo de virarem notícia.</p>
      <p className="text-sm text-slate-300"><strong className="text-white">{num(radar.itens.length)} registros de atenção em {num(municipios)} municípios</strong> · {radar.ufsVerificadas.length} UFs verificadas neste recorte.</p>
      <p className="text-xs text-slate-300">Um registro por convênio ou obra e município; um item pode ter vários motivos e vínculos com emendas. Não são casos de corrupção, nem valores de prejuízo. Ausência de alerta não comprova regularidade.</p>
      <p className="text-xs text-slate-300">Data de referência: Transferegov {data(radar.referenciaConvenios)} · Obrasgov {data(radar.referenciaObras)}. Recalculado a cada publicação da base; não é consulta em tempo real.</p>
      {radar.ufsIndisponiveis.length>0&&<p role="status" className="text-sm text-[#F4C64D]">Cobertura incompleta: não foi possível validar {radar.ufsIndisponiveis.join(", ")}.</p>}
      {!radar.referenciaObras&&<p role="status" className="text-sm text-[#F4C64D]">Base de obras indisponível ou incompatível; somente pontos administrativos são exibidos.</p>}
    </div>
    <div className="mt-3"><PublicacaoAudioButton rootId="texto-radar-fiscalizacao" titulo="Radar de fiscalização — critérios" rotulo="Ouvir critérios do radar"/></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Estado no radar<select aria-label="Estado no radar" className={input} value={uf} onChange={e=>{setUf(e.target.value);setLimite(12);}}><option value="">Todos os estados e DF</option>{radar.ufsVerificadas.map(s=><option key={s}>{s}</option>)}</select></label>
      <label className="text-sm">Motivo para esclarecer<select aria-label="Motivo para esclarecer" className={input} value={motivo} onChange={e=>{setMotivo(e.target.value);setLimite(12);}}><option value="">Todos os motivos</option>{opcoes.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    </div>
    <label className="mt-3 block text-sm">Buscar no radar<input aria-label="Buscar no radar" className={input} placeholder="Município, obra, convênio ou emenda" value={busca} onChange={e=>{setBusca(e.target.value);setLimite(12);}}/></label>
    <p role="status" className="mt-3 text-sm text-slate-300">{num(filtrados.length)} registros no filtro.</p>
    {!filtrados.length&&<p className="mt-2 text-sm">Nenhum registro neste filtro da base validada.</p>}
    <ol className="mt-3 space-y-2">
      {filtrados.slice(0,limite).map(i=><li key={[i.uf,i.ibge,i.tipo,i.identificador].join(":")} className="rounded-lg border border-[#344760] bg-[#0C192B] p-3">
        <p className="font-semibold">{i.municipio} ({i.uf})</p>
        <p className="mt-1 text-xs text-slate-300">{i.tipo==="obra"?"Obra · CIPI ":"Convênio "}{i.identificador}</p>
        {i.nome&&<p className="mt-1 break-words text-sm">{i.nome}</p>}
        <ul className="mt-2 space-y-1">{i.motivos.map(m=><li key={m.id} className="text-sm font-medium text-[#F4C64D]">{m.titulo}</li>)}</ul>
        <div className="mt-2 flex flex-wrap gap-2">{i.emendas.map(c=><button key={c} type="button" onClick={()=>consultar(i,c)} className="min-h-11 rounded-lg border border-[#4C617C] px-3 text-left text-sm text-[#F4C64D] underline underline-offset-4">Consultar emenda {c}</button>)}</div>
      </li>)}
    </ol>
    {filtrados.length>limite&&<button type="button" className="mt-3 min-h-11 w-full rounded-lg border border-[#4C617C] text-sm font-medium text-[#F4C64D]" onClick={()=>setLimite(v=>v+12)}>Mostrar mais registros</button>}
    <p className="mt-4 text-xs text-slate-300">Fontes dos registros: <a className="text-[#F4C64D] underline" href="https://portal.transferegov.sistema.gov.br/" target="_blank" rel="noopener noreferrer">Transferegov</a>, <a className="text-[#F4C64D] underline" href="https://obrasgov.sistema.gov.br/cipi-frontend/" target="_blank" rel="noopener noreferrer">Obrasgov</a> (base <a className="text-[#F4C64D] underline" href="/dados/politicos/obrasgov-nacional.json">derivada</a> sob <a className="text-[#F4C64D] underline" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>) e <a className="text-[#F4C64D] underline" href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer">Portal da Transparência</a>. Confira documentos, decisões, prorrogações e entregas antes de concluir.</p>
  </details>;
}
