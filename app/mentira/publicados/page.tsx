import Link from "next/link";
import {IlustracaoContraponto} from "@/components/IlustracaoEditorial";
import {listarContrapontos} from "@/lib/contrapontoPublicacao";
export const dynamic="force-dynamic";
export const metadata={title:"Publicações | Mentiras! | ForaDaPauta.org"};
export default async function Page(){
 let itens:Awaited<ReturnType<typeof listarContrapontos>>=[];
 let falha=false;
 try{itens=await listarContrapontos()}catch{falha=true}
 return <main className="min-h-screen bg-[#0C192B] px-5 py-6 text-white"><div className="mx-auto max-w-xl">
 <header className="pb-7 text-center"><h1 className="text-5xl font-extrabold tracking-tight">Mentiras<span className="text-[#EF4444]">!</span></h1><p className="mt-1">Aqui a mentira não se cria.</p></header>
 <h2 className="mb-4 text-xl font-bold">Todas as publicações</h2>
 {falha?<p role="alert">Acervo temporariamente indisponível.</p>:itens.length?<ul className="space-y-3">{itens.map(p=><li key={p.id}><Link href={"/mentira/"+p.id} className="block rounded-xl border border-white/20 bg-[#18283A] p-4 hover:border-[#F4C64D]"><div className="flex items-start gap-3"><IlustracaoContraponto id={p.id} titulo={p.titulo} miniatura/><div className="min-w-0 flex-1"><p className="font-bold">{p.titulo}</p><p className="mt-2 text-xs text-white/70">{new Date(p.publicado_em).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"})}</p><span className="mt-2 inline-block text-sm font-semibold text-[#F4C64D]">Ler e ouvir</span></div></div></Link></li>)}</ul>:<p className="rounded-xl border border-white/25 p-5 text-center">Ainda não há publicações.</p>}
 <Link href="/mentira" className="mt-6 block rounded-xl bg-[#F4C64D] p-4 text-center font-bold text-[#0C192B]">Voltar</Link>
 </div></main>;
}
