import "server-only";
import { createPrivateKey, randomUUID } from "node:crypto";
import type { TransactionSql } from "postgres";
import * as webPush from "web-push";
import { sql } from "@/lib/interesses/db";
import { chavePush, prepararChavePush } from "@/lib/editoriais/push";
import { endpointAvisos, type AvisoPush, type InscricaoPush } from "./modelo";

let preparacao: Promise<void> | undefined;
export function prepararAvisos() {
  if (!preparacao) preparacao = (async () => {
    await prepararChavePush();
    await sql`CREATE TABLE IF NOT EXISTS public.fdp_avisos_inscricoes (
      id uuid PRIMARY KEY, endpoint text UNIQUE NOT NULL, p256dh text NOT NULL, auth text NOT NULL,
      autorizado_em timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS public.fdp_avisos_publicacoes (
      id text PRIMARY KEY, titulo text NOT NULL, url text NOT NULL, criado_em timestamptz NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS public.fdp_avisos_entregas (
      aviso_id text NOT NULL REFERENCES public.fdp_avisos_publicacoes(id) ON DELETE CASCADE,
      inscricao_id uuid NOT NULL REFERENCES public.fdp_avisos_inscricoes(id) ON DELETE CASCADE,
      estado text NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente','aceito','falhou')),
      tentativas integer NOT NULL DEFAULT 0, proxima_em timestamptz NOT NULL DEFAULT now(),
      reserva uuid, reserva_ate timestamptz, aceito_em timestamptz,
      PRIMARY KEY (aviso_id, inscricao_id)
    )`;
    await sql`CREATE INDEX IF NOT EXISTS fdp_avisos_pendentes_idx ON public.fdp_avisos_entregas(proxima_em) WHERE estado='pendente'`;
  })().catch(e => { preparacao = undefined; throw e; });
  return preparacao;
}

export async function consultarInscricao(i: InscricaoPush) {
  const rows = await sql`SELECT 1 FROM public.fdp_avisos_inscricoes
    WHERE endpoint=${i.endpoint} AND p256dh=${i.keys.p256dh} AND auth=${i.keys.auth} LIMIT 1`;
  return rows.length > 0;
}
export async function ativarInscricao(i: InscricaoPush) {
  const rows = await sql`INSERT INTO public.fdp_avisos_inscricoes(id,endpoint,p256dh,auth)
    VALUES(${randomUUID()}::uuid,${i.endpoint},${i.keys.p256dh},${i.keys.auth})
    ON CONFLICT(endpoint) DO UPDATE SET endpoint=EXCLUDED.endpoint
    WHERE fdp_avisos_inscricoes.auth=EXCLUDED.auth AND fdp_avisos_inscricoes.p256dh=EXCLUDED.p256dh RETURNING id`;
  return rows.length > 0;
}
export async function desativarInscricao(i: InscricaoPush) {
  await sql`DELETE FROM public.fdp_avisos_inscricoes
    WHERE endpoint=${i.endpoint} AND p256dh=${i.keys.p256dh} AND auth=${i.keys.auth}`;
}

// Chamada dentro da mesma transação que publica o conteúdo. Nenhum rascunho ou publicação antiga é enviado.
// O público do aviso é congelado no momento da publicação, e somente inscrições expressamente autorizadas entram na fila.
export async function registrarPublicacao(tx: TransactionSql, a: AvisoPush) {
  if (process.env.VERCEL_ENV !== "production" || a.tipo !== "publicacao") return;
  const nova = await tx`INSERT INTO public.fdp_avisos_publicacoes(id,titulo,url)
    VALUES (${a.id},${a.titulo},${a.url}) ON CONFLICT(id) DO NOTHING RETURNING id`;
  if (nova.length) await tx`INSERT INTO public.fdp_avisos_entregas(aviso_id,inscricao_id)
    SELECT ${a.id},id FROM public.fdp_avisos_inscricoes ON CONFLICT DO NOTHING`;
}

type Chave = Awaited<ReturnType<typeof chavePush>>;
export async function enviarAviso(i: InscricaoPush, a: AvisoPush, chave?: Chave): Promise<"aceito" | "expirado" | "repetir" | "falhou"> {
  if (process.env.VERCEL_ENV !== "production" || !endpointAvisos(i.endpoint)) return "falhou";
  try {
    const k = chave ?? await chavePush();
    const privada = createPrivateKey(k.privada).export({ format: "jwk" }).d;
    if (!privada) throw Error("Chave indisponível.");
    // A biblioteca cifra a mensagem conforme Web Push; o fetch não segue redirecionamentos.
    const req = webPush.generateRequestDetails(i, JSON.stringify(a), {
      TTL: 86400, urgency: "normal", contentEncoding: "aes128gcm",
      vapidDetails: { subject: "https://www.foradapauta.org", publicKey: k.publica, privateKey: privada }
    });
    const resposta = await fetch(i.endpoint, { method: "POST", headers: req.headers as Record<string, string>,
      body: req.body ? new Uint8Array(req.body) : undefined, redirect: "error", signal: AbortSignal.timeout(7000) });
    await resposta.body?.cancel().catch(() => {});
    if (resposta.ok) return "aceito";
    if (resposta.status === 404 || resposta.status === 410) return "expirado";
    if (resposta.status === 429 || resposta.status >= 500 || resposta.status === 401 || resposta.status === 403) return "repetir";
    return "falhou";
  } catch { return "repetir"; }
}

