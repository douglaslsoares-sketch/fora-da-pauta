import type {Metadata} from "next";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
export const metadata:Metadata={title:"Outros recursos públicos",description:"Consulte o escopo atual e os dados ainda a incorporar ao rastreamento."};
export default function OutrosRecursos(){
  return <PaginaPoliticos titulo="Outros recursos públicos" largura="ampla" voltarHref="/politicos/dinheiro-publico/brasil/consultas">
        <p className="mt-2 text-sm text-slate-200">O objetivo do Políticos é acompanhar os recursos da União, dos estados, do DF e dos municípios, da origem à entrega ao cidadão. A consulta de emendas cobre um recorte das emendas federais, não todo o orçamento público.</p>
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

  </PaginaPoliticos>;
}
