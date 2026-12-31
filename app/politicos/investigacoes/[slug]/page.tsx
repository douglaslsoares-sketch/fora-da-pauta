import type {Metadata} from "next";
import Link from "next/link";
import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";
import { ImagemTemaInvestigacao, RoteiroVisualInvestigacao, InfograficoDocumental } from "../RecursosVisuaisInvestigacao";
import {notFound} from "next/navigation";
import {baseInvestigacoes,casos,formatarData,formatarValor,type Caso,type Evidencia} from "@/lib/politicos/investigacoes-especiais";

export const dynamicParams=false;
type Props={params:Promise<{slug:string}>};
export function generateStaticParams(){return casos.map(c=>({slug:c.slug}));}
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {slug}=await params;const caso=casos.find(c=>c.slug===slug);
  if(!caso)return {};
  return {title:caso.titulo+" — Investigações especiais",description:caso.resumo};
}

function Referencias({caso,ids}:{caso:Caso;ids:string[]}){
  return <span className="ml-1 inline-flex flex-wrap gap-1 text-xs">
    {ids.map(id=>{const i=caso.fontes.findIndex(f=>f.id===id);
      return i<0?null:<a key={id} href={"#fonte-"+id} aria-label={"Fonte "+(i+1)+": "+caso.fontes[i].orgao} className="inline-flex min-h-6 items-center text-[#F4C64D] underline">[{i+1}]</a>;})}
  </span>;
}
function Evidencias({caso,itens}:{caso:Caso;itens:Evidencia[]}){
  return <ul className="mt-3 space-y-3 text-sm leading-relaxed text-slate-200">{itens.map((item,i)=>
    <li key={i} className="border-l border-[#526781] pl-3">{item.texto}<Referencias caso={caso} ids={item.fontes}/></li>
  )}</ul>;
}
export default async function Investigacao({params}:Props){
  const {slug}=await params;const caso=casos.find(c=>c.slug===slug);
  if(!caso)notFound();
  return <main className="bg-[#0C192B] px-5 pb-8 pt-4 text-white sm:px-8 sm:pt-7">
    <article id="texto-investigacao" data-publicacao-texto className="mx-auto max-w-2xl">
      <Link href={baseInvestigacoes} className="inline-flex min-h-11 items-center text-sm text-[#F4C64D] underline underline-offset-4">Voltar para Investigações especiais</Link>
      <p className="mt-3 text-sm font-semibold text-[#F4C64D]">{caso.local} · {caso.nivel}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{caso.titulo}</h1>
      <p className="mt-2 text-lg text-slate-200">{caso.operacao}</p>
      <div className="mt-4"><PublicacaoAudioButton rootId="texto-investigacao" titulo={caso.titulo}/></div>
      <p className="mt-3 text-sm text-slate-300">{caso.estado} em {formatarData(caso.dataOperacao)}. Ficha revisada em {formatarData(caso.revisao)}.</p>
      <p className="mt-4 leading-relaxed text-slate-100">{caso.resumo}</p>
      <ImagemTemaInvestigacao slug={caso.slug}/>
      <p className="mt-3 text-sm leading-relaxed text-slate-300">{caso.impacto}</p>
      <section className="mt-6 rounded-xl border border-[#344760] bg-[#14253A] p-4" aria-labelledby="valores">
        <h2 id="valores" className="text-lg font-bold">Valores divulgados</h2>
        {caso.valores.length?<dl className="mt-3 divide-y divide-[#344760]">
          {caso.valores.map(v=><div key={v.tipo} className="py-3 first:pt-0 last:pb-0">
            <dt className="text-sm text-slate-200">{v.tipo}</dt>
            <dd className="mt-1 text-2xl font-bold text-[#F4C64D] break-words">{formatarValor(v.valor)}</dd>
            <dd className="mt-1 text-sm leading-relaxed text-slate-300">{v.qualificacao}<Referencias caso={caso} ids={v.fontes}/></dd>
          </div>)}
        </dl>:<p className="mt-2 text-sm text-slate-300">Montante não identificado nas fontes consultadas.</p>}
        <p className="mt-4 border-t border-[#344760] pt-3 text-sm font-medium text-slate-200">Valor efetivamente recuperado: não confirmado nas fontes examinadas.</p>
      </section>
      <InfograficoDocumental caso={caso}/>
      <section className="mt-6">
        <h2 className="text-xl font-bold">De onde veio o dinheiro?</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">{caso.origem.texto}<Referencias caso={caso} ids={caso.origem.fontes}/></p>
        <RoteiroVisualInvestigacao caso={caso}/>
      </section>
      <section className="mt-6 border-t border-[#344760] pt-5">
        <h2 className="text-xl font-bold">O que está documentado</h2>
        <Evidencias caso={caso} itens={caso.fatos}/>
      </section>
      <section className="mt-6">
        <h2 className="text-xl font-bold">O que as autoridades apuram</h2>
        <Evidencias caso={caso} itens={caso.suspeitas}/>
        <p className="mt-3 text-sm text-slate-300">Suspeitas, medidas cautelares e registros de auditoria não equivalem à condenação. Esta ficha não atribui culpa individual.</p>
      </section>
      {caso.trilha.length>0&&<details data-leitura-expandir className="mt-6 rounded-xl border border-[#344760] p-4">
        <summary className="cursor-pointer font-semibold text-[#F4C64D]">{caso.slug==="santa-casa-londrina"?"Outros repasses à entidade — trilha independente":"Documentos complementares e rastreamento"}</summary>
        <Evidencias caso={caso} itens={caso.trilha}/>
      </details>}
      {caso.slug==="santa-casa-londrina"&&<Link href="/politicos/dinheiro-publico/saude/prestadores" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Consultar repasses aos prestadores de Londrina (trilha independente)</Link>}
      {caso.slug==="santa-casa-londrina"&&<Link href="/politicos/dinheiro-publico/saude/contratos/prestacao-de-contas" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Prestação de contas: conciliação de 2025 e 2026</Link>}
      {caso.slug==="santa-casa-londrina"&&<Link href="/politicos/dinheiro-publico/saude/contratos/prestacao-de-contas#texto-evidencias-assistenciais" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Resultados assistenciais e pagamentos</Link>}
      {caso.slug==="santa-casa-londrina"&&<Link href="/politicos/dinheiro-publico/saude/contratos" className="block min-h-11 py-2 text-sm font-semibold text-[#F4C64D] underline underline-offset-4">Consultar contratos e pagamentos de 2025 (trilha contábil independente)</Link>}
      <section className="mt-6 border-t border-[#344760] pt-5">
        <h2 className="text-xl font-bold">O que falta esclarecer</h2>
        <ul className="mt-3 list-disc space-y-3 pl-5 text-sm leading-relaxed text-slate-200">{caso.apurar.map(q=><li key={q}>{q}</li>)}</ul>
      </section>
      <section className="mt-6 border-t border-[#344760] pt-5" aria-labelledby="fontes">
        <h2 id="fontes" className="text-xl font-bold">Documentos e fontes</h2>
        <ol className="mt-3 space-y-3 text-sm">{caso.fontes.map((f,i)=><li id={"fonte-"+f.id} key={f.id} className="scroll-mt-12 break-words">
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-[#F4C64D] underline underline-offset-4">[{i+1}] {f.orgao}</a>
          <p className="text-xs text-slate-300">{f.tipo==="documento consultado"?"Consultado em":"Data da fonte"} {formatarData(f.data)}</p>
        </li>)}</ol>
        <p className="mt-4 text-sm text-slate-300">As fichas são atualizadas a partir de fontes verificáveis. Ausência de informação não comprova irregularidade. A situação exibida se refere à última informação documentada nesta ficha.</p>
      </section>
      <Link href={baseInvestigacoes} className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline">Ver todos os casos</Link>
      <p className="mt-4 text-sm text-slate-300">Conhecer é importante. Entender é fundamental. Agir é necessário.</p>
    </article>
  </main>;
}

