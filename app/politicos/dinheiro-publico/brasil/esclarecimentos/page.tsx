import type {Metadata} from "next";
import {Suspense} from "react";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import {montarIndiceTerritorio} from "@/lib/eleicoes/indice-territorio";
import {PedidoEsclarecimentos} from "./PedidoEsclarecimentos";

export const metadata:Metadata={title:"Pedir esclarecimentos sobre uma emenda",description:"Prepare uma solicitação de esclarecimentos sobre o caminho de uma emenda federal identificada na consulta."};

export default function Esclarecimentos(){
  return <Suspense fallback={<PaginaPoliticos titulo="Pedir esclarecimentos" voltarHref="/politicos/dinheiro-publico/brasil"><p role="status" className="text-sm text-slate-300">Carregando a consulta…</p></PaginaPoliticos>}>
    <PedidoEsclarecimentos municipios={montarIndiceTerritorio().municipios}/>
  </Suspense>;
}
