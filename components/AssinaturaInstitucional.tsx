import Link from "next/link";
export const canalWhatsApp = "https://whatsapp.com/channel/0029VbDnV1V8aKvH9yaMRY13";
export default function AssinaturaInstitucional({origem="/"}:{origem?:string}){
 const botao="block rounded-xl px-4 py-3 text-center font-bold focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-white";
 return <section aria-label="Participe do Fora da Pauta" className="mx-auto mt-8 max-w-xl space-y-4 rounded-2xl border border-slate-600 bg-[#0C192B] p-5 text-white">
 <h2 className="text-center text-2xl font-extrabold tracking-tight">ForaDaPauta<span className="text-[#F4C64D]">.org</span></h2>
 <p>Somos um projeto de combate à desinformação, de conscientização crítica e de participação da sociedade.</p>
 <Link href="/por-que-estamos-aqui" className={botao+" border border-slate-400"}>Conhecer o Fora da Pauta</Link>
 <Link href={"/espaco-de-escuta?origem="+encodeURIComponent(origem)} className={botao+" bg-[#F4C64D] text-[#0C192B]"}>Espaço de fala — diga o que você pensa</Link>
 <div className="space-y-3 border-t border-white/20 pt-4"><h3 className="text-lg font-bold">Não perca nossas publicações</h3><p>Nem sempre as redes sociais mostram tudo o que você escolheu acompanhar. Siga nosso canal oficial no WhatsApp para receber avisos de novas publicações.</p><a href={canalWhatsApp} target="_blank" rel="noopener noreferrer" className={botao+" bg-[#15803D] text-white"}>Entrar no canal do WhatsApp</a><div className="flex items-start gap-3"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mt-1 h-6 w-6 shrink-0 text-[#F4C64D]"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4M3 4 1 7m20-3 2 3"/></svg><p className="text-sm"><strong>Ative o sino de notificações.</strong> Assim, você poderá receber nossos avisos sem depender das recomendações das outras redes sociais.</p></div></div>
 <Link href="/loja" className={botao+" border border-slate-400"}>Quero apoiar</Link>
 <p className="border-t border-white/20 pt-4 text-center font-medium">Conhecer é importante.<br/>Entender é fundamental.</p>
 </section>;
}
