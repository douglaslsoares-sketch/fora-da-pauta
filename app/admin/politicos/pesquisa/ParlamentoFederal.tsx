"use client";
import {useState} from "react";
import type {comparar} from "@/lib/eleicoes/parlamento-federal";

type Linhas=ReturnType<typeof comparar>;
type Dados={linhas:Linhas;avisos:string[];consulta:string;tse?:string;camara:number;senado:number;
  fontes:{manual:string;arquivoCamara:string;listaSenado:string;listaCamara:string}};
const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const data=(s:string)=>new Date(s).toLocaleString("pt-BR");
const botao="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
function Link({url,texto}:{url:string;texto:string}){
  return <a className="break-all text-blue-800 underline" href={url} target="_blank" rel="noopener noreferrer">{texto}</a>;
}
export default function ParlamentoFederal(){
  const [dados,setDados]=useState<Dados|null>(null);
  const [busca,setBusca]=useState(""),[grupo,setGrupo]=useState(""),[casa,setCasa]=useState("");
  const [quantidade,setQuantidade]=useState(10);
  const [ocupado,setOcupado]=useState(""),[erro,setErro]=useState("");
  const [mensagem,setMensagem]=useState("");
  async function importar(lote:Linhas){
    if(ocupado||!lote.length)return;
    if(!window.confirm("Cadastrar "+lote.length+" página(s) institucional(is) de todos os resultados filtrados como pendentes? Nenhuma rede será cadastrada e nenhuma coleta será iniciada."))return;
    setOcupado("lote");setErro("");setMensagem("");
    try{
      const itens=lote.map(l=>({id:l.id,url:l.atual?.pagina}));
      const r=await fetch("/api/admin/fontes-politicos/federais",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({acao:"importar",itens})});
      const corpo=await r.json();
      if(!r.ok){setErro(corpo.erro??"Não foi possível cadastrar o lote.");return;}
      const salvos=new Set<string>(corpo.salvos);
      const enviados=new Set(itens.map(i=>i.id));
      setDados(d=>d&&({...d,linhas:d.linhas.map(l=>enviados.has(l.id)?{...l,estado:salvos.has(l.id)?"pendente":"Consulte novamente"}:l)}));
      setMensagem("Páginas salvas como pendentes — "+salvos.size+" de "+itens.length+". "+(salvos.size<itens.length?"Consulte novamente para revisar as demais. ":"")+"Nenhuma coleta ou publicação iniciada.");
    }catch{setErro("Falha na comunicação. Consulte novamente para conferir o que foi salvo.");}
    finally{setOcupado("");}
  }
  async function executar(linha?:Linhas[number]){
    if(ocupado)return;
    setOcupado(linha?.id??"consulta");setErro("");setMensagem("");
    try{
      const url=linha?"/api/admin/fontes-politicos?"+new URLSearchParams({candidatura:linha.id}):"/api/admin/fontes-politicos/federais";
      const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(linha?{acao:"cadastrar",plataforma:"Página institucional",url:linha.atual?.pagina}:{})});
      const corpo=await r.json();
      if(!r.ok){setErro(corpo.erro??"Não foi possível concluir a operação.");return;}
      if(linha){
        setDados(d=>d&&({...d,linhas:d.linhas.map(l=>l.id===linha.id?{...l,estado:"pendente"}:l)}));
      }else{setDados(corpo);setQuantidade(10);}
    }catch{setErro("Falha na comunicação. Consulte novamente antes de repetir o cadastro.");}
    finally{setOcupado("");}
  }
  const lista=dados?.linhas??[];
  const filtrados=lista.filter(l=>(!casa||l.eleicao===casa)&&
    normal([l.nome,l.civil,l.uf,l.id,l.atual?.nome,...l.links.map(p=>p.url)].join(" ")).includes(normal(busca.trim()))&&
    (!grupo||(grupo==="novas"&&l.atual&&!l.estado)||(grupo==="redes"&&l.links.length)||
     (grupo==="outra"&&l.links.some(p=>p.situacao.startsWith("Outra")))||
     (grupo==="sem"&&!l.atual)||(grupo==="mudanca"&&l.atual&&l.atual.casa!==l.eleicao)));
  const lote=filtrados.filter(l=>l.atual&&!l.estado&&!l.ambiguo);
  return <section className="space-y-3 rounded-xl border border-black/10 bg-white p-5 text-sm">
    <h3 className="text-lg font-bold">Câmara e Senado · Páginas e redes sociais</h3>
    <p>Compare os eleitos em 2026 com quem está em exercício hoje. A consulta usa nome civil completo e UF e não grava dados.</p>
    <button type="button" disabled={!!ocupado} className={botao} onClick={()=>executar()}>{ocupado==="consulta"?"Consultando as Casas…":"Consultar Câmara e Senado"}</button>
    {erro&&<p role="alert" className="text-red-800">{erro}</p>}
    {dados&&<>
      <p role="status"><strong>{lista.filter(l=>l.atual).length} correspondências em {lista.length} eleitos federais</strong> · {lista.filter(l=>l.links.length).length} com redes localizadas</p>
      <p>Consulta em {data(dados.consulta)} · Câmara ({dados.camara}) · Senado ({dados.senado}){dados.tse&&" · Base do TSE em "+data(dados.tse)}</p>
      {dados.avisos.map(a=><p key={a} className="bg-amber-50 p-2 text-amber-900">{a}</p>)}
      <details><summary className="cursor-pointer font-semibold text-blue-800">Fontes e limites da comparação</summary>
        <p className="my-2">A lista em exercício pode mudar. Uma coincidência exige revisão editorial. A ausência de correspondência pode decorrer de grafia, mudança de UF ou dados incompletos. A eleição de 2026 não comprova posse.</p>
        <p><Link url={dados.fontes.listaCamara} texto="Deputados em exercício"/> · <Link url={dados.fontes.arquivoCamara} texto="Cadastro e redes da Câmara"/> · <Link url={dados.fontes.listaSenado} texto="Senadores em exercício"/> · <Link url={dados.fontes.manual} texto="Manual do Senado"/></p>
        <p>Para o Senado, só usamos identificadores com rede explícita no manual. Os links sugeridos não confirmam a titularidade atual.</p>
      </details>
      <div className="flex flex-wrap gap-2 [&>*]:rounded-lg [&>*]:border [&>*]:p-2">
        <input disabled={!!ocupado} className="min-w-0 flex-1" aria-label="Buscar eleito federal" placeholder="Nome, UF, candidatura ou perfil" value={busca} onChange={e=>{setBusca(e.target.value);setQuantidade(10);}}/>
        <select disabled={!!ocupado} aria-label="Casa da eleição de 2026" value={casa} onChange={e=>{setCasa(e.target.value);setQuantidade(10);}}>
          <option value="">Eleição de 2026 · Ambas as Casas</option><option>Câmara</option><option>Senado</option>
        </select>
        <select disabled={!!ocupado} aria-label="Filtrar correspondências" value={grupo} onChange={e=>{setGrupo(e.target.value);setQuantidade(10);}}>
          <option value="">Todos os resultados</option><option value="novas">Páginas para cadastrar</option><option value="redes">Com redes localizadas</option>
          <option value="outra">Rede em outra candidatura</option><option value="mudanca">Mudança de Casa</option><option value="sem">Sem correspondência única</option>
        </select>
      </div>
      <p>Resultados · {filtrados.length}</p>
      {mensagem&&<p role="status" className="font-semibold text-green-800">{mensagem}</p>}
      {lote.length>0&&<div className="space-y-2 rounded-lg bg-blue-50 p-3">
        <strong>Prévia do cadastro em lote · {lote.length} páginas institucionais</strong>
        <p>Inclui todos os resultados filtrados, inclusive os que ainda não aparecem na tela. Ficam de fora páginas já cadastradas, arquivadas, ambíguas ou sem ficha.</p>
        <p>As páginas ficarão pendentes de revisão. Nenhum perfil de rede social será gravado. A coleta e a publicação continuam desativadas para essas páginas.</p>
        <details><summary className="cursor-pointer text-blue-800 underline">Conferir nomes e páginas do lote</summary>
          <ul className="max-h-64 overflow-auto">{lote.map(l=><li key={l.id} className="py-1">{l.nome} · {l.uf} · <Link url={l.atual!.pagina} texto={l.atual!.pagina}/></li>)}</ul>
        </details>
        <button className={botao} type="button" disabled={!!ocupado} onClick={()=>importar(lote)}>
          {ocupado==="lote"?"Revalidando e cadastrando…":"Cadastrar "+lote.length+" como pendentes"}
        </button>
      </div>}
      {filtrados.slice(0,quantidade).map(l=><article key={l.id} className="space-y-1 border-t border-black/10 py-3">
        <strong>{l.nome} · {l.uf} · Eleição 2026 para {l.eleicao==="Câmara"?"a Câmara":"o Senado"}</strong>
        <p>{l.civil} · {l.id}</p>
        {l.atual?<>
          <p>Em exercício · {l.atual.casa} · <Link url={l.atual.pagina} texto={l.atual.nome+" — página institucional"}/></p>
          {l.links.length?<p className="font-semibold">{l.atual.casa==="Senado"?(l.atual.copia?"Manual do Senado · cópia de 21/12/2026":"Identificadores do manual do Senado"):"Redes do cadastro da Câmara"}</p>:<p>Nenhuma rede localizada nas fontes consultadas.</p>}
          {l.links.map(p=><p key={p.url}><Link url={p.url} texto={p.url}/> · {p.situacao}</p>)}
          {!l.estado&&<button type="button" className="font-semibold text-blue-800 underline disabled:opacity-50" onClick={()=>executar(l)} disabled={!!ocupado}>{ocupado===l.id?"Salvando…":"Cadastrar página institucional como pendente"}</button>}
        </>:<p>{l.ambiguo?"Nome ambíguo. Confira a identidade.":"Sem correspondência nas listas disponíveis."}</p>}
        {l.estado&&<p role="status">Cadastro · {l.estado}</p>}
      </article>)}
      {filtrados.length>quantidade&&<button className="text-blue-800 underline" onClick={()=>setQuantidade(q=>q+10)}>Mostrar mais 10</button>}
    </>}
  </section>;
}
