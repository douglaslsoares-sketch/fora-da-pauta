import Image from "next/image";

const imagens={
  "variedade-proteinas":{alt:"Mesa de uma propriedade rural com feijão, cogumelos, ovos, peixe e um pequeno frasco com grilos.",legenda:"Exemplos de diferentes fontes de proteína mencionadas na discussão sobre o Plano Clima. Não representa uma refeição obrigatória."},
  "mercado-financeiro":{alt:"Ambiente genérico de operações financeiras, com documentos, moedas e um gráfico abstrato.",legenda:"Representação conceitual dos agentes e instituições do mercado financeiro. O gráfico na imagem não contém dados reais."},
  "meios-informacao":{alt:"Televisão, rádio, microfone e celular ilustram diferentes meios de comunicação.",legenda:"Diferentes meios pelos quais a informação pode chegar à população."},
  "recursos-saude":{alt:"Instalação hospitalar genérica e materiais de saúde ao lado de documentos administrativos.",legenda:"Os repasses financiam ações e serviços de saúde; a aplicação final precisa ser documentada. Não retrata um hospital real."}
} as const;
export type TemaEditorial=keyof typeof imagens;
export const idPlanoClima="fea7551d-2014-4b7f-91ac-79a2cb5f6b9d";
export function temaContraponto(id:string,titulo:string):TemaEditorial|null{
 return id===idPlanoClima&&titulo.trim()==="O governo quer trocar carne por insetos?"?"variedade-proteinas":null;
}
export function IlustracaoEditorial({tema,miniatura=false}:{tema:TemaEditorial;miniatura?:boolean}){
 const img=imagens[tema];
 return <figure data-editorial-ignore className={miniatura?"shrink-0 w-28 sm:w-36":"my-5"}>
   <Image src={"/imagens/publicacoes/"+tema+".webp"} alt={miniatura?"":"Ilustração temática: "+img.alt} width={768} height={512} loading="lazy" unoptimized className="h-auto w-full rounded-xl border border-[#344760]"/>
   <figcaption className={miniatura?"mt-1 text-[10px] text-slate-300":"mt-2 text-xs leading-relaxed text-slate-300"}>{miniatura?"Ilustração por IA":img.legenda+" Ilustração temática gerada por IA · Fora da Pauta."}</figcaption>
 </figure>;
}
export function IlustracaoContraponto({id,titulo,miniatura=false}:{id:string;titulo:string;miniatura?:boolean}){
 const tema=temaContraponto(id,titulo);
 return tema?<IlustracaoEditorial tema={tema} miniatura={miniatura}/>:null;
}
