import Image from "next/image";
import type { Caso } from "@/lib/politicos/investigacoes-especiais";
import { formatarValor } from "@/lib/politicos/investigacoes-especiais";
import dados from "@/data/politicos/visuais-investigacoes.json";

type Tema = "saude" | "educacao" | "obras" | "gestao" | "agua" | "farmacia" | "iluminacao" | "social";
type Visual = { tema: Tema; origem: string; conferir: string; resultado: string; fontes: string[] };
const visuais = dados as Record<string, Visual>;
const temas: Record<Tema, string> = {
  saude: "Corredor hospitalar genérico e equipamentos de saúde.",
  educacao: "Sala de aula genérica, com carteiras e materiais escolares.",
  obras: "Via pública genérica e equipamento de obras.",
  gestao: "Documentos e calculadora em uma mesa de gestão pública.",
  agua: "Garrafa e garrafão de água mineral, sem marca.",
  farmacia: "Medicamentos sem marca em balcão genérico de farmácia.",
  iluminacao: "Postes de iluminação pública em uma rua genérica.",
  social: "Centro comunitário genérico, com cadeiras organizadas para atividades coletivas.",
};

export function ImagemTemaInvestigacao({ slug, miniatura = false }: { slug: string; miniatura?: boolean }) {
  const visual = visuais[slug];
  if (!visual) return null;
  const alt = temas[visual.tema];
  return <figure data-editorial-ignore className={miniatura ? "shrink-0 w-28 sm:w-36" : "mt-5"}>
    <Image src={"/imagens/investigacoes/" + visual.tema + ".webp"}
      alt={miniatura ? "" : "Ilustração temática: " + alt}
      width={768} height={512} unoptimized loading="lazy"
      className="block h-auto w-full rounded-lg border border-[#344760] bg-[#14253A]" />
    <figcaption className={miniatura ? "mt-1 text-[10px] leading-tight text-slate-400" : "mt-2 text-xs leading-relaxed text-slate-300"}>
      {miniatura ? "Ilustração por IA" : "Ilustração temática gerada por IA · Fora da Pauta. Não retrata o local, a instituição ou um acontecimento investigado."}
    </figcaption>
  </figure>;
}

function FonteVisual({ caso, ids }: { caso: Caso; ids: string[] }) {
  const fontes = ids.map(id => ({ id, index: caso.fontes.findIndex(f => f.id === id) })).filter(f => f.index >= 0);
  return <span className="mt-3 block text-xs leading-relaxed text-slate-300">Fontes: {fontes.map(({id,index},i) =>
    <span key={id}>{i>0 ? " · " : ""}<a href={"#fonte-" + id} className="font-medium text-[#F4C64D] underline underline-offset-2">{caso.fontes[index].orgao}</a></span>
  )}</span>;
}

function Etapa({ titulo, texto, confirmacao }: { titulo: string; texto: string; confirmacao: boolean }) {
  return <div className={"min-w-0 rounded-lg border p-3 " + (confirmacao ? "border-[#526781] bg-[#20364B]" : "border-dashed border-[#788395] bg-[#14253A]")}>
    <div className="text-xs font-semibold text-[#F4C64D]">{titulo}</div>
    <p className="mt-1 break-words text-sm leading-snug text-white">{texto}</p>
  </div>;
}
export function RoteiroVisualInvestigacao({ caso }: { caso: Caso }) {
  const visual = visuais[caso.slug];
  if (!visual) return null;
  return <figure data-editorial-ignore className="mt-5 rounded-xl border border-[#344760] bg-[#172B40] p-4">
    <figcaption className="text-base font-bold text-white">O caminho a verificar</figcaption>
    <div className="mt-3 grid items-stretch gap-2 sm:grid-cols-3">
      <Etapa titulo="Origem descrita nas fontes" texto={visual.origem} confirmacao />
      <Etapa titulo="Documentos a conferir" texto={visual.conferir} confirmacao={false} />
      <Etapa titulo="Resultado a comprovar" texto={visual.resultado} confirmacao={false} />
    </div>
    <p className="mt-2 text-xs leading-relaxed text-slate-300">O roteiro orienta a fiscalização. Não comprova que todo o fluxo ocorreu.</p>
    <FonteVisual caso={caso} ids={visual.fontes} />
  </figure>;
}

