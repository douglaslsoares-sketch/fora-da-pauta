import type { Metadata } from "next";
import Link from "next/link";
import { AlternativasCompartilhamentoWhatsApp } from "@/components/BotaoCompartilharWhatsApp";

export const metadata: Metadata = { title: "Compartilhar pelo WhatsApp", robots: { index: false, follow: false } };

export default async function CompartilharWhatsApp({ searchParams }: {
  searchParams: Promise<{ texto?: string | string[] }>;
}) {
  const { texto } = await searchParams;
  const mensagem = typeof texto === "string" && texto.length <= 4000 ? texto : "https://foradapauta.org";
  return <main className="min-h-[100dvh] bg-[#0C192B] px-5 py-10 text-white">
    <section className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold text-[#F4C64D]">Compartilhar pelo WhatsApp</h1>
      <p className="mt-3 leading-6 text-slate-200">Se o aplicativo não abriu, escolha o WhatsApp Messenger (comum) ou copie a mensagem e cole na conversa. Não é necessário instalar o WhatsApp Business.</p>
      <AlternativasCompartilhamentoWhatsApp mensagem={mensagem} />
      <Link href={mensagem.includes("foradapauta.org/politicos") ? "/politicos" : "/#menu"} className="mt-6 inline-flex min-h-11 items-center font-semibold text-[#F4C64D] underline underline-offset-4">Voltar ao site</Link>
    </section>
  </main>;
}
