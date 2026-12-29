import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import AdminWhatsappAvisoManual from "@/components/AdminWhatsappAvisoManual";
import CanalAvisos from "@/components/CanalAvisos";
import { resumoAvisos } from "@/lib/avisos/publicacoes";


import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Notificações | Administração | Fora da Pauta",
  robots: { index: false, follow: false },
};

export default async function AdminNotificacoesPage() {
  const cookieStore = await cookies();
  if (!verifyQuestionsAdminSessionToken(cookieStore.get(QUESTIONS_ADMIN_COOKIE)?.value)) redirect("/admin/perguntas");
  const resumo = process.env.VERCEL_ENV === "production" ? await resumoAvisos().catch(() => null) : null;
  return (
    <main className="min-h-[calc(100svh-58px)] bg-[#eeeee9] px-5 py-12 text-[#151515]">
      <section className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-black/50">Área administrativa</p>
        <h1 className="mt-3 text-3xl font-bold">Notificações</h1>
        <p className="mt-4 leading-7 text-black/65">O canal próprio de avisos envia novas publicações de Editoriais e Mentiras! aos aparelhos que autorizaram. Abrir esta página não dispara nenhum aviso.</p>
        {resumo ? <dl className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[[ "Aparelhos inscritos", resumo.inscritos ], [ "Na fila", resumo.pendentes ], [ "Aceitos pelo serviço", resumo.aceitos ], [ "Falhas", resumo.falhas ]].map(([label, n]) => <div key={label} className="rounded-lg bg-white p-4"><dt className="text-sm text-black/60">{label}</dt><dd className="mt-2 text-2xl font-bold">{n}</dd></div>)}
        </dl> : <p className="my-6 text-sm text-black/60">Resumo do canal indisponível neste momento.</p>}
        <p className="mb-6 text-sm leading-6 text-black/60">Aceito pelo serviço de notificações não significa que o aparelho exibiu ou que a pessoa leu. Para testar, utilize o controle individual abaixo.</p>
        <div className="rounded-xl bg-[#0C192B] p-5 text-white"><CanalAvisos modo="administracao" previa={process.env.VERCEL_ENV !== "production"} /></div>
        <h2 className="mt-8 text-xl font-semibold">WhatsApp — aviso manual</h2>
        <AdminWhatsappAvisoManual />
        <p className="mt-7 text-sm leading-6 text-black/60">O envio pelo WhatsApp continua manual.</p>
        <div className="mt-8 flex justify-center"><Link href="/admin" className="inline-flex min-h-12 items-center rounded-lg bg-red-600 px-7 py-3 font-semibold text-white">× Fechar</Link></div>
      </section>
    </main>
  );
}
