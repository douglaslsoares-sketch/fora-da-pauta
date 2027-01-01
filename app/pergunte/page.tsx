import Link from "next/link";
import type { Metadata } from "next";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";
import { PergunteExperience } from "@/components/PergunteExperience";
import { origemPergunte } from "@/lib/pergunte-modelo";

export const metadata: Metadata = {title:"Pergunte",description:"O que você quer entender? Consulte o acervo ou proponha uma pesquisa ao Fora da Pauta."};

export default async function Page({searchParams}:{searchParams:Promise<{origem?:string}>}) {
  const origem = origemPergunte((await searchParams).origem);
  return <main className="min-h-[100dvh] bg-[#0C192B] px-5 py-8 text-white">
    <section className="mx-auto max-w-xl">
      <header className="mx-auto mb-8 max-w-[260px]"><LogoForaDaPauta className="block h-auto w-full"/></header>
      <h1 className="text-3xl font-bold tracking-tight text-[#F4C64D] sm:text-4xl">O que você quer entender?</h1>
      <p className="mt-3 text-base leading-7 text-slate-200">Pergunte ao Fora da Pauta. Se ainda não tivermos a resposta, podemos investigar.</p>
      <PergunteExperience origem={origem}/>
      <Link href={origem === "/" ? "/#menu" : origem} className="mt-8 inline-flex min-h-12 items-center rounded-xl border border-white/40 px-6 py-2 font-semibold text-white">Fechar</Link>
    </section>
  </main>;
}
