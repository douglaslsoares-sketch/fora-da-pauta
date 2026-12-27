import "server-only";
import { createHash } from "node:crypto";
import { candidaturasPorId, idsEleitosEm2026 } from "@/lib/eleicoes/acompanhamento-politico";
import { prepararPendencias } from "./pesquisa-publica";
import { extrairReferenciasBuscaWeb, selecionarRodizio } from "./referencia-web";

const CHAVE_LIMITE="POLITICOS_BUSCA_WEB_LIMITE_DIARIO";
const modelo="gpt-6-luna";
const paralelas=5;

export function limiteBuscaWebPoliticos(valor=process.env[CHAVE_LIMITE]):number {
  return valor&&/^(?:[1-9]|10)$/.test(valor)?Number(valor):0;
}

type Pessoa={id:string;nomeUrna:string;nomeCompleto:string;uf:string;cargo:string};

async function buscarNome(pessoa:Pessoa, chave:string, fetcher:typeof fetch=fetch) {
  const resposta=await fetcher("https://api.openai.com/v1/responses",{
    method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(18000),
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+chave},
    body:JSON.stringify({
      model:modelo,store:false,reasoning:{effort:"low"},max_output_tokens:1600,max_tool_calls:1,
      tools:[{type:"web_search",search_context_size:"low"}],tool_choice:"required",
      instructions:"Descubra referências públicas na internet para pesquisa documental de atuação política. Busque o nome de urna ou nome completo; não restrinja a portais ou redes. Priorize ocorrências recentes de interesse público, atos oficiais, votos, declarações, entrevistas, pronunciamentos, decisões, respostas e informações relevantes sobre integridade pública. Distinga homônimos pelo contexto eleitoral informado. Cite apenas páginas que a busca realmente encontrou. Exclua informações privadas ou irrelevantes; não deduza fatos nem faça juízo sobre a pessoa. Liste até 8 referências breves com citações; se não houver evidência, não invente.",
      input:JSON.stringify({nomePublico:pessoa.nomeUrna,nomeCompleto:pessoa.nomeCompleto,uf:pessoa.uf,cargoEleitoral:pessoa.cargo})
    })
  });
  if(!resposta.ok)throw new Error("Busca indisponível");
  return extrairReferenciasBuscaWeb(await resposta.json());
}

