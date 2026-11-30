import {sql} from "@/lib/interesses/db";
let pronta:Promise<void>|undefined;
export function prepararAudiencia(){
  if(!pronta)pronta=sql.begin(async tx=>{
    await tx`SELECT pg_advisory_xact_lock(8036112801::bigint)`;
    await tx`CREATE TABLE IF NOT EXISTS public.editoriais_audiencia (
      editorial_id uuid NOT NULL,
      visita_id uuid NOT NULL,
      sessao_id uuid NOT NULL,
      origem text NOT NULL,
      criado_em timestamptz NOT NULL DEFAULT now(),
      leitura boolean NOT NULL DEFAULT false,
      audio boolean NOT NULL DEFAULT false,
      compartilhar boolean NOT NULL DEFAULT false,
      PRIMARY KEY(editorial_id,visita_id)
    )`;
    await tx`CREATE TABLE IF NOT EXISTS public.home_qr_audiencia (
      sessao_id uuid PRIMARY KEY,
      criado_em timestamptz NOT NULL DEFAULT now()
    )`;
    await tx`ALTER TABLE public.home_qr_audiencia ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'QR Code'`;
    await tx`CREATE INDEX IF NOT EXISTS editoriais_audiencia_data_idx ON public.editoriais_audiencia(editorial_id,criado_em)`;
  }).then(()=>undefined).catch(e=>{pronta=undefined;throw e;});
  return pronta;
}
export const origens=["Instagram","Facebook","X","TikTok","YouTube","WhatsApp","Google","Busca","QR Code","Site interno","Direto ou desconhecido","Outros"] as const;
export function classificarOrigem(valor:string){
  return origens.find(o=>o===valor)??"Direto ou desconhecido";
}
