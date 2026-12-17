import "server-only";
import { createHash } from "node:crypto";
import { candidaturasPorId, idsEleitosEm2026 } from "@/lib/eleicoes/acompanhamento-politico";
import { localizarPublicacoes } from "@/lib/eleicoes/localizar-publicacoes";
import { consultarRss, FONTES_AUTOMATICAS } from "@/lib/eleicoes/rss-piloto";

type ResultadoFonte = { nome: string; estado: "consultada" | "erro" | "limite"; publicacoes: number; referencias: number };
type Registro = { chave: string; candidatura_id: string; fonte_url: string; titulo: string; fonte: string; publicada_em: string | null; localizada_em: string; eleito_2026: boolean };
const LIMITE_REFERENCIAS = 1000;
const pessoas = Array.from(candidaturasPorId.values(), p => ({id: p.id, nomeCompleto: p.nomeCompleto, nomePublico: p.nomeUrna}));

// Independente da cronologia publicada. Nenhuma coleta confirma identidade ou conduta.
export async function executarColetaPublica() {
  if (process.env.VERCEL_ENV !== "production") throw new Error("A coleta persistente está disponível somente em produção.");
  const { sql } = await import("@/lib/interesses/db");
  return sql.begin(async tx => {
    const trava = await tx`SELECT pg_try_advisory_xact_lock(713028, 20261217) AS adquirida`;
    if (!trava[0]?.adquirida) return { estado: "em-andamento" as const };
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_referencias_pesquisa (
      chave text PRIMARY KEY, candidatura_id text NOT NULL, fonte_url text NOT NULL,
      titulo text NOT NULL, fonte text NOT NULL, publicada_em timestamptz,
      localizada_em timestamptz NOT NULL, eleito_2026 boolean NOT NULL,
      estado text NOT NULL DEFAULT 'aguardando-revisao' CHECK (estado IN ('aguardando-revisao','descartada'))
    )`;
    await tx`CREATE INDEX IF NOT EXISTS politicos_referencias_pesquisa_fila_idx
      ON public.politicos_referencias_pesquisa (eleito_2026 DESC, localizada_em DESC, chave)
      WHERE estado = 'aguardando-revisao'`;
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_coleta_execucoes (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, iniciada_em timestamptz NOT NULL,
      concluida_em timestamptz NOT NULL, pessoas integer NOT NULL, eleitos integer NOT NULL,
      fontes jsonb NOT NULL, novas integer NOT NULL
    )`;
    const iniciada = new Date().toISOString();
    const resultados = await Promise.all(FONTES_AUTOMATICAS.map(async fonte => {
      const estado: ResultadoFonte = {nome: fonte.nome, estado: "consultada", publicacoes: 0, referencias: 0};
      const registros: Registro[] = [];
      try {
        const publicacoes = await consultarRss(fonte.url);
        estado.publicacoes = publicacoes.length;
        const validas = publicacoes.filter(p => {
          try {
            const u = new URL(p.url);
            return u.protocol === "https:" && u.hostname === new URL(fonte.url).hostname &&
              !u.username && !u.password && !u.port && p.url.length <= 2000;
          } catch { return false; }
        });
        const pendencias = localizarPublicacoes(pessoas, validas, iniciada);
        estado.referencias = pendencias.length;
        if (pendencias.length > LIMITE_REFERENCIAS) {
          estado.estado = "limite";
          return {estado, registros};
        }
        for (const {chave, descoberta: d} of pendencias) {
          registros.push({
            chave: createHash("sha256").update(chave).digest("hex"), candidatura_id: d.pessoaId,
            fonte_url: d.fonteUrl, titulo: d.titulo.slice(0,400), fonte: fonte.nome,
            publicada_em: d.publicadaEm ?? null, localizada_em: d.localizadaEm,
            eleito_2026: idsEleitosEm2026.has(d.pessoaId),
          });
        }
      } catch {
        estado.estado = "erro";
      }
      return {estado, registros};
    }));
    const registros = resultados.flatMap(r => r.registros);
    let novas = 0;
    if (registros.length) {
      const inseridas = await tx`INSERT INTO public.politicos_referencias_pesquisa
        (chave, candidatura_id, fonte_url, titulo, fonte, publicada_em, localizada_em, eleito_2026)
        SELECT chave, candidatura_id, fonte_url, titulo, fonte, publicada_em, localizada_em, eleito_2026
        FROM jsonb_to_recordset(${JSON.stringify(registros)}::jsonb)
        AS r(chave text,candidatura_id text,fonte_url text,titulo text,fonte text,publicada_em timestamptz,localizada_em timestamptz,eleito_2026 boolean)
        ON CONFLICT (chave) DO NOTHING RETURNING chave`;
      novas = inseridas.length;
    }
    const fontes = resultados.map(r => r.estado);
    const concluida = new Date().toISOString();
    await tx`INSERT INTO public.politicos_coleta_execucoes
      (iniciada_em, concluida_em, pessoas, eleitos, fontes, novas)
      VALUES (${iniciada}, ${concluida}, ${pessoas.length}, ${idsEleitosEm2026.size}, ${JSON.stringify(fontes)}::jsonb, ${novas})`;
    return {estado: "concluida" as const, fontes, novas, pessoas: pessoas.length, eleitos: idsEleitosEm2026.size, concluida_em: concluida};
  });
}

export async function consultarFilaPublica(pagina: number) {
  if (process.env.VERCEL_ENV !== "production") return {estado: "preview", referencias: [], total: 0, ultima: null};
  const { sql } = await import("@/lib/interesses/db");
  try {
    const [ultima, total, referencias] = await Promise.all([
      sql`SELECT concluida_em, pessoas, eleitos, fontes, novas FROM public.politicos_coleta_execucoes ORDER BY id DESC LIMIT 1`,
      sql`SELECT count(*)::integer AS total FROM public.politicos_referencias_pesquisa WHERE estado = 'aguardando-revisao'`,
      sql`SELECT chave, candidatura_id, fonte_url, titulo, fonte, publicada_em, localizada_em, eleito_2026
        FROM public.politicos_referencias_pesquisa WHERE estado = 'aguardando-revisao'
        ORDER BY eleito_2026 DESC, localizada_em DESC, chave LIMIT 30 OFFSET ${pagina * 30}`,
    ]);
    return {estado: "disponivel", ultima: ultima[0] ?? null, total: total[0]?.total ?? 0,
      referencias: referencias.map(r => ({...r, nome: candidaturasPorId.get(r.candidatura_id)?.nomeUrna ?? r.candidatura_id}))};
  } catch (erro) {
    if ((erro as {code?: string})?.code === "42P01") return {estado: "ainda-nao-iniciada", referencias: [], total: 0, ultima: null};
    throw erro;
  }
}