type Entrega = { aviso_id:string; inscricao_id:string; titulo:string; url:string; endpoint:string; p256dh:string; auth:string; tentativas:number };

// Reserva em lote para evitar envios concorrentes. Um timeout devolve a entrega à fila.
async function reservar(reserva: string) {
  return sql<Entrega[]>`WITH lote AS (
    SELECT d.aviso_id,d.inscricao_id FROM public.fdp_avisos_entregas d
    JOIN public.fdp_avisos_publicacoes p ON p.id=d.aviso_id
    WHERE d.estado='pendente' AND d.tentativas<5 AND d.proxima_em<=now()
      AND (d.reserva_ate IS NULL OR d.reserva_ate<now()) AND p.criado_em>now()-interval '3 days'
    ORDER BY d.proxima_em,d.aviso_id,d.inscricao_id LIMIT 20 FOR UPDATE OF d SKIP LOCKED
  ), reservado AS (
    UPDATE public.fdp_avisos_entregas d SET reserva=${reserva}::uuid,reserva_ate=now()+interval '2 minutes',tentativas=d.tentativas+1
    FROM lote WHERE (d.aviso_id,d.inscricao_id)=(lote.aviso_id,lote.inscricao_id)
    RETURNING d.aviso_id,d.inscricao_id,d.tentativas
  )
  SELECT r.*,p.titulo,p.url,s.endpoint,s.p256dh,s.auth FROM reservado r
    JOIN public.fdp_avisos_publicacoes p ON p.id=r.aviso_id
    JOIN public.fdp_avisos_inscricoes s ON s.id=r.inscricao_id`;
}

export async function processarAvisos() {
  if (process.env.VERCEL_ENV !== "production") return { aceitos:0, falhas:0, reagendados:0 };
  await prepararAvisos();
  const resultado = {aceitos:0,falhas:0,reagendados:0};
  const inicio = Date.now();
  await sql`UPDATE public.fdp_avisos_entregas d SET estado='falhou',reserva=NULL,reserva_ate=NULL
    FROM public.fdp_avisos_publicacoes p WHERE d.aviso_id=p.id AND d.estado='pendente'
    AND (d.reserva_ate IS NULL OR d.reserva_ate<now())
    AND (d.tentativas>=5 OR p.criado_em<=now()-interval '3 days')`;
  const chave = await chavePush();
  // Em uma execução, envia no máximo ~40s de lotes paralelos. O cron recupera o restante.
  while (Date.now()-inicio < 40000) {
    const reserva = randomUUID();
    const lote = await reservar(reserva);
    if (!lote.length) break;
    await Promise.allSettled(lote.map(async d => {
      const ativo = await sql`SELECT 1 FROM public.fdp_avisos_inscricoes WHERE id=${d.inscricao_id}::uuid AND endpoint=${d.endpoint}`;
      if (!ativo.length) return;
      const estado = await enviarAviso({endpoint:d.endpoint,keys:{p256dh:d.p256dh,auth:d.auth}}, {
        tipo:"publicacao",id:d.aviso_id,titulo:d.titulo,url:d.url
      },chave);
      if (estado === "expirado") {
        await sql`DELETE FROM public.fdp_avisos_inscricoes WHERE id=${d.inscricao_id}::uuid AND endpoint=${d.endpoint}`;
        resultado.falhas++; return;
      }
      const novo = estado==="aceito" ? "aceito" : estado==="repetir"&&d.tentativas<5 ? "pendente" : "falhou";
      const minutos = [5,30,120,360,720][Math.min(d.tentativas-1,4)];
      await sql`UPDATE public.fdp_avisos_entregas SET estado=${novo},
        proxima_em=now()+${minutos}::integer*interval '1 minute',reserva=NULL,reserva_ate=NULL,
        aceito_em=CASE WHEN ${novo}='aceito' THEN now() ELSE NULL END
        WHERE aviso_id=${d.aviso_id} AND inscricao_id=${d.inscricao_id}::uuid AND reserva=${reserva}::uuid`;
      if(novo==="aceito") resultado.aceitos++;
      else if(novo==="pendente") resultado.reagendados++;
      else resultado.falhas++;
    }));
  }
  return resultado;
}
export async function resumoAvisos() {
  await prepararAvisos();
  const [r] = await sql<{inscritos:number;pendentes:number;aceitos:number;falhas:number}[]>`
    SELECT (SELECT count(*)::integer FROM public.fdp_avisos_inscricoes) AS inscritos,
      count(*) FILTER (WHERE estado='pendente')::integer AS pendentes,
      count(*) FILTER (WHERE estado='aceito')::integer AS aceitos,
      count(*) FILTER (WHERE estado='falhou')::integer AS falhas FROM public.fdp_avisos_entregas`;
  return r;
}
