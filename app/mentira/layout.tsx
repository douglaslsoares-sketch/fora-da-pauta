import type {ReactNode} from "react";
import {RodapeEcossistema} from "@/components/RodapeEcossistema";

export default function Layout({children}:{children:ReactNode}){
 return <div className="flex min-h-[100dvh] flex-col bg-[#0C192B] text-white">
  <div className="flex-1 pb-[calc(120px+env(safe-area-inset-bottom))]">{children}</div>
  <RodapeEcossistema base="/mentira"/>
 </div>;
}
