import {escalaBarras,type ValorVisual} from "@/lib/visualizacao/escalas";

export type LinhaVisual={id:string;rotulo:string;valor:ValorVisual;detalhe?:string;ausencia?:string};
type Props={titulo:string;linhas:LinhaVisual[];unidade?:"reais"|"percentual";nota?:string};
export function GraficoValores({titulo,linhas,unidade="reais",nota}:Props){
  const escala=escalaBarras([...linhas.map(l=>l.valor),...(unidade==="percentual"?[100]:[])]);
  const formatar=(v:number)=>unidade==="percentual"?v.toLocaleString("pt-BR",{maximumFractionDigits:2})+"%":(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  return <figure className="mt-4 rounded-xl border border-[#344760] bg-[#0C192B] p-3 sm:p-4">
    <figcaption><h3 className="text-base font-semibold">{titulo}</h3></figcaption>
    <dl className="mt-3 space-y-4">
      {linhas.map(l=>{
        const barra=escala.barra(l.valor);
        return <div key={l.id} className="min-w-0">
          <dt className="text-sm font-medium leading-snug break-words">{l.rotulo}{l.detalhe&&<span className="mt-0.5 block text-xs font-normal text-slate-300">{l.detalhe}</span>}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums break-words">{barra&&l.valor!==null?formatar(l.valor):l.ausencia??"Não informado"}
            {barra&&<div aria-hidden="true" className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#344760]">
              {escala.zero>0&&<span className="absolute inset-y-0 z-10 w-px bg-white/70" style={{left:escala.zero+"%"}}/>}
              <span className={"absolute inset-y-0 rounded-full "+(l.valor!==null&&l.valor<0?"bg-sky-300":"bg-[#F4C64D]")} style={{left:barra.left+"%",width:barra.width+"%"}}/>
            </div>}
          </dd>
        </div>;
      })}
    </dl>
    {escala.zero>0&&<p className="mt-3 text-xs text-slate-300">Valores negativos à esquerda do zero; positivos à direita.</p>}
    {nota&&<p className="mt-3 text-xs leading-relaxed text-slate-300">{nota}</p>}
  </figure>;
}
