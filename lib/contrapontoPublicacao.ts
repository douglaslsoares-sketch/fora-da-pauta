import {sql} from "@/lib/interesses/db";
export const partesContraponto=[["declaracao","O que foi declarado"],["documento","O que dizem os documentos"],["contraponto","O contraponto"],["conclusao","Conclusão"]] as const;
export type TextoContraponto={id:string;titulo:string;principal?:string;declaracao:string;documento:string;contraponto:string;conclusao:string;fontes:string};
export type Publicado=TextoContraponto&{publicado_em:string};
export async function prepararPublicacaoContraponto(){
 await sql`CREATE TABLE IF NOT EXISTS public.admin_contraponto_audio(contraponto_id uuid PRIMARY KEY REFERENCES public.admin_contrapontos(id),audio bytea NOT NULL,texto_hash text NOT NULL,gerado_em timestamptz NOT NULL DEFAULT now())`;
 await sql`CREATE TABLE IF NOT EXISTS public.contrapontos_publicados(id uuid PRIMARY KEY REFERENCES public.admin_contrapontos(id),titulo text NOT NULL,declaracao text NOT NULL,documento text NOT NULL,contraponto text NOT NULL,conclusao text NOT NULL,fontes text NOT NULL,audio bytea NOT NULL,publicado_em timestamptz NOT NULL DEFAULT now())`;
}
export async function listarContrapontos(){
 try{return await sql<{id:string;titulo:string;publicado_em:string}[]>`SELECT id::text,titulo,publicado_em::text FROM public.contrapontos_publicados ORDER BY publicado_em DESC,id DESC`;}
 catch(e){if((e as {code?:string}).code==="42P01")return [];throw e;}
}
export async function buscarContraponto(id:string){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return null;
 try{const [p]=await sql<Publicado[]>`SELECT id::text,titulo,declaracao,documento,contraponto,conclusao,fontes,publicado_em::text FROM public.contrapontos_publicados WHERE id=${id}::uuid`;return p??null;}
 catch(e){if((e as {code?:string}).code==="42P01")return null;throw e;}
}
