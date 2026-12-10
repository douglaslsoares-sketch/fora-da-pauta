import Link from "next/link";
export const canalWhatsApp = "https://whatsapp.com/channel/0029VbDnV1V8aKvH9yaMRY13";
export default function AssinaturaInstitucional({origem="/"}:{origem?:string}){
 const botao="block rounded-xl px-4 py-3 text-center font-bold focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-white";
 return <section aria-label="Participe do Fora da Pauta" className="mx-auto mt-8 max-w-xl space-y-4 rounded-2xl border border-slate-600 bg-[#0C192B] p-5 text-white">
 <h2 className="text-center text-2xl font-extrabold tracking-tight">ForaDaPauta<span className="text-[#F4C64D]">.org</span></h2>
 <p>Somos um projeto de combate à desinformação, de conscientização crítica e de participação da sociedade.</p>
 <Link href="/" className={botao+" border border-slate-400"}>Conhecer o Fora da Pauta</Link>
 <Link href={"/espaco-de-escuta?origem="+encodeURIComponent(origem)} className={botao+" bg-[#F4C64D] text-[#0C192B]"}>Quero me manifestar</Link>
 <div className="space-y-3 border-t border-white/20 pt-4"><p>Receba avisos de novas publicações pelo nosso canal do WhatsApp.</p><a href={canalWhatsApp} target="_blank" rel="noopener noreferrer" className={botao+" bg-[#15803D] text-white"}>Receber avisos</a></div>
 <div className="space-y-3 border-t border-white/20 pt-4"><p>Ajude o ForaDaPauta.org a continuar gratuito e acessível a todos.</p><p>Você pode apoiar compartilhando nossa iniciativa, sem gastar nada, fazendo uma contribuição voluntária ou adquirindo nossa camiseta oficial.</p><Link href="/loja" className={botao+" bg-[#F4C64D] text-[#0C192B]"}>Quero apoiar</Link></div>
 <p className="border-t border-white/20 pt-4 text-center font-medium">Conhecer é importante.<br/>Entender é fundamental.</p>
 </section>;
}
