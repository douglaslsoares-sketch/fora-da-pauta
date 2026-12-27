import "server-only";
import { createHash } from "node:crypto";
import { candidaturasPorId, idsEleitosEm2026 } from "@/lib/eleicoes/acompanhamento-politico";
import { selecionarRodizio } from "./referencia-web";
import { consultarGdelt, localizarReferenciasGdelt, TAMANHO_LOTE_GDELT, FalhaGdelt } from "./gdelt-politicos-modelo";

const LOTES=3;
const INTERVALO_MS=6000;
const LIMITE_PESSOAS=TAMANHO_LOTE_GDELT*LOTES;

// Índice GDELT público. Não acessa API paga nem utiliza OPENAI_API_KEY.
// Todos os resultados são referências privadas aguardando revisão.
export async function executarVarreduraGdelt() {
  if(process.env.VERCEL_ENV!=="production")return {estado:"preview",consultas:0,novas:0};
  const {sql}=await import("@/lib/interesses/db");
  const reserva=await sql.begin(async tx=>{
    const trava=await tx`SELECT pg_try_advisory_xact_lock(713028,20261228) AS adquirida`;
    if(!trava[0]?.adquirida)return {estado:"ocupada",ids:[] as string[],dia:null as string|null};
    const existe=await tx`SELECT to_regclass('public.politicos_referencias_pesquisa') IS NOT NULL AS acervo`;
    if(!existe[0]?.acervo)return {estado:"acervo-ainda-nao-iniciado",ids:[] as string[],dia:null as string|null};
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_gdelt_execucoes (
      dia date PRIMARY KEY,iniciada_em timestamptz NOT NULL DEFAULT now(),concluida_em timestamptz,
      estado text NOT NULL,consultas integer NOT NULL DEFAULT 0,pessoas integer NOT NULL DEFAULT 0,
      artigos integer NOT NULL DEFAULT 0,referencias integer NOT NULL DEFAULT 0,novas integer NOT NULL DEFAULT 0
    )`;
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_gdelt_progresso (
      candidatura_id text PRIMARY KEY,tentada_em timestamptz NOT NULL,consultada_em timestamptz
    )`;
    // Claim de uma execução por dia, inclusive após timeout/falha. Não
    // multiplicar chamadas ao serviço gratuito por reexecuções da plataforma.
    const dia=await tx`INSERT INTO public.politicos_gdelt_execucoes(dia,estado)
      VALUES ((now() AT TIME ZONE 'UTC')::date,'em-andamento')
      ON CONFLICT(dia) DO NOTHING RETURNING dia::text AS dia`;
    if(!dia.length)return {estado:"ja-executada",ids:[] as string[],dia:null as string|null};
    const progresso=await tx`SELECT candidatura_id,extract(epoch FROM tentada_em) AS tentativa
      FROM public.politicos_gdelt_progresso`;
    const porPessoa=new Map(progresso.map(p=>[String(p.candidatura_id),Number(p.tentativa)]));
    const pessoas=Array.from(candidaturasPorId.values(),p=>({id:p.id,eleita:idsEleitosEm2026.has(p.id),
      tentadaEm:porPessoa.get(p.id)??0,ordem:createHash("sha256").update(p.id).digest("hex"),tentadaHoje:false}));
    const ids=new Set<string>();
    while(ids.size<LIMITE_PESSOAS){
      const lote=selecionarRodizio(pessoas.map(p=>({...p,tentadaHoje:ids.has(p.id)})),Math.min(10,LIMITE_PESSOAS-ids.size));
      if(!lote.length)break;for(const id of lote)ids.add(id);
    }
    return {estado:"reservada",ids:[...ids],dia:String(dia[0].dia)};
  });
  if(!reserva.dia)return {estado:reserva.estado,consultas:0,novas:0};
  let consultas=0,consultadas=0,artigos=0,referencias=0,novas=0,estado="concluida",ultimaConsulta=0;
  for(let i=0;i<reserva.ids.length;i+=TAMANHO_LOTE_GDELT) {
    const ids=reserva.ids.slice(i,i+TAMANHO_LOTE_GDELT);
    const pessoas=ids.flatMap(id=>{const p=candidaturasPorId.get(id);return p?[{id:p.id,nomeCompleto:p.nomeCompleto,nomePublico:p.nomeUrna}]:[];});
    if(!pessoas.length)continue;
    const espera=Math.max(0,INTERVALO_MS-(Date.now()-ultimaConsulta));
    if(espera)await new Promise(resolve=>setTimeout(resolve,espera));
    // Marcar somente pessoas cuja consulta será executada, não todo o lote
    // reservado, pois o serviço pode pedir um intervalo maior (429).
    await sql`INSERT INTO public.politicos_gdelt_progresso(candidatura_id,tentada_em)
      SELECT id,now() FROM jsonb_array_elements_text(${JSON.stringify(pessoas.map(p=>p.id))}::text::jsonb) AS ids(id)
      ON CONFLICT(candidatura_id) DO UPDATE SET tentada_em=now()`;
    ultimaConsulta=Date.now();consultas++;
    try {
      const resultados=await consultarGdelt(pessoas);
      const agora=new Date().toISOString();
      const pendencias=localizarReferenciasGdelt(pessoas,resultados,agora);
      const registros=pendencias.map(p=>({
        chave:createHash("sha256").update(p.chave).digest("hex"),candidatura_id:p.descoberta.pessoaId,
        fonte_url:p.descoberta.fonteUrl,titulo:p.descoberta.titulo,fonte:p.fonte,
        localizada_em:agora,eleito_2026:idsEleitosEm2026.has(p.descoberta.pessoaId)
      }));
      const inseridas=await sql.begin(async tx=>{
        const linhas=registros.length?await tx`INSERT INTO public.politicos_referencias_pesquisa
          (chave,candidatura_id,fonte_url,titulo,fonte,localizada_em,eleito_2026)
          SELECT chave,candidatura_id,fonte_url,titulo,fonte,localizada_em,eleito_2026 FROM
          jsonb_to_recordset(${JSON.stringify(registros)}::text::jsonb) AS r(chave text,candidatura_id text,fonte_url text,titulo text,fonte text,localizada_em timestamptz,eleito_2026 boolean)
          WHERE true ON CONFLICT(chave) DO NOTHING RETURNING chave`:[];
        await tx`UPDATE public.politicos_gdelt_progresso SET consultada_em=now()
          WHERE candidatura_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(pessoas.map(p=>p.id))}::text::jsonb))`;
        return linhas.length;
      });
      consultadas+=pessoas.length;artigos+=resultados.length;referencias+=registros.length;novas+=inseridas;
    }catch(erro){
      // Interromper o ciclo após falha ou 429. A consulta só é retomada
      // em outro dia, sem martelar o serviço ou converter falha em zero resultados.
      estado=erro instanceof FalhaGdelt?erro.motivo:"erro";break;
    }
  }
  await sql`UPDATE public.politicos_gdelt_execucoes SET estado=${estado}::text,concluida_em=now(),
    consultas=${consultas}::integer,pessoas=${consultadas}::integer,artigos=${artigos}::integer,
    referencias=${referencias}::integer,novas=${novas}::integer WHERE dia=${reserva.dia}::text::date`;
  return {estado,consultas,pessoas:consultadas,artigos,referencias,novas};
}
