import {IlustracaoEditorial} from "@/components/IlustracaoEditorial";
import {GraficoValores} from "@/components/GraficoValores";

// A visualização só é exibida junto ao trecho da publicação que a fundamenta.
// Se o texto mudar, rever o vínculo antes de reapresentar os números.
export function VisualAposParagrafo({slug,paragrafo}:{slug?:string;paragrafo:string}){
  if(slug==="o-poder-de-informar"){
    if(paragrafo.includes("41,6% do investimento em mídia")&&paragrafo.includes("39,5% à televisão")&&paragrafo.includes("307 agências")&&paragrafo.includes("janeiro e setembro deste ano"))return <div data-editorial-ignore>
      <GraficoValores titulo="Participação no investimento em mídia medido" unidade="percentual" linhas={[{id:"internet",rotulo:"Internet",valor:41.6},{id:"tv",rotulo:"Televisão",valor:39.5}]} nota="Jan.–set. de 2026 · 307 agências participantes · valores faturados pelos veículos, sem desconto-padrão. Apenas os dois meios mencionados no texto; não é a totalidade do investimento."/>
      <p className="mt-2 text-xs">Fonte: <a href="https://www.cenp.com.br/cenp-meios-relatorios/painel-janeiro-a-setembro-2026" target="_blank" rel="noopener noreferrer" className="font-medium text-[#F4C64D] underline">Cenp-Meios — painel de janeiro a setembro de 2026</a>.</p>
    </div>;
    if(paragrafo.includes("A possibilidade de ouvir diretamente a fonte da informação modifica uma relação"))return <IlustracaoEditorial tema="meios-informacao"/>;
  }
  if(slug==="quem-e-o-mercado"&&paragrafo.includes("estamos falando de bancos, corretoras, fundos de investimento, investidores"))return <IlustracaoEditorial tema="mercado-financeiro"/>;
  return null;
}
