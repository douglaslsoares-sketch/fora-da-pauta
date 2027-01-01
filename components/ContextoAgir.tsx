"use client";

import {createContext,useContext,useState,type ReactNode,type Dispatch,type SetStateAction} from "react";

export type EmendaAgir={ibge:string;codigo:string;municipio:string;uf:string};
type Contexto={emenda:EmendaAgir|null;setEmenda:Dispatch<SetStateAction<EmendaAgir|null>>};
const ContextoAgir=createContext<Contexto>({emenda:null,setEmenda:()=>{}});
export function ContextoAgirProvider({children}:{children:ReactNode}){
  const [emenda,setEmenda]=useState<EmendaAgir|null>(null);
  return <ContextoAgir.Provider value={{emenda,setEmenda}}>{children}</ContextoAgir.Provider>;
}
export function useContextoAgir(){return useContext(ContextoAgir);}
