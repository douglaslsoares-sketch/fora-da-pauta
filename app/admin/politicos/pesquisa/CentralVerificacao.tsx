"use client";
import {useRef,useState} from "react";
import {avaliar,niveis,type Pagina,type Relatorio} from "@/lib/eleicoes/verificar-perfis";
import {paginaTSE,plataformas} from "@/lib/eleicoes/fontes-politicos";
import FontesPolitico from "./FontesPolitico";

const botao="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
const link="break-all font-semibold text-blue-800 underline disabled:opacity-50";
const campo="min-w-0 rounded-lg border border-black/20 bg-white p-2";
const cores=["text-red-800","text-amber-800","text-blue-800","text-green-800"];
const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const porPagina=15;

async function pedir<T>(dados:object,signal:AbortSignal):Promise<T>{
  const resposta=await fetch("/api/admin/fontes-politicos/verificar",{method:"POST",cache:"no-store",signal,
    headers:{"Content-Type":"application/json"},body:JSON.stringify(dados)});
  const r=await resposta.json();
  if(!resposta.ok)throw Error(r.erro||"Falha na consulta.");
  return r;
}

export default function CentralVerificacao(){
  const [base,setBase]=useState<Relatorio|null>(null);
  const [paginas,setPaginas]=useState<Pagina[]>([]);
  const [ocupado,setOcupado]=useState(false);
  const [erro,setErro]=useState("");
  const [filtro,setFiltro]=useState("");
  const [rede,setRede]=useState("");
  const [estado,setEstado]=useState("");
  const [nivel,setNivel]=useState(-1);
  const [pagina,setPagina]=useState(0);
  const [aberta,setAberta]=useState("");
  const controle=useRef<AbortController|null>(null);
  function voltar(){setPagina(0);setAberta("");}
  async function verificar(externas:boolean){
    if(controle.current)return;
    const c=new AbortController();
    controle.current=c;setErro("");setOcupado(true);voltar();
    try{
      if(!externas){
        setBase(null);setPaginas([]);
        setBase(await pedir<Relatorio>({acao:"comparar"},c.signal));
      }else if(base){
        for(let i=paginas.length;i<base.paginas.length;i+=6){
          const ids=base.paginas.slice(i,i+6);
          const r=await pedir<{paginas:Pagina[]}>({acao:"paginas",ids},c.signal);
          setPaginas(anteriores=>anteriores.concat(r.paginas));
        }
      }
    }catch(e){
      if(!c.signal.aborted)setErro(e instanceof Error?e.message:"Verificação interrompida.");
    }finally{controle.current=null;setOcupado(false);}
  }
  const porPessoa=new Map<string,Pagina[]>();
  for(const p of paginas){
    const lista=porPessoa.get(p.candidatura)??[];
    lista.push(p);porPessoa.set(p.candidatura,lista);
  }
  const totais=[0,0,0,0];
  const itens=(base?.perfis??[]).map(p=>{
    const resultado=avaliar(p,porPessoa.get(p.pessoa.id)??[]);
    totais[resultado.nivel]++;
    return {p,...resultado};
  });
  const termo=normal(filtro.trim());
  const filtrados=itens.filter(({p,nivel:n})=>(nivel<0||nivel===n)&&(!rede||p.rede===rede)&&(!estado||p.estado===estado)&&
    (!termo||normal([p.pessoa.nomeUrna,p.pessoa.nomeCompleto,p.pessoa.uf,p.pessoa.id,p.url].join(" ")).includes(termo)))
    .sort((a,b)=>a.nivel-b.nivel||a.p.pessoa.nomeUrna.localeCompare(b.p.pessoa.nomeUrna,"pt-BR"));
  const falhas=paginas.filter(p=>p.falha);
  return <section className="space-y-3 rounded-xl border border-black/15 bg-white p-4 text-sm sm:p-6">
    <h3 className="text-lg font-bold">Central de verificação de perfis</h3>
    <p>Compare perfis cadastrados com as declarações ao <a className={link} target="_blank" rel="noopener noreferrer" href={paginaTSE}>TSE em 2026</a> e as referências registradas na revisão. A análise não confirma vínculos nem publica conteúdo.</p>
    <button type="button" className={botao} disabled={ocupado} onClick={()=>void verificar(false)}>{base?"Atualizar verificação":"Verificar perfis cadastrados"}</button>
    {ocupado&&<p role="status">Verificação em andamento… <button type="button" className={link} onClick={()=>controle.current?.abort()}>Interromper</button></p>}
    {erro&&<p role="alert" className="text-red-800">{erro}</p>}
    {base&&<>
      <p>{itens.length} perfis não arquivados com ficha · Base do TSE consultada em {new Date(base.consultadoEm).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</p>
      {base.semFicha>0&&<p>Perfis sem ficha fora da análise — {base.semFicha}</p>}
      <div className="space-y-2 rounded-lg bg-blue-50 p-3">
        <p>Links diretos em sites e páginas institucionais confirmados e selecionados para coleta. Páginas processadas — {paginas.length} de {base.paginas.length}.</p>
        {base.paginas.length===0&&<p>Nenhuma página habilitada para conferir. A análise usa apenas o TSE e as referências cadastradas.</p>}
        {paginas.length<base.paginas.length&&<button type="button" disabled={ocupado} className={link} onClick={()=>void verificar(true)}>{paginas.length?"Continuar conferência":"Conferir links nas páginas selecionadas"}</button>}
        {!!falhas.length&&<details><summary className="cursor-pointer">Páginas indisponíveis ({falhas.length})</summary>
          {falhas.map(g=><p key={g.id}><a href={g.url} className={link} target="_blank" rel="noopener noreferrer">{g.url}</a></p>)}</details>}
        <p>Uma página indisponível ou sem link visível não comprova divergência. Atualizar a verificação reinicia a conferência das páginas.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {niveis.map((n,i)=><button key={n} type="button" aria-pressed={nivel===i} onClick={()=>{setNivel(nivel===i?-1:i);voltar();}}
          className={"rounded-lg border p-3 text-left font-semibold "+cores[i]+(nivel===i?" border-blue-700 bg-blue-50":" border-black/15")}>
          {n}<span className="block text-xl">{totais[i]}</span></button>)}
      </div>
      <details><summary className={"cursor-pointer "+link}>Como interpretar as evidências</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Divergência indica que outra candidatura declarou o mesmo endereço. Verifique a identidade antes de decidir.</li>
          <li>Verificação necessária indica informação insuficiente ou perfil histórico ou inativo.</li>
          <li>Evidência parcial indica declaração ao TSE, link em site ou referência entre fontes da mesma ficha.</li>
          <li>Evidência forte exige declaração da própria candidatura e link direto em página institucional confirmada nos domínios leg.br, gov.br ou jus.br. Confira o contexto do link.</li>
        </ul>
      </details>
      <div className="flex flex-wrap gap-2">
        <input className={campo+" grow"} placeholder="Nome, UF, candidatura ou perfil" aria-label="Pesquisar perfis" value={filtro} onChange={e=>{setFiltro(e.target.value);voltar();}}/>
        <select className={campo} aria-label="Rede" value={rede} onChange={e=>{setRede(e.target.value);voltar();}}>
          <option value="">Todas as redes</option>{plataformas.slice(0,5).map(r=><option key={r}>{r}</option>)}</select>
        <select className={campo} aria-label="Revisão editorial" value={estado} onChange={e=>{setEstado(e.target.value);voltar();}}>
          <option value="">Todas as situações</option><option value="pendente">Pendentes</option><option value="confirmada">Confirmadas</option></select>
        <button type="button" className={link} onClick={()=>{setEstado("");setRede("");setFiltro("");setNivel(-1);voltar();}}>Limpar filtros</button>
      </div>
      <p>{filtrados.length} resultados · Totais acima referentes à análise completa. Após editar uma ficha, atualize a verificação.</p>
      {filtrados.slice(pagina*porPagina,(pagina+1)*porPagina).map(({p,nivel:n,motivos,provas})=><article className="space-y-1 border-t border-black/15 pt-3" key={p.id}>
        <h4 className="font-bold">{p.pessoa.nomeUrna} · {p.pessoa.uf} · {p.rede} · {p.estado} · {p.classe}</h4>
        <a className={link} href={p.url} target="_blank" rel="noopener noreferrer">{p.url}</a>
        <p className={"font-bold "+cores[n]}>{niveis[n]}</p>
        <p>{motivos.join(" ")}</p>
        {provas.map(g=><p key={g.id}>Link direto em <a className={link} href={g.url} target="_blank" rel="noopener noreferrer">{g.url}</a></p>)}
        {p.referencias.map(url=><p key={url}>Referência registrada entre fontes · <a className={link} href={url} target="_blank" rel="noopener noreferrer">{url}</a></p>)}
        <button className={link} disabled={ocupado} type="button" aria-expanded={aberta===p.id} onClick={()=>setAberta(aberta===p.id?"":p.id)}>{aberta===p.id?"Fechar ficha":"Revisar ficha"}</button>
        {aberta===p.id&&<FontesPolitico pessoa={p.pessoa} perfilId={p.id}/>}
      </article>)}
      {filtrados.length>porPagina&&<div className="flex gap-4">
        <button type="button" disabled={!pagina} className={link} onClick={()=>{setPagina(pagina-1);setAberta("");}}>Anterior</button>
        Página {pagina+1} de {Math.ceil(filtrados.length/porPagina)}
        <button type="button" disabled={(pagina+1)*porPagina>=filtrados.length} className={link} onClick={()=>{setPagina(pagina+1);setAberta("");}}>Próxima</button>
      </div>}
    </>}
  </section>;
}
