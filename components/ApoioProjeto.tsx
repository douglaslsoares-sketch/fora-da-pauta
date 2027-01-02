import Link from "next/link";

export default function ApoioProjeto({voltar}:{voltar:string}){
 return <main className="mx-auto max-w-xl px-5 pt-5 pb-8 text-white">
    <header className="relative flex items-center justify-center pb-5">
      <Link href={voltar} aria-label="Voltar" className="absolute left-0 top-0 inline-flex min-h-11 min-w-11 items-center text-2xl">←</Link>
      <div className="flex flex-col items-center gap-2">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#F4C64D" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path strokeLinecap="round" d="M19.5 12.57 12 20l-7.5-7.43C-3 5.3 7.8-1.8 12 5.8c4.2-7.6 15-0.5 7.5 6.77Z"/><path strokeLinecap="round" d="m12 5.8-4.1 4.1a1.8 1.8 0 0 0 2.55 2.55l2.2-2.2 5.3 5.3M7 15l2-2m1 4 2-2m1 4 2-2"/></svg>
        <h1 className="pl-9 pr-9 text-center text-3xl font-bold tracking-tight">Ajude a sustentar uma mídia independente</h1>
      </div>
    </header>
    <section className="mx-auto max-w-md space-y-4 border-t border-slate-600 pt-5 text-center text-base leading-relaxed">
      <p className="text-lg font-bold text-[#F4C64D]">Financiado pela sociedade. A serviço da sociedade.</p>
      <p className="text-slate-200">O Fora da Pauta precisa de pessoas que queiram contribuir, livre e espontaneamente, para manter uma mídia independente e gratuita.</p>
      <p className="text-slate-200">A contribuição não é uma compra nem uma assinatura. Nossas publicações são abertas a todos, e quem contribui não recebe privilégios editoriais.</p>
      <p className="font-semibold text-white">A contribuição deve ser anônima. Não queremos saber quem contribuiu ou deixou de contribuir.</p>
      <div className="space-y-3 rounded-xl border border-slate-600 p-4">
        <h2 className="text-xl font-bold">Faça uma contribuição voluntária</h2>
        <p className="text-slate-200">Contribua para custear a manutenção do projeto. Nossa campanha tem como meta arrecadar R$ 6.000,00.</p>
        <p className="text-sm text-slate-300">Não solicitamos identificação para contribuir em nosso site. O Vakinha é uma plataforma externa que pode identificar o doador e disponibilizar informações ao responsável pela arrecadação. Por isso, neste meio, ainda não podemos garantir o anonimato integral.</p>
        <a href="https://vakinha.com.br/vaquinha/ajude-a-manter-o-foradapauta-org-gratuito-e-independente" target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-[#F4C64D] px-5 py-4 font-bold text-[#0C192B]">Contribuir pelo Vakinha</a>
        <Link href="/prestacao-de-contas" className="block rounded-xl border border-slate-400 p-4 font-semibold">Prestação de contas das doações</Link>
        <p className="text-sm text-slate-300">A contribuição é voluntária. A arrecadação e os gastos com recursos doados são conferidos no demonstrativo.</p>
      </div>
      <Link href="/demais-conteudos#quem-sustenta-a-midia-titulo" className="block py-3 font-semibold text-[#F4C64D] underline underline-offset-4">Quem sustenta a mídia?</Link>
      <Link href={voltar} className="inline-flex min-h-12 items-center font-semibold text-[#F4C64D]">← Voltar</Link>
    </section>
 </main>;
}
