import type {TextoContraponto} from "@/lib/contrapontoPublicacao";
function nomeFonte(s:string){try{const u=new URL(s);const h=u.hostname.replace(/^www\./,"");if(h==="gov.br"&&u.pathname.includes("agricultura-pecuaria"))return "Plano Clima — Agricultura e Pecuária";if(h==="gov.br"&&u.pathname.includes("seguranca-alimentar"))return "Plano Clima — Segurança Alimentar e Nutricional";if(h.endsWith(".camara.leg.br"))return "Câmara dos Deputados — Pronunciamento parlamentar";const nomes:Record<string,string>={"metropoles.com":"Metrópoles","reuters.com":"Reuters","aosfatos.org":"Aos Fatos","agencialupa.org":"Agência Lupa","lupa.uol.com.br":"Agência Lupa"};return nomes[h]||h;}catch{return s;}}
export default function ContrapontoTexto({p,audio}:{p:TextoContraponto;audio?:string}){
 const fontes=p.fontes.split("\n").map(s=>s.trim()).filter(Boolean);
 return <article className="mx-auto max-w-xl overflow-hidden rounded-2xl bg-[#0C192B] p-6 text-white">
 <header className="border-b border-white/20 pb-5 text-center"><p className="text-5xl font-extrabold tracking-tight">Mentira<span className="text-[#EF4444]">!</span></p><p className="mt-1 text-sm">Aqui a mentira não se cria.</p></header>
 <h1 className="mt-6 text-2xl font-bold leading-tight">{p.titulo}</h1>
 {audio&&<div className="mt-5"><p className="text-sm font-semibold text-[#F4C64D]">Ouvir publicação</p><audio controls preload="none" src={audio} className="mt-2 w-full"/><p className="mt-1 text-xs text-white/65">Narração sintetizada por IA.</p></div>}
 {p.principal?.trim()?<div className="mt-5 space-y-4 text-lg leading-relaxed">{p.principal.split(/\n\s*\n/).filter(Boolean).map((s,i)=><p key={i} className={"whitespace-pre-wrap"+(i===0?" font-semibold":"")}>{s}</p>)}</div>:<p className="mt-5 rounded-lg border border-white/20 p-4 text-sm">Texto principal ainda não redigido.</p>}
 <div className="mt-7 space-y-3">
 <details className="group"><summary className="flex cursor-pointer list-none items-center justify-between rounded-xl bg-[#F4C64D] p-4 font-bold text-[#0C192B] [&::-webkit-details-marker]:hidden">Como surgiu a mentira?<span aria-hidden="true" className="group-open:rotate-180">⌄</span></summary><div className="px-1 py-4 whitespace-pre-wrap leading-relaxed">{p.declaracao||"Origem ainda em pesquisa."}</div></details>
 <details className="group"><summary className="flex cursor-pointer list-none items-center justify-between rounded-xl bg-[#F4C64D] p-4 font-bold text-[#0C192B] [&::-webkit-details-marker]:hidden">O que é fato?<span aria-hidden="true" className="group-open:rotate-180">⌄</span></summary><div className="px-1 py-4"><p className="whitespace-pre-wrap leading-relaxed">{p.documento||"Fundamentação ainda em pesquisa."}</p></div></details>
 </div>
 {fontes.length>0&&<section className="mt-5 border-t border-white/20 pt-4"><h2 className="font-semibold">Fontes e referências</h2>{fontes.map((s,i)=><p key={i} className="mt-2 break-words text-sm">{/^https?:\/\/\S+$/.test(s)?<a href={s} target="_blank" rel="noopener noreferrer" className="text-[#F4C64D] underline">{nomeFonte(s)} <span aria-hidden="true">↗</span></a>:s}</p>)}</section>}
 <footer className="mt-7 border-t border-white/20 pt-5 text-center text-xl font-bold">ForaDaPauta<span className="text-[#F4C64D]">.org</span></footer>
 </article>;
}
