import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";
import { ConsultaEmendas } from "./ConsultaEmendas";

export const metadata: Metadata = {
  title: "Rastreamento do dinheiro público | Políticos",
  description: "Consulte um recorte de emendas parlamentares federais com localidade identificada e acompanhe as etapas da despesa.",
};

export default function DinheiroPublico() {
  return (
    <main className="min-h-screen bg-[#0C192B] px-5 py-8 text-white sm:px-8">
      <div id="texto-rastreamento" data-publicacao-texto className="mx-auto max-w-3xl">
        <Link href="/politicos" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Voltar para Políticos</Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Rastreamento do dinheiro público</h1>
        <p className="mt-3 text-slate-200">Quem indicou os recursos? Para qual finalidade? Quanto foi empenhado, liquidado e pago? E o que chegou à população?</p>
        <div className="mt-4"><PublicacaoAudioButton rootId="texto-rastreamento" titulo="Rastreamento do dinheiro público"/></div>
        <Link href="/politicos/dinheiro-publico/brasil" className="mt-5 flex min-h-11 items-center justify-center rounded-xl bg-[#F4C64D] px-4 py-3 text-center font-bold text-[#0C192B]">Consultar emendas por estado e município</Link>
        <figure className="mt-5 overflow-hidden rounded-xl border border-[#344760] bg-[#14253A]">
          <Image
            src="/politicos/ilustracoes/rastreamento-dinheiro-publico.webp"
            alt="Ilustração de documentos orçamentários e uma lupa ligados a uma escola, um posto de saúde e uma ponte, representando a fiscalização do dinheiro público."
            width={1200}
            height={675}
            unoptimized
            className="h-auto w-full"
          />
          <figcaption className="px-3 py-2 text-xs leading-relaxed text-slate-300">
            <p>Dos registros do orçamento aos serviços e obras que chegam à população. Ilustração conceitual do Fora da Pauta, gerada por IA; não representa locais reais.</p>
          </figcaption>
        </figure>
        <p className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4 text-sm text-slate-200">Fiscalize o fato, não presuma culpa. O autor indica a emenda; o órgão ou entidade recebe e executa o recurso. Saldo, atraso, falta de documentos ou diferença de valores são pontos a esclarecer. A destinação irregular e a responsabilidade individual exigem documentos e apuração.</p>
        <div data-editorial-ignore><ConsultaEmendas /></div>
        <section className="mt-8 border-t border-[#344760] pt-6">
          <h2 className="text-xl font-bold">Do recurso ao resultado</h2>
          <ol className="mt-4 space-y-4">
            {[
              ["Autorizado", "Valor previsto no orçamento. Esta base não fornece o valor autorizado."],
              ["Empenhado", "Compromisso orçamentário registrado para a despesa."],
              ["Liquidado", "Reconhecimento administrativo do direito do credor após verificação da obrigação."],
              ["Pago", "Pagamento registrado pelo governo federal. Não comprova, sozinho, a entrega final à população."],
              ["Recebimento e aplicação", "Identifique desembolsos, saldo da conta, pagamentos e devoluções registradas. Concilie esses valores com os contratos, notas fiscais e metas do plano de trabalho; autor da indicação não é necessariamente o responsável pela execução."],
              ["Resultado para a população", "Exige evidências da obra concluída, do equipamento entregue ou do serviço efetivamente prestado. Há evidências documentais ou medições em parte dos convênios; acompanhe os documentos de cada instrumento. A qualidade e o impacto do serviço não foram avaliados."],
            ].map(([titulo, descricao]) => <li key={titulo} className="border-l-2 border-[#F4C64D] pl-4"><h3 className="font-semibold">{titulo}</h3><p className="mt-1 text-sm text-slate-300">{descricao}</p></li>)}
          </ol>
        </section>
        <section className="mt-8 border-t border-[#344760] pt-6">
          <h2 className="text-xl font-bold">Fontes oficiais para continuar a fiscalização</h2>
          <ul className="mt-3 space-y-4 text-sm">
            <li><a href="https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C64D] underline">CGU — dados abertos de emendas parlamentares</a><p className="mt-1 text-slate-300">Origem das linhas de execução orçamentária e arquivos relacionados.</p></li>
            <li><a href="https://portaldatransparencia.gov.br/dicionario-de-dados/emendas-parlamentares" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C64D] underline">Dicionário de dados das emendas</a></li>
            <li><a href="https://api-publica.transferegov.gestao.gov.br/" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C64D] underline">Transferegov — dados abertos e transferências especiais</a><p className="mt-1 text-slate-300">Fonte complementar. O recorte utiliza os arquivos públicos de convênios, licitações, contratos e metas; a integração direta de transferências especiais ainda não foi validada.</p></li>
            <li><a href="https://portal.londrina.pr.gov.br/emendas-parlamentares" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C64D] underline">Prefeitura de Londrina — emendas parlamentares</a><p className="mt-1 text-slate-300">Orientações e links da Prefeitura para consultar emendas, inclusive transferências especiais.</p></li>
            <li><a href="https://www.gov.br/transferegov/pt-br/sistemas/acesso-livre" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C64D] underline">Transferegov — consulta de instrumentos e propostas</a><p className="mt-1 text-slate-300">Pesquise pelo número do convênio e confira os documentos do instrumento.</p></li>
            <li><a href="https://falabr.cgu.gov.br/" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C64D] underline">Fala.BR — pedir informações ou esclarecimentos a órgãos federais</a></li>
          </ul>
        </section>
        <p className="mt-8 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
      </div>
    </main>
  );
}
