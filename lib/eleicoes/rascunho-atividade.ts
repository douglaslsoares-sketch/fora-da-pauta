import "server-only";
import { validarRascunhoAtividade, type RascunhoAtividade, type RascunhoSalvo } from "./rascunho-atividade-modelo";

// Apenas rascunhos internos. Não há escrita na cronologia pública nesta rotina.
export async function salvarRascunhoAtividade(dados:RascunhoAtividade) {
  if(process.env.VERCEL_ENV!=="production") throw new Error("Somente em produção.");
  const v=validarRascunhoAtividade(dados);
  if(!v) throw new Error("Rascunho inválido.");
  const {sql}=await import("@/lib/interesses/db");
  return sql.begin(async tx=>{
    const trava=await tx`SELECT pg_try_advisory_xact_lock(713028, 20261217) AS adquirida`;
    if(!trava[0]?.adquirida) return "ocupada" as const;
    const selecionada=await tx`SELECT r.chave FROM public.politicos_referencias_pesquisa r
      JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
      WHERE r.chave=${v.chave}::text AND t.situacao='selecionada'`;
    if(!selecionada.length) return "nao-selecionada" as const;
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_rascunhos_atividade (
      chave text PRIMARY KEY REFERENCES public.politicos_referencias_pesquisa(chave),
      titulo text NOT NULL CHECK(char_length(titulo) BETWEEN 3 AND 200),
      resumo text NOT NULL CHECK(char_length(resumo)<=2400),
      data_fato date,
      natureza text NOT NULL CHECK(natureza IN ('nao-classificada','fato-documentado','declaracao-publica','alegacao','resposta','decisao','outro')),
      notas text NOT NULL CHECK(char_length(notas)<=2400),
      identidade_conferida boolean NOT NULL, fonte_conferida boolean NOT NULL,
      data_conferida boolean NOT NULL, contexto_conferido boolean NOT NULL,
      criado_em timestamptz NOT NULL DEFAULT now(), atualizado_em timestamptz NOT NULL DEFAULT now(),
      CHECK(NOT data_conferida OR data_fato IS NOT NULL)
    )`;
    const linhas=await tx`INSERT INTO public.politicos_rascunhos_atividade
      (chave,titulo,resumo,data_fato,natureza,notas,identidade_conferida,fonte_conferida,data_conferida,contexto_conferido)
      VALUES (${v.chave}::text,${v.titulo}::text,${v.resumo}::text,${v.dataFato}::text::date,${v.natureza}::text,${v.notas}::text,
        ${v.identidadeConferida}::boolean,${v.fonteConferida}::boolean,${v.dataConferida}::boolean,${v.contextoConferido}::boolean)
      ON CONFLICT(chave) DO UPDATE SET titulo=EXCLUDED.titulo,resumo=EXCLUDED.resumo,data_fato=EXCLUDED.data_fato,
        natureza=EXCLUDED.natureza,notas=EXCLUDED.notas,identidade_conferida=EXCLUDED.identidade_conferida,
        fonte_conferida=EXCLUDED.fonte_conferida,data_conferida=EXCLUDED.data_conferida,
        contexto_conferido=EXCLUDED.contexto_conferido,atualizado_em=now()
      RETURNING chave`;
    return linhas.length?"salvo" as const:"nao-selecionada" as const;
  });
}

export async function consultarRascunhosAtividade(chaves:string[]):Promise<Record<string,RascunhoSalvo>> {
  if(!chaves.length||process.env.VERCEL_ENV!=="production") return {};
  const {sql}=await import("@/lib/interesses/db");
  const existe=await sql`SELECT to_regclass('public.politicos_rascunhos_atividade') IS NOT NULL AS existe`;
  if(!existe[0]?.existe) return {};
  const linhas=await sql`SELECT r.chave,r.titulo,r.resumo,r.data_fato::text AS data_fato,r.natureza,r.notas,
    r.identidade_conferida,r.fonte_conferida,r.data_conferida,r.contexto_conferido,r.atualizado_em
    FROM public.politicos_rascunhos_atividade r JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
    WHERE t.situacao='selecionada' AND r.chave IN (SELECT jsonb_array_elements_text(${JSON.stringify(chaves)}::text::jsonb))`;
  return Object.fromEntries(linhas.map(r=>[String(r.chave),{chave:String(r.chave),titulo:r.titulo,resumo:r.resumo,
    dataFato:r.data_fato??null,natureza:r.natureza,notas:r.notas,identidadeConferida:r.identidade_conferida,
    fonteConferida:r.fonte_conferida,dataConferida:r.data_conferida,contextoConferido:r.contexto_conferido,
    atualizadoEm:new Date(r.atualizado_em).toISOString()}]));
}
