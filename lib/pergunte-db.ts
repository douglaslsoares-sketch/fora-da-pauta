import { sql } from "@/lib/interesses/db";
let pronta: Promise<void> | undefined;
export function prepararPergunte() {
  if (!pronta) pronta = sql.begin(async tx => {
    await tx`SELECT pg_advisory_xact_lock(8036112803::bigint)`;
    await tx`CREATE TABLE IF NOT EXISTS public.pergunte_retornos (
      question_id uuid PRIMARY KEY REFERENCES public.public_questions(id) ON DELETE CASCADE,
      origem text NOT NULL DEFAULT '/',
      canal text CHECK (canal IN ('email','whatsapp')),
      contato text CHECK (char_length(contato) <= 254),
      consentido_em timestamptz,
      enviado_em timestamptz,
      CHECK (contato IS NULL OR (canal IS NOT NULL AND consentido_em IS NOT NULL))
    )`;
    await tx`ALTER TABLE public.pergunte_retornos ENABLE ROW LEVEL SECURITY`;
    await tx`REVOKE ALL ON TABLE public.pergunte_retornos FROM PUBLIC`;
  }).then(() => undefined).catch(erro => { pronta = undefined; throw erro; });
  return pronta;
}
