import {sql} from "@/lib/interesses/db";
let pronta:Promise<void>|undefined;
export function prepararEscuta(){
 if(!pronta)pronta=sql.begin(async tx=>{
  await tx`SELECT pg_advisory_xact_lock(8036112802::bigint)`;
  await tx`CREATE TABLE IF NOT EXISTS public.espaco_escuta (
   id uuid PRIMARY KEY, texto text NOT NULL CHECK(char_length(texto) BETWEEN 1 AND 2000),
   origem text NOT NULL DEFAULT '/', criado_em timestamptz NOT NULL DEFAULT now(),
   assunto text NOT NULL DEFAULT '', analisado boolean NOT NULL DEFAULT false
  )`;
 }).then(()=>undefined).catch(e=>{pronta=undefined;throw e});
 return pronta;
}
export function origemEscuta(v:unknown):string {
 if(typeof v!=="string"||v.length>160)return "/";
 return /^\/(?:editoriais(?:\/[a-z0-9-]+)?|mentira(?:\/[a-z0-9-]+)?|politicos(?:\/[a-z0-9-]+){0,3})?$/i.test(v)?v:"/";
}
