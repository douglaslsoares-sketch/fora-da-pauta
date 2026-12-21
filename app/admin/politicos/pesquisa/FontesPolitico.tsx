"use client";
import {useEffect,useState} from "react";
import {classesFonte,endereco,paginaTSE,plataformas,type FontePolitico} from "@/lib/eleicoes/fontes-politicos";

const campo="mt-1 block w-full rounded-lg border border-black/25 bg-white p-2 text-base";
const botao="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
const acao="font-semibold text-blue-800 underline disabled:opacity-50";
const rotulos={pendente:"Pendente",confirmada:"Confirmada",arquivada:"Arquivada"};
type Pessoa={id:string;nomeUrna:string;nomeCompleto:string;uf:string;cargoLabel:string};

export default function FontesPolitico({pessoa,perfilId}:{pessoa:Pessoa;perfilId?:string}){
  const api="/api/admin/fontes-politicos?"+new URLSearchParams({candidatura:pessoa.id});
  const [fontes,setFontes]=useState<FontePolitico[]>([]);
  const [consulta,setConsulta]=useState<{perfis:Pick<FontePolitico,"plataforma"|"url">[];outros:number;consultadoEm:string}|null>(null);
  const perfis=consulta?.perfis??[];
  const porUrl=new Map(fontes.map(f=>[f.url,f] as const));
  const sugestoes=perfis.filter(item=>!porUrl.has(item.url));
  const existentes=perfis.flatMap(item=>porUrl.get(item.url)??[]);
  const [erro,setErro]=useState("");
  const [aviso,setAviso]=useState("");
  const [versao,setVersao]=useState(0);
  const [ocupado,setOcupado]=useState(true);
  const [falhou,setFalhou]=useState(false);
  useEffect(()=>{
    const c=new AbortController();
    fetch(api,{cache:"no-store",signal:c.signal}).then(async r=>{
      const dados=await r.json();
      if(!r.ok)throw new Error(dados.erro);
      if(!c.signal.aborted){setFontes(dados.fontes);setFalhou(false);}
    }).catch(()=>{
      if(!c.signal.aborted){setFalhou(true);setErro("Não foi possível ler as fontes. Atualize a lista.");}
    }).finally(()=>{if(!c.signal.aborted)setOcupado(false);});
    return ()=>c.abort();
  },[api,versao]);

  async function salvar(dados:{acao:string;[k:string]:unknown},form?:HTMLFormElement){
    if(ocupado)return;
    setOcupado(true);setErro("");setAviso("");
    try{
      const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(dados)});
      const resposta=await r.json();
      if(!r.ok)throw new Error(resposta.erro||"Falha ao salvar.");
      if(dados.acao==="descobrir"){setConsulta(resposta);setOcupado(false);return;}
      form?.reset();setAviso(resposta.mensagem);setVersao(n=>n+1);
    }catch(e){setErro(e instanceof Error?e.message:"Falha ao salvar.");setOcupado(false);}
  }
  return <section className="rounded-xl border border-blue-200 bg-white p-4 text-sm sm:p-6">
    <h3 className="text-xl font-bold">Fontes oficiais de {pessoa.nomeUrna}</h3>
    <p className="mt-1">{pessoa.nomeCompleto} · {pessoa.cargoLabel} · {pessoa.uf}</p>
    {!perfilId&&<>
    <p className="mt-2 text-black/70">Cadastre o site ou perfil público da pessoa. A revisão é manual. Nenhuma publicação ou coleta será iniciada aqui.</p>
    <div className="my-4 rounded-lg border border-blue-100 bg-blue-50 p-4">
      <h4 className="font-bold">Redes declaradas nas eleições de 2026</h4>
      <p className="my-2">A consulta usa o número da candidatura na <a href={paginaTSE} target="_blank" rel="noopener noreferrer" className={acao}>base do TSE</a>. Confira se a conta ainda pertence à pessoa antes de confirmar o vínculo.</p>
      <button type="button" className={botao} disabled={ocupado||falhou} onClick={()=>{setConsulta(null);void salvar({acao:"descobrir"});}}>Buscar redes no TSE</button>
      {consulta&&!falhou&&<div aria-live="polite">
        <p className="mt-3 text-xs">Base consultada em {new Date(consulta.consultadoEm).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</p>
        <p className="mt-1">{sugestoes.length===0?"Nenhum perfil novo para sugerir.":"Escolha quais perfis cadastrar como pendentes."}</p>
        {consulta.outros>0&&<p className="text-xs">Endereços em formato ou plataforma sem suporte — {consulta.outros}</p>}
        <ul>{sugestoes.map(item=><li key={item.url} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-white p-3">
          <div className="min-w-0"><strong>{item.plataforma}</strong><br/>
            <a target="_blank" rel="noopener noreferrer" className={acao+" break-all"} href={item.url}>{item.url}</a>
          </div>
          <button type="button" className={acao} disabled={ocupado} onClick={()=>void salvar({acao:"cadastrar",plataforma:item.plataforma,url:item.url,tse:true})}>Cadastrar como pendente</button>
        </li>)}</ul>
        {existentes.length>0&&<div className="mt-4">
          <h5 className="font-bold">Perfis declarados ao TSE já presentes nesta ficha ({existentes.length})</h5>
          <p className="mt-1 text-xs">A coincidência do endereço ajuda na revisão. O vínculo atual exige conferência editorial.</p>
          <ul>{existentes.map(f=><li key={f.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-white p-3">
            <div className="min-w-0">
              <strong>{f.plataforma} · {rotulos[f.estado]}</strong> · {f.classe}<br/>
              <a target="_blank" rel="noopener noreferrer" className={acao+" break-all"} href={f.url}>{f.url}</a>
            </div>
            <a className={acao} href={"#fonte-"+f.id} aria-label={"Ver cadastro de "+f.url}>Ver cadastro</a>
          </li>)}</ul>
        </div>}
      </div>}
    </div>
    <h4 className="font-bold">Cadastro manual</h4>
    <form className="my-4" onSubmit={e=>{
      e.preventDefault();const form=e.currentTarget;
      void salvar({acao:"cadastrar",...Object.fromEntries(new FormData(form))},form);
    }}>
      <fieldset disabled={ocupado||falhou} className="flex flex-wrap items-end gap-3">
        <label>Plataforma<select name="plataforma" className={campo}>{plataformas.map(p=><option key={p}>{p}</option>)}</select></label>
        <label className="min-w-0 flex-auto">Endereço do site, perfil ou canal
          <input type="url" name="url" required maxLength={1800} placeholder="https://" className={campo}/>
        </label>
        <button className={botao}>Cadastrar fonte</button>
      </fieldset>
    </form>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong>{ocupado?"Atualizando…":falhou?"Lista indisponível":fontes.length===1?"1 fonte cadastrada":fontes.length+" fontes cadastradas"}</strong>
      <button type="button" disabled={ocupado} className={acao} onClick={()=>{setErro("");setAviso("");setOcupado(true);setVersao(n=>n+1);}}>Atualizar lista</button>
    </div>
    </>}
    {perfilId&&ocupado&&<p role="status">Atualizando…</p>}
    {perfilId&&!ocupado&&!falhou&&!fontes.some(f=>f.id===perfilId)&&<p>Perfil indisponível. Atualize a verificação.</p>}
    {erro&&<p role="alert" className="mt-2 text-red-800">{erro}</p>}
    {aviso&&<p role="status" className="mt-2 text-green-800">{aviso}</p>}
    {!falhou&&fontes.filter(f=>!perfilId||f.id===perfilId).map(f=>{
      const chave={id:f.id,versao:f.versao};
      const valido=!!endereco(f.url,f.plataforma);
      return <fieldset id={(perfilId?"revisao-":"fonte-")+f.id} key={f.id+"-"+f.estado} disabled={ocupado} className="mt-4 min-w-0 scroll-mt-20 rounded-lg border border-black/15 p-4 target:border-blue-600">
        <legend className="px-1 font-bold">{f.plataforma} · {rotulos[f.estado]}</legend>
        <a href={f.url} target="_blank" rel="noopener noreferrer" className={acao+" break-all"}>{f.url}</a>
        {!falhou&&existentes.includes(f)&&<p className="mt-1 text-sm font-semibold text-blue-800">Endereço encontrado na consulta ao TSE de 2026</p>}
        {f.origem_tse&&<p className="mt-1 text-xs">Origem — <a className={acao} href={paginaTSE} target="_blank" rel="noopener noreferrer">TSE 2026</a> · consulta em {new Date(f.origem_tse).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</p>}
        {f.estado==="arquivada"?<p>Classificação — {f.classe}</p>:<form key={f.classe} className="my-3 flex flex-wrap items-end gap-3" onSubmit={e=>{
          e.preventDefault();
          const classe=new FormData(e.currentTarget).get("classe");
          if(classe!==f.classe)void salvar({...chave,acao:"classificar",classe});
        }}>
          <label>Classificação do perfil
            <select name="classe" defaultValue={f.classe} className={campo}>{classesFonte.map(c=><option key={c}>{c}</option>)}</select>
          </label>
          <button className={acao}>Salvar classificação</button>
          <p className="w-full text-xs text-black/70">Um principal por plataforma. Salvar como histórico ou inativo desmarca a coleta futura.</p>
        </form>}
        {f.confirmada_em&&<div className="mt-2 space-y-1">
          <p>Última confirmação editorial em {new Date(f.confirmada_em).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})} · <a className={acao} href={f.evidencia??undefined} target="_blank" rel="noopener noreferrer">Abrir evidência</a></p>
          <p className="break-words">{f.nota}</p>
        </div>}
        {f.estado==="confirmada"&&<p className="mt-2">{f.preparar?"Selecionada para coleta futura":"Somente consulta manual"}</p>}
        {!valido&&<p className="mt-2 font-semibold text-amber-900">Endereço sem perfil identificável. Confira o link original. Você pode arquivar este registro e cadastrar o perfil correto na pesquisa individual.</p>}
        {valido&&f.estado==="pendente"&&<details className="mt-3">
          <summary className="cursor-pointer font-semibold text-blue-800">Conferir vínculo com {pessoa.nomeUrna}</summary>
          <form className="mt-3 space-y-3" onSubmit={e=>{
            e.preventDefault();const v=new FormData(e.currentTarget);
            void salvar({...chave,acao:"confirmar",nota:v.get("nota"),evidencia:v.get("evidencia"),conferido:v.has("conferido"),preparar:v.has("preparar")});
          }}>
            <label className="block">Outra página que comprove o vínculo, como a ficha no Legislativo
              <input name="evidencia" type="url" placeholder="https://" className={campo} maxLength={1800} required defaultValue={f.evidencia??""}/>
            </label>
            <label className="block">Como você confirmou a identidade?
              <textarea name="nota" required minLength={10} maxLength={600} className={campo} defaultValue={f.nota??""}/>
            </label>
            <label className="block"><input type="checkbox" name="conferido" required/> Conferi a evidência e o vínculo desta fonte com {pessoa.nomeCompleto}.</label>
            <label className="block"><input key={f.classe==="Histórico ou inativo"?"inativo":"ativo"} disabled={f.classe==="Histórico ou inativo"} type="checkbox" name="preparar"/> Selecionar para coleta futura</label>
            <button className={botao}>Confirmar vínculo</button>
          </form>
        </details>}
        <div className="mt-3 flex flex-wrap gap-4">
          {f.estado!=="pendente"&&<button type="button" className={acao} onClick={()=>void salvar({...chave,acao:"reabrir"})}>Reabrir para revisão</button>}
          {f.estado!=="arquivada"&&<button type="button" className={acao} onClick={()=>void salvar({...chave,acao:"arquivar"})}>Arquivar fonte</button>}
        </div>
      </fieldset>;
    })}
  </section>;
}
