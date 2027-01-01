import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {PaginaPoliticos} from "@/components/PaginaPoliticos";
import {CandidatePhoto} from "@/components/CandidatePhoto";
import fotosMunicipais from "@/data/politicos/fotos-municipais.json";
import {PublicacaoAudioButton} from "@/components/PublicacaoAudio";
import {municipios,buscarMunicipal,cargos,dataMunicipal,situacaoMunicipal} from "@/lib/politicos/municipais";
export const dynamicParams=false;
type Props={params:Promise<{id:string}>};
const numero=(v:number)=>v.toLocaleString("pt-BR");
const linkClass="inline-flex min-h-11 items-center text-sm font-semibold text-[#F4C64D] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#F4C64D]";
export function generateStaticParams(){return municipios.flatMap(c=>c.pessoas.map(p=>({id:p.id})));}
export async function generateMetadata({params}:Props):Promise<Metadata>{const {id}=await params;const r=buscarMunicipal(id);return r?{title:r.pessoa.nome+" — Políticos municipais",description:"Ficha pública com identificação, situação do mandato e registros documentados."}:{};}
export default async function FichaMunicipal({params}:Props){
  const {id}=await params;
  const r=buscarMunicipal(id);if(!r)notFound();
  const {municipio:c,pessoa:p}=r;const a=p.atividade;
  const foto=(fotosMunicipais as Record<string,{fonte:string;credito:string}>)[p.id];
  return <PaginaPoliticos titulo={p.nome} voltarHref="/politicos/municipais">
    <article id="texto-ficha-municipal" data-publicacao-texto>
      <div className="flex items-start gap-4">
        <div className="shrink-0">
          <CandidatePhoto id={p.id} name={p.nome} variant="profile"/>
          {foto&&<a href={foto.fonte} target="_blank" rel="noopener noreferrer" className="mt-1 block max-w-[126px] text-[11px] leading-snug text-slate-300 underline underline-offset-2">Foto: {foto.credito}</a>}
        </div>
        <div className="min-w-0 pt-1">
          <p className="text-[#F4C64D] font-semibold">{cargos[p.cargo]} · {c.nome} ({c.uf}){p.partidoAtual?" · "+p.partidoAtual:""}</p>
          {p.nomeCompleto&&<p className="mt-2 break-words text-slate-200">{p.nomeCompleto}</p>}
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">{situacaoMunicipal(p)} Posse inicial em {dataMunicipal(p.posseInicial)}. O recorte não confirma exercício depois da data de referência nem continuidade durante todo o mandato.</p>
      <div className="mt-4"><PublicacaoAudioButton rootId="texto-ficha-municipal" titulo={p.nome+" — ficha municipal"} rotulo="Ouvir ficha municipal"/></div>
      {p.partidoEleicao&&<dl className="mt-5 grid gap-3 rounded-xl border border-[#344760] bg-[#14253A] p-4 sm:grid-cols-2">
        <div><dt className="text-xs text-slate-300">Legenda na diplomação de 2024</dt><dd className="mt-1 font-semibold">{p.partidoEleicao}</dd></div>
        <div><dt className="text-xs text-slate-300">Legenda no portal em {dataMunicipal(p.referenciaSituacao)}</dt><dd className="mt-1 font-semibold">{p.partidoAtual??"Não verificada"}</dd></div>
      </dl>}
      <a className={linkClass+" mt-3"} href={p.perfilOficial} target="_blank" rel="noopener noreferrer">Perfil oficial</a>
      {a?<section className="mt-6 border-t border-[#344760] pt-4">
        <h2 className="text-xl font-bold">Atuação legislativa em {a.ano}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">Contagens exibidas pela Câmara na ficha com o ano de {a.ano} selecionado, consultada em {dataMunicipal(a.consultadoEm)}. Não equivalem a leis aprovadas, entregas, qualidade da atuação ou participação em todas as sessões. Uma proposta pode ter vários autores.</p>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {a.indicadores.slice(0,4).map(i=><div key={i.id} className="min-w-0 rounded-xl border border-[#344760] bg-[#14253A] p-3">
            <dt className="text-sm text-slate-200 break-words">{i.rotulo}</dt>
            <dd data-indicador={i.id} className="mt-1 text-2xl font-bold text-[#F4C64D] tabular-nums">{i.quantidade===null?"Não exibido":numero(i.quantidade)}</dd>
            {i.url&&<dd><a href={i.url} target="_blank" rel="noopener noreferrer" aria-label={"Consultar "+i.rotulo+" na Câmara"} className={linkClass}>Consultar registros</a></dd>}
          </div>)}
        </dl>
        {a.indicadores.length>4&&<details data-leitura-expandir className="mt-4 rounded-xl border border-[#344760] p-4">
          <summary className="cursor-pointer font-semibold text-[#F4C64D]">Outras proposições registradas</summary>
          <dl className="mt-2 divide-y divide-[#344760]">{a.indicadores.slice(4).map(i=><div key={i.id} className="py-2"><dt className="text-sm">{i.rotulo}</dt><dd className="font-semibold text-[#F4C64D]">{i.quantidade===null?"Não exibido":numero(i.quantidade)}</dd>{i.url&&<dd><a href={i.url} target="_blank" rel="noopener noreferrer" className={linkClass}>Consultar registros</a></dd>}</div>)}</dl>
        </details>}
        <p className="mt-4 text-xs text-slate-300">“Não exibido” indica que a categoria não apareceu na ficha consultada, não um zero confirmado. Emendas aqui são proposições legislativas, não pagamentos de emendas parlamentares impositivas.</p>
        <a className={linkClass} href={a.fonte} target="_blank" rel="noopener noreferrer">Fonte oficial das contagens de {a.ano}</a>
        <h3 className="mt-4 text-lg font-semibold">Votos, presenças e relatorias</h3>
        <p className="mt-2 text-sm text-slate-300">A Câmara disponibiliza os relatórios originais vinculados abaixo. Os votos e as presenças ainda não foram extraídos nem contabilizados pelo Políticos.</p>
        <ul className="mt-2 divide-y divide-[#344760]">{a.documentos.map(f=><li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className={linkClass}>{f.rotulo} de {a.ano}</a></li>)}</ul>
      </section>:<section className="mt-5 border-t border-[#344760] pt-4">
        <h2 className="text-xl font-semibold">Atuação no Executivo</h2>
        <p className="mt-2 text-sm text-slate-300">Atos, contratos, despesas, entregas e resultados são fontes próprias do Executivo. Não há painel individual consolidado neste recorte municipal. Acompanhe o rastreamento do dinheiro público e os documentos da Prefeitura.</p>
      </section>}
      <section className="mt-6 border-t border-[#344760] pt-4">
        <h2 className="text-lg font-bold">Documentos da identificação e do mandato</h2>
        <ul className="mt-1 divide-y divide-[#344760]">{p.fontes.map(id=>c.fontes[id]).map(f=><li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className={linkClass}>{f.titulo}</a></li>)}</ul>
      </section>
    </article>
    <p className="mt-5"><Link href={`/politicos?perfil=${encodeURIComponent(p.id)}`} className={linkClass}>Conhecer, seguir ou cobrar este representante</Link></p>
    <nav aria-label="Fiscalização" className="mt-6 divide-y divide-[#344760] border-y border-[#344760]">
      {a&&<Link href="/politicos/municipais/despesas" className="block min-h-11 py-3 text-[#F4C64D] underline">Despesas e transparência da Câmara</Link>}
      <Link href="/politicos/dinheiro-publico" className="block min-h-11 py-3 text-[#F4C64D] underline">Rastrear dinheiro público em Londrina</Link>
    </nav>
  </PaginaPoliticos>;
}
