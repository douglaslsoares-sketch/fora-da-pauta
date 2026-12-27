import "server-only";
import { candidaturasPorId } from "@/lib/eleicoes/acompanhamento-politico";
import { urlArtigoPermitida } from "@/lib/eleicoes/evidencia-atividade";
import { PREFIXO_GDELT, urlReferenciaWebParaPublicacao } from "./referencia-web";
import { impedimentoPublicacao, validarComandoPublicacao, validarRascunhoAtividade, NATUREZAS_APURACAO, type ComandoPublicacao, type EstadoPublicacaoAtividade, type NaturezaApuracao } from "./rascunho-atividade-modelo";

export type RegistroEditorialPublico = {
  chave:string; data:string; categoria:string; titulo:string; resumo:string;
  fontes:{titulo:string;url:string}[];
  detalhes:{titulo:string;texto:string}[];
};

export async function alterarPublicacaoAtividade(comando:ComandoPublicacao) {
  if(process.env.VERCEL_ENV!=="production") throw new Error("Somente em produção.");
  const c=validarComandoPublicacao(comando);
  if(!c) return {estado:"invalida" as const,erro:"Comando inválido."};
  const {sql}=await import("@/lib/interesses/db");
  return sql.begin(async tx=>{
    const trava=await tx`SELECT pg_try_advisory_xact_lock(713028, 20261217) AS adquirida`;
    if(!trava[0]?.adquirida) return {estado:"ocupada" as const,erro:"Outra operação está em andamento. Tente novamente."};
    const existe=await tx`SELECT to_regclass('public.politicos_publicacoes_atividade') IS NOT NULL AS publicada,
      to_regclass('public.politicos_rascunhos_atividade') IS NOT NULL AS rascunho`;
    if(c.acao==="retirar") {
      if(!existe[0]?.publicada) return {estado:"invalida" as const,erro:"Não há publicação para retirar."};
      const linhas=await tx`UPDATE public.politicos_publicacoes_atividade SET retirada_em=now()
        WHERE chave=${c.chave}::text AND retirada_em IS NULL AND date_trunc('milliseconds',publicada_em)=${c.versao}::text::timestamptz
        RETURNING chave`;
      return linhas.length?{estado:"retirada" as const}:{estado:"invalida" as const,erro:"A publicação mudou. Atualize a fila."};
    }
    if(!existe[0]?.rascunho) return {estado:"invalida" as const,erro:"Salve o rascunho revisado antes de publicar."};
    const linhas=await tx`SELECT d.chave,d.titulo,d.resumo,d.data_fato::text AS data_fato,d.natureza,d.notas,
      d.identidade_conferida,d.fonte_conferida,d.data_conferida,d.contexto_conferido,d.atualizado_em,
      r.candidatura_id,r.fonte,r.fonte_url,r.titulo AS titulo_fonte,t.mandato,t.ambiente,t.revisada_em
      FROM public.politicos_rascunhos_atividade d
      JOIN public.politicos_referencias_pesquisa r ON r.chave=d.chave
      JOIN public.politicos_triagem_pesquisa t ON t.chave=d.chave
      WHERE d.chave=${c.chave}::text AND t.situacao='selecionada'`;
    const r=linhas[0];
    if(!r||new Date(r.atualizado_em).toISOString()!==c.versao) return {estado:"invalida" as const,erro:"O rascunho mudou ou não está selecionado; atualize a fila."};
    if(new Date(r.revisada_em).getTime()>new Date(r.atualizado_em).getTime()) return {estado:"invalida" as const,erro:"O contexto foi alterado depois do rascunho. Revise e salve novamente."};
    const v=validarRascunhoAtividade({chave:r.chave,titulo:r.titulo,resumo:r.resumo,dataFato:r.data_fato,natureza:r.natureza,notas:r.notas,
      identidadeConferida:r.identidade_conferida,fonteConferida:r.fonte_conferida,dataConferida:r.data_conferida,contextoConferido:r.contexto_conferido});
    if(!v) return {estado:"invalida" as const,erro:"O rascunho salvo está incompleto."};
    const impedimento=impedimentoPublicacao(v);
    if(impedimento) return {estado:"invalida" as const,erro:impedimento};
    const url=urlArtigoPermitida(r.fonte_url,r.fonte)??urlReferenciaWebParaPublicacao(r.fonte_url,r.fonte);
    if(!url||!candidaturasPorId.has(r.candidatura_id)) return {estado:"invalida" as const,erro:"A pessoa ou a fonte original não pôde ser vinculada com segurança."};
    // A cronologia lê SOMENTE esta cópia pública. Notas e verificações internas
    // não são copiadas. Salvar/alterar rascunhos não modifica o registro público.
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_publicacoes_atividade (
      chave text PRIMARY KEY REFERENCES public.politicos_referencias_pesquisa(chave),
      candidatura_id text NOT NULL,titulo text NOT NULL,resumo text NOT NULL,data_fato date NOT NULL,
      natureza text NOT NULL CHECK(natureza IN ('fato-documentado','declaracao-publica','resposta','decisao','outro')),
      fonte text NOT NULL,titulo_fonte text NOT NULL,fonte_url text NOT NULL,
      mandato text NOT NULL CHECK(mandato IN ('nao-confirmado','em-exercicio','sem-mandato')),
      ambiente text NOT NULL CHECK(ambiente IN ('nao-confirmado','institucional','externo')),
      versao_rascunho timestamptz NOT NULL,publicada_em timestamptz NOT NULL DEFAULT now(),retirada_em timestamptz
    )`;
    await tx`CREATE INDEX IF NOT EXISTS politicos_publicacoes_atividade_visiveis_idx ON public.politicos_publicacoes_atividade(candidatura_id,data_fato DESC) WHERE retirada_em IS NULL`;
    const publica=await tx`INSERT INTO public.politicos_publicacoes_atividade
      (chave,candidatura_id,titulo,resumo,data_fato,natureza,fonte,titulo_fonte,fonte_url,mandato,ambiente,versao_rascunho)
      VALUES (${v.chave}::text,${r.candidatura_id}::text,${v.titulo}::text,${v.resumo}::text,${v.dataFato}::text::date,${v.natureza}::text,
        ${r.fonte}::text,${r.titulo_fonte}::text,${url}::text,${r.mandato}::text,${r.ambiente}::text,${c.versao}::text::timestamptz)
      ON CONFLICT(chave) DO UPDATE SET titulo=EXCLUDED.titulo,resumo=EXCLUDED.resumo,data_fato=EXCLUDED.data_fato,
        natureza=EXCLUDED.natureza,fonte=EXCLUDED.fonte,titulo_fonte=EXCLUDED.titulo_fonte,fonte_url=EXCLUDED.fonte_url,
        mandato=EXCLUDED.mandato,ambiente=EXCLUDED.ambiente,versao_rascunho=EXCLUDED.versao_rascunho,publicada_em=now(),retirada_em=NULL
      WHERE politicos_publicacoes_atividade.retirada_em IS NOT NULL OR politicos_publicacoes_atividade.versao_rascunho<>EXCLUDED.versao_rascunho
      RETURNING chave`;
    return {estado:publica.length?"publicada" as const:"ja-publicada" as const};
  });
}

export async function consultarEstadoPublicacoes(chaves:string[]):Promise<Record<string,EstadoPublicacaoAtividade>> {
  if(!chaves.length||process.env.VERCEL_ENV!=="production") return {};
  const {sql}=await import("@/lib/interesses/db");
  const existe=await sql`SELECT to_regclass('public.politicos_publicacoes_atividade') IS NOT NULL AS existe`;
  if(!existe[0]?.existe) return {};
  const linhas=await sql`SELECT chave,candidatura_id,publicada_em,retirada_em,versao_rascunho FROM public.politicos_publicacoes_atividade
    WHERE chave IN (SELECT jsonb_array_elements_text(${JSON.stringify(chaves)}::text::jsonb))`;
  return Object.fromEntries(linhas.map(r=>[String(r.chave),{candidaturaId:String(r.candidatura_id),publicadaEm:new Date(r.publicada_em).toISOString(),
    retiradaEm:r.retirada_em?new Date(r.retirada_em).toISOString():null,versaoRascunho:new Date(r.versao_rascunho).toISOString()}]));
}

const mandatos:Record<string,string>={"nao-confirmado":"Não confirmado","em-exercicio":"Em exercício","sem-mandato":"Sem mandato"};
const ambientes:Record<string,string>={"nao-confirmado":"Não confirmado","institucional":"Institucional","externo":"Externo ao ambiente institucional"};

export async function consultarCronologiaEditorial(id:string):Promise<RegistroEditorialPublico[]> {
  if(process.env.VERCEL_ENV!=="production"||!/^\d{8,20}$/.test(id)) return [];
  const {sql}=await import("@/lib/interesses/db");
  const existe=await sql`SELECT to_regclass('public.politicos_publicacoes_atividade') IS NOT NULL AS existe`;
  if(!existe[0]?.existe) return [];
  const linhas=await sql`SELECT chave,titulo,resumo,data_fato::text AS data_fato,natureza,fonte,titulo_fonte,fonte_url,mandato,ambiente
    FROM public.politicos_publicacoes_atividade WHERE candidatura_id=${id}::text AND retirada_em IS NULL ORDER BY data_fato DESC,chave`;
  return linhas.map(r=>({chave:"editorial-"+r.chave,data:r.data_fato,categoria:NATUREZAS_APURACAO[r.natureza as NaturezaApuracao]??"Registro público",
    titulo:r.titulo,resumo:r.resumo,fontes:[{titulo:r.fonte+" — "+r.titulo_fonte,url:r.fonte_url},...(String(r.fonte).startsWith(PREFIXO_GDELT)?[{titulo:"Índice de descoberta: Projeto GDELT (não é a fonte do fato)",url:"https://www.gdeltproject.org/"}]:[])],
    detalhes:[{titulo:"Mandato na data do fato",texto:mandatos[r.mandato]??"Não confirmado"},{titulo:"Ambiente da atividade",texto:ambientes[r.ambiente]??"Não confirmado"}]}));
}
