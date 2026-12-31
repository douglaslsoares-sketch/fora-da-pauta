import type {Metadata} from "next";
import Link from "next/link";
import {ConsultaTerritorio} from "./ConsultaTerritorio";
import {montarRadar} from "@/lib/eleicoes/radar-fiscalizacao";

export const metadata:Metadata={
  title:"Emendas por município | Políticos",
  description:"Rastreie emendas federais por município, autoria, recebedores, instrumentos e movimentação financeira publicada."
};

export default function EmendasBrasil(){
  return <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href="/politicos" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Voltar para Políticos</Link>
      <h1 className="mt-5 max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">Para onde está indo o nosso dinheiro?</h1>
      <p className="mt-2 text-slate-300">Emendas federais · cobertura parcial.</p>
      <Link href="/politicos/investigacoes" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-[#F4C64D] underline underline-offset-4">Investigações especiais</Link>
      <div className="mb-4"><Link href="/politicos/dinheiro-publico/saude" className="inline-flex min-h-11 items-center text-sm font-medium text-[#F4C64D] underline underline-offset-4">Consultar repasses federais para a saúde</Link></div>
      <ConsultaTerritorio radar={montarRadar()}/>
      <details className="mt-4 border-t border-[#344760] pt-2">
        <summary className="min-h-11 cursor-pointer py-3 font-medium text-[#F4C64D]">Outros recursos públicos</summary>
        <p className="mt-2 text-sm text-slate-200">O objetivo do Políticos é acompanhar os recursos da União, dos estados, do DF e dos municípios, da origem à entrega ao cidadão. A consulta acima cobre um recorte das emendas federais, não todo o orçamento público.</p>
        <ul className="mt-4 divide-y divide-[#344760] text-sm">
          {[
            ["Emendas federais com localidade municipal","Integrado: autoria, orçamento e vínculos disponíveis; execução e entrega ainda parciais.","https://portaldatransparencia.gov.br/emendas"],
            ["Emendas sem município identificado, inclusive localidade estadual ou nacional","A integrar, sem atribuir valores a um município por suposição.","https://portaldatransparencia.gov.br/emendas"],
            ["Demais transferências federais e transferências especiais (Pix)","A ampliar: modalidades, recebedores, instrumentos e acompanhamento dos planos de trabalho.","https://portal.transferegov.sistema.gov.br/"],
            ["Saúde: repasses e contas dos fundos","Repasses fundo a fundo municipais integrados; saldos e aplicação final ainda a ampliar.","https://portalfns.saude.gov.br/consultas/"],
            ["Educação: repasses e programas","A integrar: dados de liberações e programas do FNDE.","https://www.gov.br/fnde/pt-br/acesso-a-informacao/dados-abertos/o-que-se-pode-acessar"],
            ["Orçamentos estaduais, distrital e municipais","A integrar: contas anuais e execução fiscal; portais de transparência e tribunais de contas de cada ente.","https://manualsiconfi.tesouro.gov.br/area-publica/consultas/consultar-finbra/consultar-dados-finbra"],
            ["Contratos e compras nas três esferas","A integrar nacionalmente: PNCP e fontes locais; contratos, pagamentos e comprovantes de entrega precisam ser conciliados.","https://www.gov.br/pncp/pt-br/acesso-a-informacao/copy_of_dados-abertos"]
          ].map(([titulo,estado,url])=><li key={titulo} className="py-3"><h3 className="font-medium">{titulo}</h3><p className="mt-1 text-slate-300">{estado}</p><a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-[#F4C64D] underline">Consultar fonte oficial</a></li>)}
        </ul>
        <p className="mt-2 rounded-lg bg-[#0C192B] p-3 text-sm text-slate-300">Mesmo quando uma etapa estiver documentada, não significa que o dinheiro foi aplicado corretamente. Divergências, atrasos, saldos e falta de documentos são pontos de apuração, não acusações de irregularidade.</p>
      </details>
      <p className="mt-6 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
    </div>
  </main>;
}
