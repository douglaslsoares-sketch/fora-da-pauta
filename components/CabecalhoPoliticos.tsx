import Link from "next/link";
import { LogoForaDaPauta } from "@/components/LogoForaDaPauta";

export function CabecalhoPoliticos({ titulo }: { titulo: string }) {
  return (
    <header className="mx-auto flex max-w-3xl flex-col items-center gap-3 pb-7 pt-5 text-center">
      <Link href="/" aria-label="Voltar ao início do Fora da Pauta" className="block w-full max-w-[320px] focus-visible:outline-2 focus-visible:outline-[#F4C64D]">
        <LogoForaDaPauta className="block h-auto w-full" />
      </Link>
      <Link href="/politicos" className="mt-2 text-sm font-semibold text-[#F4C64D] hover:underline focus-visible:underline">Decisões</Link>
      {titulo && <h1 className="m-0 text-2xl font-extrabold text-white">{titulo}</h1>}
    </header>
  );
}
