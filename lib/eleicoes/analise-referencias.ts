import "server-only";
import { createHash } from "node:crypto";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { analisarAtividade, obterConteudoArtigo, type LeituraArtigo } from "@/lib/eleicoes/evidencia-atividade";

type Referencia = {titulo:string;chave:string;candidatura_id:string;fonte:string;fonte_url:string};
const LOTE=24;
const VERSAO_ANALISE=12;
const PARALELAS=6;
export async function analisarReferenciasPoliticas(chave?:string,reanalisarInsuficientes=false,limite=LOTE) {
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
      atividade text,evidencia text,sugestao text,analisada_em timestamptz NOT NULL DEFAULT now(),diagnostico text,versao integer NOT NULL DEFAULT 1
    )`;
    await tx`ALTER TABLE public.politicos_analise_referencia ADD COLUMN IF NOT EXISTS apuracoes jsonb, ADD COLUMN IF NOT EXISTS atividades jsonb, ADD COLUMN IF NOT EXISTS diagnostico text, ADD COLUMN IF NOT EXISTS sugestao text, ADD COLUMN IF NOT EXISTS versao integer NOT NULL DEFAULT 1`;
    // A fila nunca publica nem altera a situação editorial. Os registros já
    // de versões anteriores são reanalisados uma vez, inclusive os positivos
    // para obter uma síntese sugerida. Os rascunhos já salvos nunca são alterados.
    // Referências sem análise avançam primeiro, inclusive não eleitos. A versão
    // 6 alterou Senado e Alagoas; 7 acrescentou Piauí e Santa Catarina;
    // 8 corrige novamente a Agência Câmara. A versão 9 trata cinco portais estaduais.
    // A versão 10 reconhece o corpo editorial da Bahia e de Santa Catarina.
    // A versão 12 revisita uma vez as atividades e menções, priorizando atividades.
    const linhas=chave
      ? await tx<Referencia[]>`SELECT r.chave,r.candidatura_id,r.fonte,r.fonte_url,r.titulo
        FROM public.politicos_referencias_pesquisa r LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
        WHERE r.chave=${chave}::text AND COALESCE(t.situacao,r.estado)<>'descartada'`
      : await tx<Referencia[]>`SELECT r.chave,r.candidatura_id,r.fonte,r.fonte_url,r.titulo
        FROM public.politicos_referencias_pesquisa r
        LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
        LEFT JOIN public.politicos_analise_referencia a ON a.chave=r.chave
        WHERE (a.chave IS NULL OR a.versao<5 OR (a.versao<${VERSAO_ANALISE} AND a.estado IN ('possivel-atividade','somente-mencao')) OR (a.estado='texto-indisponivel' AND ((a.versao<6 AND r.fonte IN ('Agência Senado — Últimas notícias','Assembleia Legislativa — AL')) OR (a.versao<7 AND r.fonte IN ('Assembleia Legislativa — PI','Assembleia Legislativa — SC')) OR (a.versao<8 AND r.fonte='Agência Câmara — Últimas notícias') OR (a.versao<9 AND r.fonte IN ('Câmara Legislativa — DF','Assembleia Legislativa — TO','Assembleia Legislativa — RN','Assembleia Legislativa — RR')) OR (a.versao<10 AND r.fonte IN ('Assembleia Legislativa — BA','Assembleia Legislativa — SC')))) OR (a.estado='texto-indisponivel' AND ${reanalisarInsuficientes}::boolean))
          AND COALESCE(t.situacao,r.estado)<>'descartada'
        ORDER BY (a.chave IS NULL) DESC,(a.versao<${VERSAO_ANALISE} AND a.estado IN ('possivel-atividade','somente-mencao')) DESC NULLS LAST,(a.estado='possivel-atividade') DESC NULLS LAST,(a.estado='texto-indisponivel' AND ((a.versao<6 AND r.fonte IN ('Agência Senado — Últimas notícias','Assembleia Legislativa — AL')) OR (a.versao<7 AND r.fonte IN ('Assembleia Legislativa — PI','Assembleia Legislativa — SC')) OR (a.versao<8 AND r.fonte='Agência Câmara — Últimas notícias') OR (a.versao<9 AND r.fonte IN ('Câmara Legislativa — DF','Assembleia Legislativa — TO','Assembleia Legislativa — RN','Assembleia Legislativa — RR')) OR (a.versao<10 AND r.fonte IN ('Assembleia Legislativa — BA','Assembleia Legislativa — SC')))) DESC NULLS LAST,(COALESCE(t.situacao,r.estado)='selecionada') DESC,r.eleito_2026 DESC,a.analisada_em ASC NULLS FIRST,r.localizada_em ASC,r.chave
        LIMIT ${Math.max(1,Math.min(LOTE,Math.trunc(limite)||LOTE))}`;
    const cache=new Map<string,Promise<LeituraArtigo>>();
    const resultados=[];
    for(let i=0;i<linhas.length;i+=PARALELAS) {
      for(const resultado of await Promise.all(linhas.slice(i,i+PARALELAS).map(async r=>{
        const p=candidaturasPorId.get(r.candidatura_id);
        const k=JSON.stringify([r.fonte,r.fonte_url]);
        if(!cache.has(k)) cache.set(k,obterConteudoArtigo(r.fonte_url,r.fonte));
        const leitura=await cache.get(k)!;
        const analise=analisarAtividade(leitura.paragrafos,p?[p.nomeCompleto,p.nomeUrna]:[],r.titulo);
        // A ordem pode mudar na releitura. Vincular as notas ao conteúdo revisado.
        const atividades=analise.atividades?.map(item=>({
          ...item,id:createHash("sha256").update(JSON.stringify(item)).digest("hex")
        }));
        const diagnostico=leitura.diagnostico??analise.diagnostico??(analise.estado==='texto-indisponivel'?"O nome não foi localizado no corpo da matéria.":null);
        return {chave:r.chave,...analise,atividades,sugestao:analise.sugestao??null,diagnostico};
      }))) resultados.push(resultado);
    }
    if(resultados.length) await tx`INSERT INTO public.politicos_analise_referencia (chave,estado,atividade,evidencia,sugestao,diagnostico,atividades,versao)
      SELECT chave,estado,atividade,evidencia,sugestao,diagnostico,atividades,${VERSAO_ANALISE} FROM jsonb_to_recordset(${JSON.stringify(resultados)}::text::jsonb)
      AS a(chave text,estado text,atividade text,evidencia text,sugestao text,diagnostico text,atividades jsonb)
      WHERE true ON CONFLICT(chave) DO UPDATE SET estado=CASE WHEN EXCLUDED.estado='texto-indisponivel' AND politicos_analise_referencia.estado='possivel-atividade' THEN politicos_analise_referencia.estado ELSE EXCLUDED.estado END,
        atividades=CASE WHEN EXCLUDED.estado='texto-indisponivel' AND politicos_analise_referencia.estado='possivel-atividade' THEN politicos_analise_referencia.atividades ELSE EXCLUDED.atividades END,
        atividade=CASE WHEN EXCLUDED.estado='texto-indisponivel' AND politicos_analise_referencia.estado='possivel-atividade' THEN politicos_analise_referencia.atividade ELSE EXCLUDED.atividade END,
        evidencia=CASE WHEN EXCLUDED.estado='texto-indisponivel' AND politicos_analise_referencia.estado='possivel-atividade' THEN politicos_analise_referencia.evidencia ELSE EXCLUDED.evidencia END,
        sugestao=CASE WHEN EXCLUDED.estado='texto-indisponivel' AND politicos_analise_referencia.estado='possivel-atividade' THEN politicos_analise_referencia.sugestao ELSE EXCLUDED.sugestao END,
        diagnostico=CASE WHEN EXCLUDED.estado='texto-indisponivel' AND politicos_analise_referencia.estado='possivel-atividade' THEN 'Fonte indisponível na atualização; análise anterior preservada.' ELSE EXCLUDED.diagnostico END,versao=EXCLUDED.versao,analisada_em=now()`;
    return {estado:"concluida" as const,analisadas:resultados.length,possiveis:resultados.filter(r=>r.estado==="possivel-atividade").length};
  });
}

export async function consultarAnalisesReferencias(chaves:string[]) {
  if(!chaves.length || process.env.VERCEL_ENV!=="production") return {};
  const {sql}=await import("@/lib/interesses/db");
  const existe=await sql`SELECT to_regclass('public.politicos_analise_referencia') IS NOT NULL AS existe`;
  if(!existe[0]?.existe) return {};
  const linhas=await sql`SELECT chave,estado,atividade,evidencia,analisada_em,to_jsonb(a)->'atividades' AS atividades,to_jsonb(a)->'apuracoes' AS apuracoes,to_jsonb(a)->>'sugestao' AS sugestao,to_jsonb(a)->>'diagnostico' AS diagnostico FROM public.politicos_analise_referencia a
    WHERE chave IN (SELECT jsonb_array_elements_text(${JSON.stringify(chaves)}::text::jsonb))`;
  return Object.fromEntries(linhas.map(r=>[r.chave,{estado:r.estado,atividades:Array.isArray(r.atividades)?r.atividades.map(item=>({...item,apuracao:item.id?r.apuracoes?.[item.id]:undefined})):[],atividade:r.atividade,evidencia:r.evidencia,sugestao:r.sugestao,diagnostico:r.diagnostico,analisada_em:r.analisada_em}]));
}


export async function salvarApuracaoIndividual(dado:unknown) {
  if(process.env.VERCEL_ENV!=="production")throw new Error("Somente em produção.");
  if(!dado||typeof dado!=="object")return "invalida";
  const {chave,id,estado,notas}=dado as Record<string,unknown>;
  const valido=(s:unknown):s is string=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
  if(!valido(chave)||!valido(id)||typeof estado!=="string"||
     !["pendente","em-apuracao","conferida","descartada"].includes(estado)||
     typeof notas!=="string"||notas.length>1200||notas.includes("\0"))return "invalida";
  const {sql}=await import("@/lib/interesses/db");
  const dados=JSON.stringify({[id]:{estado,notas:notas.trim()}});
  const linhas=await sql`UPDATE public.politicos_analise_referencia a
    SET apuracoes=COALESCE(a.apuracoes,'{}'::jsonb) || ${dados}::text::jsonb
    FROM public.politicos_triagem_pesquisa t
    WHERE a.chave=${chave} AND t.chave=a.chave AND t.situacao='selecionada'
      AND a.atividades @> ${JSON.stringify([{id}])}::text::jsonb
    RETURNING a.chave`;
  return linhas.length?"salva":"desatualizada";
}
