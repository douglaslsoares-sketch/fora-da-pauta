import type {Metadata} from "next";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import {municipios} from "@/lib/politicos/municipais";
export const metadata:Metadata={title:"Despesas e transparência da Câmara de Londrina | Políticos",description:"Limites de vencimentos e fontes oficiais para conferir despesas legislativas."};
export default function DespesasMunicipais(){
 const c=municipios[0];const f=c.financeiro;
 return <PaginaPoliticos titulo="Despesas da Câmara de Londrina" voltarHref="/politicos/municipais">
  <article id="texto-despesas-municipais" data-publicacao-texto>
    <p className="text-slate-200">Entenda o limite de gastos de pessoal dos gabinetes e consulte as despesas nos documentos oficiais. Os valores abaixo não são pagamentos individuais.</p>
    <div className="mt-3"><PublicacaoAudioButton rootId="texto-despesas-municipais" titulo="Despesas e transparência da Câmara de Londrina"/></div>
    <section className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4">
      <h2 className="font-semibold text-slate-100">Limite de vencimentos de um gabinete de vereador</h2>
      <p className="mt-2 text-3xl font-bold tabular-nums text-[#F4C64D]">{f.limiteVencimentosGabinete.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}</p>
      <p className="mt-2 text-sm text-slate-300">Vigência informada pela Câmara: fevereiro de 2026 a janeiro de 2027. Até {f.maxCargosComissao} cargos em comissão. É o limite da soma dos vencimentos dos servidores do gabinete regular, não a despesa efetiva, nem o subsídio do vereador.</p>
      <p className="mt-3 text-sm text-slate-200">O portal da Câmara informa que não há pagamento de verba de representação nem verba de gabinete. Isso não significa que não existam custos de pessoal, viagens ou outras despesas da instituição.</p>
      <a href={c.fontes.limites.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Consultar os limites oficiais</a>
    </section>
    <section className="mt-6">
      <h2 className="text-xl font-bold">Conferir gastos e prestação de contas</h2>
      <p className="mt-2 text-sm text-slate-300">A coleta dos pagamentos por pessoa, período e natureza ainda não foi incorporada. Consulte os canais oficiais; não confunda teto, autorização, empenho e pagamento.</p>
      <ul className="mt-3 divide-y divide-[#344760]">{f.fontes.filter(id=>id!=="limites").map(id=><li key={id}><a href={c.fontes[id].url} target="_blank" rel="noopener noreferrer" className="block min-h-11 py-3 text-sm text-[#F4C64D] underline">{c.fontes[id].titulo}</a></li>)}</ul>
    </section>
  </article>
 </PaginaPoliticos>;
}
