import "server-only";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { analisarAtividade, obterParagrafosArtigo } from "@/lib/eleicoes/evidencia-atividade";

type Referencia = {chave:string;candidatura_id:string;fonte:string;fonte_url:string};
const LOTE=24;
const PARALELAS=6;
export async function analisarReferenciasPoliticas(chave?:string) {
  if(process.env.VERCEL_ENV!=="production") throw new Error("Somente em produção.");
  if(chave!==undefined && !/^[a-f0-9]{64}$/.test(chave)) throw new Error("Referência inválida.");
  const {sql}=await import("@/lib/interesses/db");
  return sql.begin(async tx=>{
    const trava=await tx`SELECT pg_try_advisory_xact_lock(713028, 20261217) AS adquirida`;
    if(!trava[0]?.adquirida) return {estado:"ocupada" as const,analisadas:0,possiveis:0};
    const existe=await tx`SELECT to_regclass('public.politicos_referencias_pesquisa') IS NOT NULL AND to_regclass('public.politicos_triagem_pesquisa') IS NOT NULL AS existe`;
    if(!existe[0]?.existe) return {estado:"ainda-nao-iniciada" as const,analisadas:0,possiveis:0};
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_analise_referencia (
      chave text PRIMARY KEY REFERENCES public.politicos_referencias_pesquisa(chave),
      estado text NOT NULL CHECK(estado IN ('possivel-atividade','somente-mencao','texto-indisponivel')),
      atividade text,evidencia text,analisada_em timestamptz NOT NULL DEFAULT now()
    )`;
    // A fila nunca publica nem altera a situação editorial. Os registros já
    // analisados não são repetidos automaticamente, inclusive erros de acesso.
    const linhas=chave
      ? await tx<Referencia[]>`SELECT r.chave,r.candidatura_id,r.fonte,r.fonte_url
        FROM public.politicos_referencias_pesquisa r LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
        WHERE r.chave=${chave}::text AND COALESCE(t.situacao,r.estado)<>'descartada'`
      : await tx<Referencia[]>`SELECT r.chave,r.candidatura_id,r.fonte,r.fonte_url
        FROM public.politicos_referencias_pesquisa r
        LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
        LEFT JOIN public.politicos_analise_referencia a ON a.chave=r.chave
        WHERE a.chave IS NULL AND COALESCE(t.situacao,r.estado)<>'descartada'
        ORDER BY (COALESCE(t.situacao,r.estado)='selecionada') DESC,r.eleito_2026 DESC,r.localizada_em ASC,r.chave
        LIMIT ${LOTE}`;
    const cache=new Map<string,Promise<string[]>>();
    const resultados=[];
    for(let i=0;i<linhas.length;i+=PARALELAS) {
      for(const resultado of await Promise.all(linhas.slice(i,i+PARALELAS).map(async r=>{
        const p=candidaturasPorId.get(r.candidatura_id);
        const k=r.fonte_url;
        if(!cache.has(k)) cache.set(k,obterParagrafosArtigo(r.fonte_url,r.fonte));
        const paragrafos=await cache.get(k)!;
        const analise=analisarAtividade(paragrafos,p?[p.nomeCompleto,p.nomeUrna]:[]);
        return {chave:r.chave,...analise};
      }))) resultados.push(resultado);
    }
    if(resultados.length) await tx`INSERT INTO public.politicos_analise_referencia (chave,estado,atividade,evidencia)
      SELECT chave,estado,atividade,evidencia FROM jsonb_to_recordset(${JSON.stringify(resultados)}::text::jsonb)
      AS a(chave text,estado text,atividade text,evidencia text)
      WHERE true ON CONFLICT(chave) DO UPDATE SET estado=EXCLUDED.estado,atividade=EXCLUDED.atividade,
        evidencia=EXCLUDED.evidencia,analisada_em=now()`;
    return {estado:"concluida" as const,analisadas:resultados.length,possiveis:resultados.filter(r=>r.estado==="possivel-atividade").length};
  });
}

export async function consultarAnalisesReferencias(chaves:string[]) {
  if(!chaves.length || process.env.VERCEL_ENV!=="production") return {};
  const {sql}=await import("@/lib/interesses/db");
  const existe=await sql`SELECT to_regclass('public.politicos_analise_referencia') IS NOT NULL AS existe`;
  if(!existe[0]?.existe) return {};
  const linhas=await sql`SELECT chave,estado,atividade,evidencia,analisada_em FROM public.politicos_analise_referencia
    WHERE chave IN (SELECT jsonb_array_elements_text(${JSON.stringify(chaves)}::text::jsonb))`;
  return Object.fromEntries(linhas.map(r=>[r.chave,{estado:r.estado,atividade:r.atividade,evidencia:r.evidencia,analisada_em:r.analisada_em}]));
}
