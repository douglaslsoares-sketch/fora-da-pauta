import Link from "next/link";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
export const dynamic="force-dynamic";
export const metadata={title:"Editoriais | Administração",robots:{index:false,follow:false}};
const acessos=[{nome:"Produção",descricao:"Criar, editar, salvar, revisar e publicar editoriais.",href:"producao"},{nome:"Publicados",descricao:"Consultar o acervo permanente e os respectivos comentários.",href:"publicados"},{nome:"Audiência",descricao:"Acompanhar acessos e interações por editorial.",href:"audiencia"},{nome:"Curtas",descricao:"Preparar e gerar a locução das chamadas para divulgação.",href:"curtas"}];
export default async function Page(){
 if(!verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value))redirect("/admin");
 return <main className="min-h-screen bg-[#eeeee9] px-8 py-10 text-[#151515]"><section className="mx-auto max-w-5xl"><h1 className="text-3xl font-bold">Editoriais</h1><Link href="/admin/editoriais/preparar-o-poder-de-informar" className="mt-6 block rounded-xl border border-[#d8b350] bg-[#fff9e7] p-5"><h2 className="text-xl font-bold">O poder de informar</h2><p className="mt-2 text-sm text-black/70">Texto preparado para revisão e salvamento privado.</p></Link><div className="mt-8 grid gap-4 md:grid-cols-2">{acessos.map(a=><Link key={a.href} href={"/admin/editoriais/"+a.href} className="rounded-xl border border-black/10 bg-white p-6 hover:border-[#315b92] hover:shadow-sm"><h2 className="text-xl font-bold">{a.nome}</h2><p className="mt-2 text-sm text-black/60">{a.descricao}</p></Link>)}</div><Link href="/admin" className="mt-8 inline-block font-semibold underline">← Administração</Link></section></main>;
}
