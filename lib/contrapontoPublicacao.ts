import {sql} from "@/lib/interesses/db";
export const partesContraponto=[["declaracao","O que foi declarado"],["documento","O que dizem os documentos"],["contraponto","O contraponto"],["conclusao","Conclusão"]] as const;
export type TextoContraponto={id:string;titulo:string;principal?:string|null;declaracao:string;documento:string;contraponto:string;conclusao:string;fontes:string};
export type Publicado=TextoContraponto&{publicado_em:string};
export async function prepararPublicacaoContraponto(){
 await sql`CREATE TABLE IF NOT EXISTS public.admin_contraponto_audio(contraponto_id uuid PRIMARY KEY REFERENCES public.admin_contrapontos(id),audio bytea NOT NULL,texto_hash text NOT NULL,gerado_em timestamptz NOT NULL DEFAULT now())`;
 await sql`CREATE TABLE IF NOT EXISTS public.contrapontos_publicados(id uuid PRIMARY KEY REFERENCES public.admin_contrapontos(id),titulo text NOT NULL,declaracao text NOT NULL,documento text NOT NULL,contraponto text NOT NULL,conclusao text NOT NULL,fontes text NOT NULL,audio bytea NOT NULL,principal text NOT NULL DEFAULT '',publicado_em timestamptz NOT NULL DEFAULT now())`;
 await sql`CREATE TABLE IF NOT EXISTS public.admin_contraponto_audio_partes(contraponto_id uuid NOT NULL REFERENCES public.admin_contrapontos(id),parte text NOT NULL CHECK(parte IN ('declaracao','documento')),audio bytea NOT NULL,texto_hash text NOT NULL,gerado_em timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(contraponto_id,parte))`;
 await sql`ALTER TABLE public.contrapontos_publicados ADD COLUMN IF NOT EXISTS principal text NOT NULL DEFAULT ''`;
}
export async function listarContrapontos(){
 try{return await sql<{id:string;titulo:string;publicado_em:string}[]>`SELECT id::text,titulo,publicado_em::text FROM public.contrapontos_publicados WHERE length(trim(principal))>0 ORDER BY publicado_em DESC,id DESC`;}
 catch(e){if((e as {code?:string}).code==="42P01"||(e as {code?:string}).code==="42703")return [];throw e;}
}
export async function buscarContraponto(id:string){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return null;
 try{const [p]=await sql<Publicado[]>`SELECT id::text,titulo,principal,declaracao,documento,contraponto,conclusao,fontes,publicado_em::text FROM public.contrapontos_publicados WHERE id=${id}::uuid AND length(trim(principal))>0`;return p??null;}
 catch(e){if((e as {code?:string}).code==="42P01"||(e as {code?:string}).code==="42703")return null;throw e;}
}
