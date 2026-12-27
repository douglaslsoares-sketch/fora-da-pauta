import Link from "next/link";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {QUESTIONS_ADMIN_COOKIE,verifyQuestionsAdminSessionToken} from "@/lib/questionsAdminAuth";
import {AdminLogin} from "@/components/AdminLogin";
import {sql} from "@/lib/interesses/db";
import {audioInstitucionalDisponivel,audioProvisorioInstitucional,hashInstitucional,textoInstitucional,roteiroNarracaoInstitucional} from "@/lib/audioInstitucional";
import {localizarRoberta,narrarRoberta,ErroVoz} from "@/lib/elevenlabsNarracao";
export const dynamic="force-dynamic";
export const maxDuration=300;
export const metadata={title:"Narração institucional | Administração",robots:{index:false,follow:false}};
async function autorizado(){return verifyQuestionsAdminSessionToken((await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value);}
// Impede cobranças adicionais nesta geração. Se a consulta falhar, não chama o TTS.
class ErroCotaInstitucional extends Error {
 constructor(public motivo:"cota-consulta"|"cota-saldo"|"cota-excedente"){super(motivo);}
}
async function conferirCotaInstitucional(){
 const key=process.env.ELEVENLABS_API_KEY?.trim();
 if(!key)throw new ErroCotaInstitucional("cota-consulta");
 let d:Record<string,unknown>;
 try{
  const r=await fetch("https://api.elevenlabs.io/v1/user/subscription",{headers:{"xi-api-key":key},cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new Error("consulta");
  d=await r.json();
 }catch{throw new ErroCotaInstitucional("cota-consulta");}
 const limite=d.character_limit,usado=d.character_count;
 if(typeof limite!=="number"||typeof usado!=="number"||!Number.isFinite(limite)||!Number.isFinite(usado)||limite<0||usado<0)throw new ErroCotaInstitucional("cota-consulta");
 if(limite-usado<roteiroNarracaoInstitucional.length)throw new ErroCotaInstitucional("cota-saldo");
 // O provedor informa que limite de extensão zero desabilita cobranças excedentes.
 if(d.max_credit_limit_extension!==0&&d.allowed_to_extend_character_limit!==false&&d.can_extend_character_limit!==false)throw new ErroCotaInstitucional("cota-excedente");
}
async function gerar(f:FormData){
 "use server";
 if(!await autorizado())redirect("/admin");
 if(f.get("confirmacao")!=="GERAR")redirect("/admin/institucional?aviso=confirmacao");
 let aviso="salvo";
 try{
 await sql.begin(async tx=>{
 await tx`SELECT pg_advisory_xact_lock(8036121109::bigint)`;
 await tx`CREATE TABLE IF NOT EXISTS public.fdp_audio_institucional(texto_hash text PRIMARY KEY,audio bytea NOT NULL,gerado_em timestamptz NOT NULL DEFAULT now())`;
 const [r]=await tx`SELECT texto_hash FROM public.fdp_audio_institucional WHERE texto_hash=${hashInstitucional}`;
 if(r)return;
 const voz=await localizarRoberta();
 await conferirCotaInstitucional();
 const audio=(await narrarRoberta(roteiroNarracaoInstitucional,voz)).toString("hex");
 await tx`INSERT INTO public.fdp_audio_institucional(texto_hash,audio) VALUES(${hashInstitucional},decode(${audio},'hex'))`;
 });
 }catch(e){console.error("Narração institucional",e instanceof Error?e.name:"erro");aviso=e instanceof ErroCotaInstitucional?e.motivo:e instanceof ErroVoz?"voz":"erro";}
 redirect("/admin/institucional?aviso="+aviso);
}
export default async function Page({searchParams}:{searchParams:Promise<{aviso?:string}>}){
 if(!await autorizado())return <AdminLogin/>;
 const pronto=await audioInstitucionalDisponivel(),aviso=(await searchParams).aviso;
 return <main className="mx-auto max-w-3xl space-y-5 px-5 py-8 text-[#151515]">
 <h1 className="text-3xl font-bold">Narração institucional</h1>
 <p>O que é o Fora da Pauta? — voz Roberta, com leitura objetiva e natural. Utiliza apenas créditos incluídos, sem cobrança excedente. Uma gravação é reutilizada para todos os visitantes.</p>
 {!pronto&&audioProvisorioInstitucional&&<p role="status">Uma narração provisória está publicada; quando a gravação oficial da Roberta for gerada ou importada, ela terá prioridade automaticamente.</p>}
 <Link href="/por-que-estamos-aqui" target="_blank" rel="noopener noreferrer" className="underline">Abrir apresentação pública</Link>
 {aviso&&<p role="status">{aviso==="importado"?"Gravação aprovada publicada sem gerar novos créditos.":aviso==="arquivo"?"Selecione um MP3 válido de até 4 MB.":aviso==="versao"?"O roteiro mudou. Recarregue a página.":aviso==="salvo"?"Narração salva e disponível.":aviso==="confirmacao"?"Digite GERAR para confirmar.":aviso==="cota-consulta"?"Não foi possível confirmar o saldo da ElevenLabs. Nenhum áudio foi gerado.":aviso==="cota-saldo"?"Saldo insuficiente para este roteiro. Nenhum áudio foi gerado.":aviso==="cota-excedente"?"A cobrança excedente não está desabilitada de forma verificável. Nenhum áudio foi gerado.":aviso==="voz"?"Falha no serviço de voz. Confira a configuração e os créditos da ElevenLabs.": "Não foi possível salvar a narração."}</p>}
 {pronto?<audio controls preload="none" src="/api/institucional/audio" className="w-full"/>:<form action={gerar} className="space-y-3 rounded-xl border bg-white p-5"><p>Digite GERAR para autorizar uma única geração, após a verificação de créditos incluídos.</p><input name="confirmacao" required pattern="GERAR" autoComplete="off" aria-label="Confirmação" className="block rounded border p-3"/><button className="rounded-lg bg-[#0C192B] px-5 py-3 font-bold text-white">Gerar narração da Roberta</button></form>}
 <form method="post" action="/api/institucional/audio/aprovado" encType="multipart/form-data" className="space-y-3 rounded-xl border bg-white p-5">
 <h2 className="text-lg font-bold">Publicar gravação aprovada</h2>
 <p>Selecione o MP3 aprovado para substituir a narração deste roteiro sem consumir créditos.</p>
 <input type="hidden" name="hash" value={hashInstitucional}/>
 <input type="file" name="audio" accept=".mp3,audio/mpeg" required className="block w-full rounded border p-3"/>
 <button type="submit" className="rounded-lg bg-[#0C192B] px-5 py-3 font-bold text-white">Publicar áudio aprovado</button>
 </form>
 <details><summary className="font-semibold">Texto da narração</summary><p className="mt-3 whitespace-pre-line">{textoInstitucional}</p></details>
 <Link href="/admin" className="underline">Voltar à administração</Link>
 </main>;
}
