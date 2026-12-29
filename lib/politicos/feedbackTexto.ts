import { sql } from "@/lib/interesses/db";

/** Opiniões anônimas, separadas das avaliações históricas e das gravações. */
export async function garantirTabelaFeedbackTextoPoliticos() {
  await sql`
    CREATE TABLE IF NOT EXISTS public.politicos_feedback_texto (
      id uuid PRIMARY KEY,
      compreensao text CHECK (compreensao IN ('sim', 'em_parte', 'nao')),
      comentario text NOT NULL DEFAULT '' CHECK (char_length(comentario) <= 1200),
      criado_em timestamptz NOT NULL DEFAULT now(),
      CHECK (compreensao IS NOT NULL OR char_length(btrim(comentario)) > 0)
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS politicos_feedback_texto_criado_idx
      ON public.politicos_feedback_texto(criado_em DESC)
  `;
}