// Só cron autenticado em produção. A reserva é persistente e anterior a
// qualquer chamada cobrada; reexecuções e falhas não multiplicam o teto diário.
export async function executarBuscaWebPoliticos() {
  if(process.env.VERCEL_ENV!=="production")return {estado:"preview",tentativas:0,novas:0};
  const limite=limiteBuscaWebPoliticos();
  if(!limite)return {estado:"desabilitada",tentativas:0,novas:0};
  const chave=process.env.OPENAI_API_KEY;
  if(!chave)return {estado:"sem-integracao",tentativas:0,novas:0};
  const {sql}=await import("@/lib/interesses/db");
  const reserva=await sql.begin(async tx=>{
    // Bloqueio específico para a reserva de consumo diário de busca web.
    const trava=await tx`SELECT pg_try_advisory_xact_lock(713028,20261227) AS adquirida`;
    if(!trava[0]?.adquirida)return {estado:"ocupada",ids:[] as string[]};
    const existe=await tx`SELECT to_regclass('public.politicos_referencias_pesquisa') IS NOT NULL AS acervo`;
    if(!existe[0]?.acervo)return {estado:"acervo-ainda-nao-iniciado",ids:[] as string[]};
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_busca_web_progresso (
      candidatura_id text PRIMARY KEY, tentada_em timestamptz NOT NULL, consultada_em timestamptz,
      estado text NOT NULL CHECK(estado IN ('reservada','consultada','erro')),
      referencias integer NOT NULL DEFAULT 0, novas integer NOT NULL DEFAULT 0
    )`;
    const progresso=await tx`SELECT candidatura_id, extract(epoch FROM tentada_em) AS tentativa,
      (tentada_em>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') AS hoje
      FROM public.politicos_busca_web_progresso`;
    const hoje=progresso.filter(p=>p.hoje===true).length;
    if(hoje>=limite)return {estado:"limite-diario",ids:[] as string[]};
    const porPessoa=new Map(progresso.map(p=>[String(p.candidatura_id),p]));
    const pessoas=Array.from(candidaturasPorId.values(),p=>{
      const anterior=porPessoa.get(p.id);
      return {id:p.id,eleita:idsEleitosEm2026.has(p.id),tentadaEm:Number(anterior?.tentativa??0),
        ordem:createHash("sha256").update(p.id).digest("hex"),tentadaHoje:anterior?.hoje===true};
    });
    const ids=selecionarRodizio(pessoas,limite-hoje);
    if(!ids.length)return {estado:"sem-pessoas-elegiveis",ids};
    await tx`INSERT INTO public.politicos_busca_web_progresso (candidatura_id,tentada_em,estado)
      SELECT id,now(),'reservada' FROM jsonb_array_elements_text(${JSON.stringify(ids)}::text::jsonb) AS ids(id)
      ON CONFLICT(candidatura_id) DO UPDATE SET tentada_em=now(),estado='reservada',referencias=0,novas=0`;
    return {estado:"reservada",ids};
  });
  if(!reserva.ids.length)return {estado:reserva.estado,tentativas:0,novas:0};
  let consultadas=0,falhas=0,novas=0;
  for(let i=0;i<reserva.ids.length;i+=paralelas) {
    const lote=reserva.ids.slice(i,i+paralelas);
    const resultados=await Promise.all(lote.map(async id=>{
      const pessoa=candidaturasPorId.get(id);
      if(!pessoa)return {id,ok:false as const,refs:[]};
      try{return {id,ok:true as const,refs:await buscarNome(pessoa,chave)};}
      catch{return {id,ok:false as const,refs:[]};}
    }));
    for(const resultado of resultados) {
      try {
        const inseridas=await sql.begin(async tx=>{
          if(!resultado.ok) {
            await tx`UPDATE public.politicos_busca_web_progresso SET estado='erro' WHERE candidatura_id=${resultado.id}::text`;
            return 0;
          }
          const agora=new Date().toISOString();
          const registros=resultado.refs.flatMap(ref=>{
            const [pendencia]=prepararPendencias([{pessoaId:resultado.id,fonteUrl:ref.url,titulo:ref.titulo,localizadaEm:agora}]);
            return pendencia?[{chave:createHash("sha256").update(pendencia.chave).digest("hex"),candidatura_id:resultado.id,
              fonte_url:pendencia.descoberta.fonteUrl,titulo:pendencia.descoberta.titulo,fonte:ref.fonte,
              localizada_em:agora,eleito_2026:idsEleitosEm2026.has(resultado.id)}]:[];
          });
          // Links e títulos apenas. Data do fato/publicação permanecem desconhecidas
          // até revisão; não armazenar conteúdo gerado nem atribuir conduta.
          const linhas=registros.length?await tx`INSERT INTO public.politicos_referencias_pesquisa
            (chave,candidatura_id,fonte_url,titulo,fonte,localizada_em,eleito_2026)
            SELECT chave,candidatura_id,fonte_url,titulo,fonte,localizada_em,eleito_2026 FROM
            jsonb_to_recordset(${JSON.stringify(registros)}::text::jsonb) AS r(chave text,candidatura_id text,fonte_url text,titulo text,fonte text,localizada_em timestamptz,eleito_2026 boolean)
            WHERE true ON CONFLICT(chave) DO NOTHING RETURNING chave`:[];
          await tx`UPDATE public.politicos_busca_web_progresso SET estado='consultada',consultada_em=now(),
            referencias=${registros.length}::integer,novas=${linhas.length}::integer WHERE candidatura_id=${resultado.id}::text`;
          return linhas.length;
        });
        novas+=inseridas;
        if(resultado.ok)consultadas++;else falhas++;
      }catch{falhas++;console.warn("Não foi possível registrar referências da busca por nome.");}
    }
  }
  return {estado:"concluida",tentativas:reserva.ids.length,consultadas,falhas,novas};
}
