import ApoioProjeto from "@/components/ApoioProjeto";
import type { Metadata } from "next";
export const metadata: Metadata = {title:"Sustentação independente | Fora da Pauta",description:"Conheça a diretriz de sustentação anônima e a prestação de contas do Fora da Pauta."};
export default function LojaPoliticos(){return <div className="min-h-[100dvh] bg-[#0C192B]"><ApoioProjeto voltar="/politicos" /></div>;}
