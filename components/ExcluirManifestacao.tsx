"use client";
import {useFormStatus} from "react-dom";
export function ExcluirManifestacao({id,acao}:{id:string;acao:(form:FormData)=>Promise<void>}){
 return <form action={acao} onSubmit={e=>{if(!window.confirm("Excluir definitivamente esta manifestação? Esta ação não poderá ser desfeita."))e.preventDefault();}}>
  <input type="hidden" name="id" value={id}/><Botao/>
 </form>;
}
function Botao(){
 const {pending}=useFormStatus();
 return <button type="submit" disabled={pending} className="rounded-lg border border-red-700 px-4 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">{pending?"Excluindo...":"Excluir"}</button>;
}
