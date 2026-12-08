import Link from "next/link";
import {listarContrapontos} from "@/lib/contrapontoPublicacao";
export const dynamic="force-dynamic";
export const metadata={title:"Mentira! | ForaDaPauta.org",description:"Aqui a mentira não se cria. Confira as alegações e as evidências."};
export default async function Page(){
 let publicados:Awaited<ReturnType<typeof listarContrapontos>>=[];
 let falha=false;
 try{publicados=await listarContrapontos()}catch{falha=true}
 const ultimo=publicados[0];
 return <main className="min-h-screen bg-[#0C192B] px-5 py-6 text-white"><div className="mx-auto max-w-xl">
 <header className="pb-8 text-center"><h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl">Mentira<span className="text-[#EF4444]">!</span></h1><p className="mt-1 font-medium">Aqui a mentira não se cria.</p></header>
 {falha?<p role="alert" className="rounded-xl border border-white/25 p-5 text-center">Acervo temporariamente indisponível.</p>:ultimo?<section className="rounded-2xl border border-white/25 bg-[#18283A] p-5"><p className="text-sm font-semibold text-[#F4C64D]">Última publicação</p><h2 className="mt-3 text-2xl font-bold">{ultimo.titulo}</h2><Link href={"/mentira/"+ultimo.id} className="mt-5 block rounded-xl bg-[#F4C64D] p-4 text-center font-bold text-[#0C192B]">Ler e ouvir</Link></section>:<p className="rounded-2xl border border-white/25 p-5 text-center">Em breve, nossa primeira publicação.</p>}
 <Link href="/mentira/publicados" className="mt-3 block rounded-xl bg-[#F4C64D] p-4 text-center font-bold text-[#0C192B]">Todas as publicações</Link>
 <Link href="/" className="mt-7 block p-3 text-center font-semibold text-[#F4C64D]">Fechar</Link>
 <footer className="mt-6 border-t border-white/20 pt-5 text-center text-xl font-bold">ForaDaPauta<span className="text-[#F4C64D]">.org</span></footer>
 </div></main>;
}
