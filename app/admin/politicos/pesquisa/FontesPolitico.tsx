"use client";
import {useEffect,useState} from "react";
import {plataformas,type FontePolitico} from "@/lib/eleicoes/fontes-politicos";

const campo="mt-1 block w-full rounded-lg border border-black/25 bg-white p-2 text-base";
const botao="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
const acao="font-semibold text-blue-800 underline disabled:opacity-50";
const rotulos={pendente:"Pendente",confirmada:"Confirmada",arquivada:"Arquivada"};
type Pessoa={id:string;nomeUrna:string;nomeCompleto:string;uf:string;cargoLabel:string};

export default function FontesPolitico({pessoa}:{pessoa:Pessoa}){
  const api="/api/admin/fontes-politicos?"+new URLSearchParams({candidatura:pessoa.id});
  const [fontes,setFontes]=useState<FontePolitico[]>([]);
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

  async function salvar(dados:object,form?:HTMLFormElement){
    if(ocupado)return;
    setOcupado(true);setErro("");setAviso("");
    try{
      const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(dados)});
      const resposta=await r.json();
      if(!r.ok)throw new Error(resposta.erro||"Falha ao salvar.");
      form?.reset();setAviso(resposta.mensagem);setVersao(n=>n+1);
    }catch(e){setErro(e instanceof Error?e.message:"Falha ao salvar.");setOcupado(false);}
  }
  return <section className="rounded-xl border border-blue-200 bg-white p-4 text-sm sm:p-6">
    <h3 className="text-xl font-bold">Fontes oficiais de {pessoa.nomeUrna}</h3>
    <p className="mt-1">{pessoa.nomeCompleto} · {pessoa.cargoLabel} · {pessoa.uf}</p>
    <p className="mt-2 text-black/70">Cadastre o site ou perfil público da pessoa. A revisão é manual. Nenhuma publicação ou coleta será iniciada aqui.</p>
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
      <strong>{ocupado?"Atualizando…":falhou?"Lista indisponível":fontes.length+" fonte(s) cadastrada(s)"}</strong>
      <button type="button" disabled={ocupado} className={acao} onClick={()=>{setErro("");setAviso("");setOcupado(true);setVersao(n=>n+1);}}>Atualizar lista</button>
    </div>
    {erro&&<p role="alert" className="mt-2 text-red-800">{erro}</p>}
    {aviso&&<p role="status" className="mt-2 text-green-800">{aviso}</p>}
    {!falhou&&fontes.map(f=>{
      const chave={id:f.id,versao:f.versao};
      return <fieldset key={f.id+"-"+f.versao} disabled={ocupado} className="mt-4 min-w-0 rounded-lg border border-black/15 p-4">
        <legend className="px-1 font-bold">{f.plataforma} · {rotulos[f.estado]}</legend>
        <a href={f.url} target="_blank" rel="noopener noreferrer" className={acao+" break-all"}>{f.url}</a>
        {f.confirmada_em&&<div className="mt-2 space-y-1">
          <p>Última confirmação editorial em {new Date(f.confirmada_em).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})} · <a className={acao} href={f.evidencia??undefined} target="_blank" rel="noopener noreferrer">Abrir evidência</a></p>
          <p className="break-words">{f.nota}</p>
        </div>}
        {f.estado==="confirmada"&&<p className="mt-2">{f.preparar?"Selecionada para coleta futura":"Somente consulta manual"}</p>}
        {f.estado==="pendente"&&<details className="mt-3">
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
            <label className="block"><input type="checkbox" name="preparar"/> Selecionar para coleta futura</label>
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
