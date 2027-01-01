import type {Metadata} from "next";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import {montarRadar} from "@/lib/eleicoes/radar-fiscalizacao";
import {RadarFiscalizacao} from "../RadarFiscalizacao";
export const metadata:Metadata={title:"Radar de fiscalização",description:"Consulte registros públicos de convênios e obras que merecem esclarecimento."};
export default function Radar(){
  return <PaginaPoliticos titulo="Radar de fiscalização" largura="ampla" voltarHref="/politicos/dinheiro-publico/brasil/consultas">
    <RadarFiscalizacao radar={montarRadar()}/>
  </PaginaPoliticos>;
}