function GraficoBarras({ titulo, itens, nota, caso, fontes }: {
  titulo: string; itens: {rotulo:string;valor:number;detalhe?:string}[]; nota: string; caso:Caso; fontes:string[];
}) {
  const max = Math.max(...itens.map(x => x.valor));
  return <figure data-editorial-ignore className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4">
    <figcaption className="font-bold text-white">{titulo}</figcaption>
    <ul className="mt-4 space-y-4">
      {itens.map(item=><li key={item.rotulo}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm"><span>{item.rotulo}</span><strong className="tabular-nums text-[#F4C64D]">{formatarValor(item.valor)}</strong></div>
        {item.detalhe && <p className="mt-0.5 text-xs text-slate-300">{item.detalhe}</p>}
        <div aria-hidden="true" className="mt-2 h-3 w-full overflow-hidden rounded bg-[#344760]"><div className="h-full rounded bg-[#F4C64D]" style={{width: (100 * item.valor / max) + "%"}} /></div>
      </li>)}
    </ul>
    <p className="mt-4 text-xs leading-relaxed text-slate-300">{nota}</p>
    <FonteVisual caso={caso} ids={fontes}/>
  </figure>;
}

export function InfograficoDocumental({ caso }: { caso: Caso }) {
  if (caso.slug === "santa-casa-londrina") return <figure data-editorial-ignore className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4">
    <figcaption className="font-bold">Duas trilhas financeiras, sem vínculo demonstrado</figcaption>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <div className="rounded-lg border border-[#526781] p-3">
        <p className="text-xs font-semibold text-[#F4C64D]">Crédito examinado na Hemostasia</p>
        <p className="mt-2 text-xl font-bold">{formatarValor(caso.valores[0].valor)} <span className="text-xs font-normal text-slate-300">(mais de)</span></p>
        <p className="mt-2 text-xs leading-relaxed text-slate-200">Patamar divulgado pelo MPF. Crédito de 2025 ligado à equiparação SUS/TUNEP; valor integral ainda não identificado.</p>
      </div>
      <div className="rounded-lg border border-[#526781] p-3">
        <p className="text-xs font-semibold text-[#F4C64D]">Reforço do contrato municipal</p>
        <p className="mt-2 text-xl font-bold">R$ 15,6 milhões</p>
        <p className="mt-2 text-xs leading-relaxed text-slate-200">Dez/2023 a nov/2024. R$ 1,3 milhão por mês, previsto na Portaria 2.810/2023.</p>
      </div>
    </div>
    <p className="mt-3 text-sm font-semibold text-slate-200">Não somar. O vínculo entre os fluxos, os pagamentos e a destinação final ainda precisa ser demonstrado.</p>
    <FonteVisual caso={caso} ids={["mpf","cgu","pml-aditivo-1","pml-aditivo-5"]}/>
  </figure>;
  if (caso.slug === "agua-mineral-manacapuru") return <GraficoBarras caso={caso} titulo="Composição do valor originalmente contratado" itens={[
    {rotulo:"Copos de 200 ml",valor:45390,detalhe:"26.700 × R$ 1,70"},
    {rotulo:"Garrafas de 350 ml",valor:80100,detalhe:"26.700 × R$ 3,00"},
    {rotulo:"Garrafas de 500 ml",valor:106800,detalhe:"26.700 × R$ 4,00"},
    {rotulo:"Garrafões de 20 litros",valor:433845,detalhe:"28.923 × R$ 15,00"},
  ]} nota="Total previsto: R$ 666.135,00. Quantidades e preços do extrato de adesão de abril de 2026. Não comprova pagamento nem entrega; o distrato foi publicado em setembro." fontes={["diario-adesao","diario-contrato","diario-distrato"]}/>;
  if (caso.slug === "parceria-saude-sao-jose-do-campestre") return <GraficoBarras caso={caso} titulo="Repasses em dois anos, segundo o MPRN" itens={[
    {rotulo:"2022",valor:caso.valores[0].valor},
    {rotulo:"2025",valor:caso.valores[1].valor},
  ]} nota="Anos selecionados pelo comunicado, não uma série anual completa. O valor de 2025 também é o valor da causa; os repasses não equivalem a prejuízo comprovado." fontes={["mprn"]}/>;
  if (caso.slug === "pavimentacao-praia-norte") return <figure data-editorial-ignore className="mt-5 rounded-xl border border-[#344760] bg-[#14253A] p-4">
    <figcaption className="font-bold">Composição prevista do contrato 53/2022</figcaption>
    <p className="mt-2 text-xl font-bold text-[#F4C64D]">{formatarValor(1925217.14)}</p>
    <div aria-hidden="true" className="mt-3 flex h-4 overflow-hidden rounded bg-[#344760]"><div className="bg-[#F4C64D]" style={{width:(1912356/1925217.14*100)+"%"}}/><div className="bg-[#7DB3D4]" style={{width:(12861.14/1925217.14*100)+"%"}}/></div>
    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
      <div><dt><span aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#F4C64D]"/>Repasse federal previsto</dt><dd className="mt-1 font-semibold">{formatarValor(1912356)}</dd></div>
      <div><dt><span aria-hidden="true" className="mr-1 inline-block h-3 w-3 rounded-sm bg-[#7DB3D4]"/>Contrapartida municipal</dt><dd className="mt-1 font-semibold">{formatarValor(12861.14)}</dd></div>
    </dl>
    <p className="mt-3 text-xs leading-relaxed text-slate-300">Fonte: reprodução do DOU de 03/06/2022; original e pagamentos ainda não conferidos. Não equivale à quantia sob apuração na ação.</p>
    <FonteVisual caso={caso} ids={["dou-53","mpf"]}/>
  </figure>;
  return null;
}
