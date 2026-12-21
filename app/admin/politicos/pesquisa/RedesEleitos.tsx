"use client";
import {useState} from "react";
import {paginaTSE} from "@/lib/eleicoes/fontes-politicos";

type Relatorio={
  total:number;semFicha:number;comPerfil:number;consultadoEm:string;quantidade:number;versao:string;salvos?:number;
  redes:{plataforma:string;eleitos:number;novos:number;existentes:number;arquivados:number;conflitos:number;semFicha:number}[];
  pendencias:{id:string;nome:string;uf:string;motivo:string}[];
};
const botao="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";

export default function RedesEleitos(){
  const [dados,setDados]=useState<Relatorio|null>(null);
  const [erro,setErro]=useState("");
  const [ocupado,setOcupado]=useState(false);
  const [filtro,setFiltro]=useState("");
  async function executar(acao:"consultar"|"importar"){
    if(ocupado)return;
    setOcupado(true);setErro("");setFiltro("");
    try{
      const r=await fetch("/api/admin/fontes-politicos/eleitos",{method:"POST",cache:"no-store",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({acao,versao:dados?.versao})});
      const resposta=await r.json();
      if(!r.ok)throw Error(resposta.erro||"Consulte novamente.");
      setDados(resposta);
    }catch(e){
      setDados(null);setErro(e instanceof Error?e.message:"Confira a conexão e consulte novamente.");
    }finally{setOcupado(false);}
  }
  const itens=dados?.pendencias.filter(p=>[p.nome,p.uf,p.motivo,p.id].join(" ").toLowerCase().includes(filtro.trim().toLowerCase()))??[];
  return <section className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm sm:p-6">
    <h3 className="text-lg font-bold">Redes sociais dos eleitos em 2026</h3>
    <p className="my-2">Compare os endereços declarados ao <a className="underline" href={paginaTSE} target="_blank" rel="noopener noreferrer">TSE</a> com as fichas. A consulta não grava perfis.</p>
    <button type="button" disabled={ocupado} className={botao} onClick={()=>void executar("consultar")}>Consultar todos os eleitos</button>
    <p role="status" className="mt-2">{ocupado?"Processando…":erro}</p>
    {dados&&!ocupado&&<>
      <p className="font-semibold">{dados.comPerfil} de {dados.total} eleitos com perfil reconhecido na base do TSE</p>
      {dados.semFicha>0&&<p className="my-2 rounded bg-amber-50 p-2 text-amber-950">
        Eleitos sem ficha de candidatura — {dados.semFicha}. Seus perfis ficam fora da importação.
        Para ver os nomes, abra Pesquisa complementar e filtre por “Sem ficha”.
      </p>}
      <p>Base consultada em {new Date(dados.consultadoEm).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}. A declaração não confirma o vínculo atual.</p>
      <div className="my-3 overflow-x-auto rounded-lg bg-white p-3">
        <table className="w-full text-right">
          <caption className="mb-2 text-left">{dados.salvos===undefined?"Prévia":"Situação antes da importação"} · Eleitos distintos por rede e quantidade de perfis por situação</caption>
          <thead><tr>{["Rede","Eleitos","Novos","Já cadastrados","Arquivados","Conflitos","Sem ficha"].map(t=><th key={t} className="px-2 first:text-left">{t}</th>)}</tr></thead>
          <tbody>{dados.redes.map(r=><tr key={r.plataforma} className="border-t">
            <th scope="row" className="p-2 text-left">{r.plataforma}</th>
            {[r.eleitos,r.novos,r.existentes,r.arquivados,r.conflitos,r.semFicha].map((v,i)=><td key={i} className="px-2">{v}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <details className="my-3">
        <summary className="cursor-pointer font-semibold">Pesquisa complementar ({dados.pendencias.length})</summary>
        <p>Uma ausência na consulta não significa que a pessoa não tenha redes sociais.</p>
        <input className="my-2 w-full rounded border bg-white p-2" aria-label="Filtrar pendências" placeholder="Filtrar por nome, UF, candidatura ou motivo" value={filtro} onChange={e=>setFiltro(e.target.value)}/>
        <p>{itens.length} resultados</p>
        <ul className="max-h-72 divide-y overflow-y-auto">{itens.map(p=><li className="py-2" key={p.id}><strong>{p.nome} · {p.uf}</strong> · {p.id}<br/>{p.motivo}</li>)}</ul>
      </details>
      {dados.salvos!==undefined?<p role="status" className="font-semibold text-green-900">Perfis salvos como pendentes — {dados.salvos} de {dados.quantidade}. Consulte novamente para atualizar a cobertura. Se houver uma ficha aberta, clique em Atualizar lista.</p>:
        dados.quantidade===0?<p>Nenhum perfil novo para importar.</p>:<>
          <p className="mb-2">Só os perfis novos serão gravados, sem iniciar coleta ou publicação. Cadastros existentes, arquivados e conflitos ficam de fora.</p>
          <button type="button" className={botao} onClick={()=>void executar("importar")}>Cadastrar {dados.quantidade} como pendentes</button>
        </>}
    </>}
  </section>;
}
