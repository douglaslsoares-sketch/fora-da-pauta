import Link from "next/link";
import { CabecalhoInterno } from "@/components/CabecalhoInterno";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import type { Metadata } from "next";
import { RecadoPoliticoRascunho } from "@/components/RecadoPoliticoRascunho";
import { fontesOficiaisVerificadas } from "@/data/eleicoes/fontes-oficiais-verificadas";
import { candidaturas } from "@/data/eleicoes/candidaturas";
import { situacaoRecadoPolitico } from "@/lib/eleicoes/situacao-recado";
import { buscarMunicipal, cargos, situacaoMunicipal } from "@/lib/politicos/municipais";
export const metadata: Metadata = { title: "Recado para político | Fora da Pauta" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const municipal = buscarMunicipal(id);
  if (municipal) {
    const {municipio:m,pessoa:p}=municipal;
    return <main className="min-h-screen bg-[#141c2b] px-5 pb-24 pt-4 text-white"><section className="mx-auto max-w-xl">
      <CabecalhoInterno titulo="Mandar um recado" />
      <div className="mx-auto mt-4 flex max-w-md items-center gap-4 rounded-xl border border-[#344760] bg-[#24334b] p-4">
        <CandidatePhoto id={p.id} name={p.nome}/><div className="min-w-0"><p className="text-lg font-bold">{p.nome}</p><p className="mt-1 text-sm text-slate-300">{cargos[p.cargo]} · {m.nome} ({m.uf})</p><p className="mt-1 text-sm text-slate-300">{situacaoMunicipal(p)}</p></div>
      </div>
      <aside className="mx-auto mt-4 max-w-md rounded-xl border border-[#344760] bg-[#24334b] p-4">
        <h2 className="font-bold text-[#f4c542]">Consulta a canais oficiais</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-200">O envio direto pelo Fora da Pauta está indisponível. Consulte o perfil oficial do representante e confirme os contatos e o mandato antes de enviar. Nenhuma mensagem será enviada pelo site.</p>
        <a className="mt-3 block min-h-11 font-semibold underline" href={p.perfilOficial} target="_blank" rel="noopener noreferrer">Consultar perfil oficial de {p.nome}</a>
        <a className="mt-2 block min-h-11 font-semibold underline" href={p.cargo==="vereador"?m.fontes.camaraAtual.url:m.fontes.gabinete.url} target="_blank" rel="noopener noreferrer">Consultar {p.cargo==="vereador"?"Câmara Municipal":"gabinete da Prefeitura"}</a>
      </aside>
      <RecadoPoliticoRascunho />
      <div className="mt-6 text-center"><Link href={`/politicos?perfil=${encodeURIComponent(p.id)}`} className="inline-flex min-h-12 items-center rounded-lg bg-red-600 px-8 py-3 font-bold">Fechar</Link></div>
    </section></main>;
  }
  const pessoa = candidaturas.find(p => p.id === id);
  const situacao = pessoa ? situacaoRecadoPolitico(pessoa) : null;
  const fonteVerificada = pessoa ? fontesOficiaisVerificadas(pessoa) : undefined;
  // Links institucionais: não são contatos pessoais validados.
  const canalInstitucional = fonteVerificada ? { href: fonteVerificada.contatoUrl, titulo: fonteVerificada.contatoTitulo } : pessoa?.cargo === "deputado-federal"
    ? { href: "https://www.camara.leg.br/fale-conosco", titulo: "Consultar os canais da Câmara dos Deputados" }
    : pessoa?.cargo === "senador"
      ? { href: "https://www25.senado.leg.br/web/senadores/em-exercicio/", titulo: "Consultar senadores em exercício e seus contatos" }
      : pessoa?.cargo === "presidente"
        ? { href: "https://falepr.presidencia.gov.br/index.php?idioma=br", titulo: "Fale com o Presidente — consultar canal oficial" }
        : null;
  return <main className="min-h-screen bg-[#141c2b] px-5 pb-24 pt-4 text-white">
    <section className="mx-auto max-w-xl">
      <CabecalhoInterno titulo="Mandar um recado" />
      {pessoa ? (
        <>
          <div className="mx-auto mt-4 flex max-w-md items-center gap-4 rounded-xl border border-[#344760] bg-[#24334b] p-4">
            <CandidatePhoto id={pessoa.id} name={pessoa.nomeUrna} />
            <div className="min-w-0">
              <p className="text-lg font-bold">{pessoa.nomeUrna}</p>
              <p className="mt-1 text-sm text-slate-300">{pessoa.siglaPartido} · {pessoa.uf}</p>
            </div>
          </div>
          {situacao ? (
            <aside className="mx-auto mt-5 max-w-md rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-4 text-sm leading-relaxed text-amber-100">
              <p className="font-bold">{situacao.titulo}</p>
              {fonteVerificada && <p className="mt-2">{fonteVerificada.mandatoFonte} <a className="underline" href={fonteVerificada.perfilUrl} target="_blank" rel="noopener noreferrer">Consultar fonte institucional.</a></p>}
              <p className="mt-2">{situacao.detalhe}</p>
              {situacao.fonteUrl && situacao.fonteRotulo ? <a className="mt-2 inline-block font-semibold underline underline-offset-4" href={situacao.fonteUrl} target="_blank" rel="noopener noreferrer">{situacao.fonteRotulo}</a> : null}
              <p className="mt-3 font-semibold">O encaminhamento direto pelo Fora da Pauta está indisponível. Você pode preparar um recado e utilizar o canal oficial da instituição.</p>
            </aside>
          ) : null}
          {canalInstitucional ? (
            <aside className="mx-auto mt-4 max-w-md rounded-xl border border-[#344760] bg-[#24334b] p-4">
              <h2 className="text-base font-bold text-[#f4c542]">Consulta a canais oficiais</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {fonteVerificada ? "Consulte o canal oficial e confirme os dados atuais antes de enviar. Este link não envia seu recado." : "Consulte o portal da instituição. Este link não confirma que a pessoa escolhida está em exercício nem envia seu recado."}
              </p>
              <a href={canalInstitucional.href} target="_blank" rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-[#f4c542] px-4 py-2 text-sm font-semibold text-white underline underline-offset-4 hover:bg-[#344760] focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow-400">
                {canalInstitucional.titulo}
              </a>
              {pessoa.cargo === "presidente" ? (
                <div className="mt-3 text-xs leading-relaxed text-slate-300">
                  <p>O portal Fale com o Presidente informa indisponibilidade temporária e oferece um formulário alternativo. Consulte o aviso oficial antes de utilizar o canal.</p>
                  <p className="mt-2">Para manifestações aos órgãos da Presidência, existe também a <a href="https://falabr.cgu.gov.br/" target="_blank" rel="noopener noreferrer" className="font-semibold text-yellow-200 underline">Ouvidoria pelo Fala.BR</a>, que não equivale ao contato direto com o presidente.</p>
                </div>
              ) : null}
            </aside>
          ) : null}
          <RecadoPoliticoRascunho />
        </>
      ) : <p className="mt-6 text-center">Não foi possível identificar o destinatário.</p>}
      <div className="mt-6 pb-6 text-center"><Link href="/mandar-recado/politico" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-red-600 px-8 py-3 font-bold"><span aria-hidden="true" className="mr-2 text-sm font-normal">x</span>Fechar</Link></div>
    </section>
  </main>;
}
