type ConviteCanalNotificacoesProps = {
  titulo: string;
  slug: string;
};

function enderecoNotificador() {
  const configurado = process.env.NOTIFICADOR_PUBLIC_URL;
  if (!configurado) return null;
  try {
    const url = new URL(configurado);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export default function ConviteCanalNotificacoes({
  titulo,
  slug,
}: ConviteCanalNotificacoesProps) {
  const notificador = enderecoNotificador();
  const materia = "https://www.foradapauta.org/editoriais/" + encodeURIComponent(slug);
  const compartilhar = "https://wa.me/?text=" + encodeURIComponent(titulo + "\n" + materia);

  return (
    <div className="mt-8 space-y-3" data-editorial-ignore>
      <a
        href={compartilhar}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-12 items-center justify-center rounded-xl border border-slate-500 px-4 py-3 text-center font-semibold text-white hover:border-[#F4C64D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C64D]"
      >
        Compartilhar no WhatsApp
      </a>
      {notificador && (
        <aside
          aria-label="Receba avisos de novas publicações"
          className="rounded-2xl border border-[#F4C64D]/40 bg-[#0C192B] p-5 text-white"
        >
          <h2 className="text-lg font-bold">Quer saber quando houver novidades?</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">
            Instale nosso canal independente de notificações no celular.
            Você receberá um aviso quando houver conteúdo novo e poderá acessá-lo aqui, no Fora da Pauta.
          </p>
          <a
            href={notificador}
            className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-[#F4C64D] px-4 py-3 text-center font-bold text-[#0C192B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Receber avisos de novas publicações
          </a>
        </aside>
      )}
    </div>
  );
}
