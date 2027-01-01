import type {Metadata} from "next";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import resumo from "@/data/eleicoes/gerado/resumo-emendas-territorio.json";
import rastreamento from "@/data/eleicoes/gerado/resumo-rastreamento-nacional.json";
import {coberturaMedicoes} from "../../MedicaoConvenioNacional";
import {MetodologiaObrasgov} from "../../ObrasVinculadasNacionais";
const n=(x:number)=>x.toLocaleString("pt-BR");
const data=(v:string|null)=>v && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}) : "Não informada";
const exclusoes=resumo.exclusoes as Record<string,number>;
export const metadata:Metadata={title:"Cobertura, metodologia e fontes",description:"Conheça os critérios de validação e as fontes do rastreamento do dinheiro público."};
export default function Metodologia(){
 return <PaginaPoliticos titulo="Cobertura, metodologia e fontes" largura="ampla" voltarHref="/politicos/dinheiro-publico/brasil/consultas">
      <section className="mt-3 space-y-2" aria-label="Cobertura nacional">
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-xs text-slate-300">Territórios municipais no cadastro IBGE</dt><dd className="text-2xl font-bold text-[#F4C64D] tabular-nums">{n(resumo.municipios)}</dd></div>
        <div><dt className="text-xs text-slate-300">Com linhas de emendas validadas</dt><dd className="text-2xl font-bold text-[#F4C64D] tabular-nums">{n(resumo.municipiosComRegistros)}</dd></div>
        <div><dt className="text-xs text-slate-300">Unidades federativas</dt><dd className="text-xl font-bold tabular-nums">{resumo.estados.length}</dd></div>
        <div><dt className="text-xs text-slate-300">Códigos de emenda distintos no recorte</dt><dd className="text-xl font-bold tabular-nums">{n(resumo.codigosUnicos)}</dd></div>
      </dl>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#344760] pt-4">
        <div><dt className="text-xs text-slate-300">Convênios distintos vinculados</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.instrumentos)}</dd></div>
        <div><dt className="text-xs text-slate-300">Instrumentos com medição registrada</dt><dd className="text-xl font-bold tabular-nums">{n(coberturaMedicoes.instrumentosComMedicao)}</dd></div>
        <div><dt className="text-xs text-slate-300">Municípios com medição vinculada</dt><dd className="text-xl font-bold tabular-nums">{n(coberturaMedicoes.municipiosComMedicao)}</dd></div>
        <div><dt className="text-xs text-slate-300">Cadastro financeiro localizado</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.cadastros)}</dd></div>
        <div><dt className="text-xs text-slate-300">Linhas de recebimento PJ</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.recebimentos)}</dd></div>
        <div><dt className="text-xs text-slate-300">Movimentos de pagamento válidos</dt><dd className="text-xl font-bold tabular-nums">{n(rastreamento.movimentos)}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-slate-300">Cadastro Transferegov: {data(rastreamento.fonteConvenios.lastModified)} · Pagamentos: {data(rastreamento.fontePagamentos.lastModified)}. Vínculos exatos por emenda/localidade e número de instrumento. Não some valores repetidos entre emendas.</p>
      <p className="mt-2 text-xs text-slate-300">Pontos para esclarecer: rejeição, aprovação com ressalvas ou complementação da prestação de contas; rescisão ou anulação do convênio; situação em execução com fim de vigência anterior à data do arquivo. Esses pontos administrativos não avaliam a situação de obras; consulte separadamente os dados do Obrasgov. Não inferimos irregularidades por saldo positivo, medição de 0% ou ausência de documentos. A ausência de pontos não é certificação de regularidade.</p>
      <p className="mt-3 text-xs leading-5 text-slate-300">CGU: arquivo de {data(resumo.fonteCGU.lastModified)}. Consulta em {data(resumo.coletadoEm)}. Identificação por código municipal e UF, conferidos no cadastro IBGE. Excluímos linhas sem município correspondente, sem código válido de emenda e classificações conflitantes. Não é um inventário de todos os recursos federais, estaduais ou municipais.</p>
      </section>
      <MetodologiaObrasgov/>
      <h3 className="mt-4 font-semibold">Como os registros foram identificados</h3>
      <p className="mt-2 text-sm text-slate-300">O parlamentar que indica o recurso não é necessariamente quem recebe ou executa. O valor federal pago não comprova aplicação na finalidade ou entrega.</p>
      <ul className="mt-2 space-y-2 text-sm text-slate-300">
        <li>{n(resumo.linhasValidas)} linhas de classificação validadas por código de município e UF.</li>
        <li>{n(exclusoes.semMunicipioIBGECorrespondente??0)} linhas sem município correspondente no cadastro (inclui localidade estadual, nacional ou não informada).</li>
        <li>{n(exclusoes.semCodigoEmendaValido??0)} linhas municipais sem código de emenda válido.</li>
        <li>{n(exclusoes.ufDivergente??0)} linhas com UF divergente.</li>
        <li>{n(exclusoes.duplicatasIdenticas??0)} duplicatas idênticas e {n(exclusoes.linhasConflitantes??0)} linhas com chave conflitante, excluídas.</li>
      </ul>
      <p className="mt-3 text-sm text-slate-300">Fontes: <a href="https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares" target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">CGU – dados abertos de emendas</a> e <a href="https://servicodados.ibge.gov.br/api/docs/localidades" target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">IBGE – API de localidades</a>. As linhas representam localização da aplicação do recurso informada na CGU; não comprovam recebimento ou entrega. Linhas excluídas podem representar valores públicos que precisam ser investigados por outras fontes, não ausência de recursos.</p>
      <p className="mt-3 break-all text-xs text-slate-300">SHA-256 CGU: {resumo.fonteCGU.sha256}</p>

 </PaginaPoliticos>;
}
