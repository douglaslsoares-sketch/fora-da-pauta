import "server-only";
import { localizarPublicacoes, type PessoaParaPesquisa } from "./localizar-publicacoes";
import { consultarRss, FONTES_AUTOMATICAS, urlPublicacaoDaFonte } from "./rss-piloto";
import { prepararPendencias, type PendenciaPesquisa } from "./pesquisa-publica";

type AcervoReferencia = { chave: string; titulo: string; url: string; fonte: string; publicadaEm: string | null; localizadaEm: string; situacao: string };
const LIMITE_ACERVO = 100;

// Leitura de referências já coletadas; não altera a fila, a classificação ou a cronologia.
async function consultarAcervoPessoa(id: string): Promise<{ estado: "disponivel" | "indisponivel" | "ainda-nao-iniciado" | "preview"; referencias: AcervoReferencia[]; mais: boolean }> {
  if (process.env.VERCEL_ENV !== "production") return { estado: "preview", referencias: [], mais: false };
  try {
    const { sql } = await import("@/lib/interesses/db");
    const existe = await sql`SELECT to_regclass('public.politicos_referencias_pesquisa') IS NOT NULL AS acervo,
      to_regclass('public.politicos_triagem_pesquisa') IS NOT NULL AS triagem`;
    if (!existe[0]?.acervo) return { estado: "ainda-nao-iniciado", referencias: [], mais: false };
    const linhas = existe[0]?.triagem
      ? await sql`SELECT r.chave,r.titulo,r.fonte_url,r.fonte,r.publicada_em,r.localizada_em,
          COALESCE(t.situacao,r.estado) AS situacao
        FROM public.politicos_referencias_pesquisa r LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
        WHERE r.candidatura_id=${id}::text
        ORDER BY r.publicada_em DESC NULLS LAST,r.localizada_em DESC,r.chave LIMIT ${LIMITE_ACERVO + 1}`
      : await sql`SELECT chave,titulo,fonte_url,fonte,publicada_em,localizada_em,estado AS situacao
        FROM public.politicos_referencias_pesquisa WHERE candidatura_id=${id}::text
        ORDER BY publicada_em DESC NULLS LAST,localizada_em DESC,chave LIMIT ${LIMITE_ACERVO + 1}`;
    const referencias: AcervoReferencia[] = [];
    for (const r of linhas.slice(0, LIMITE_ACERVO)) {
      const [p] = prepararPendencias([{pessoaId:id,fonteUrl:String(r.fonte_url),titulo:String(r.titulo),
        localizadaEm:new Date(r.localizada_em).toISOString(),publicadaEm:r.publicada_em ? new Date(r.publicada_em).toISOString() : undefined}]);
      if (!p) continue;
      referencias.push({chave:String(r.chave),titulo:p.descoberta.titulo,url:p.descoberta.fonteUrl,fonte:String(r.fonte),
        publicadaEm:p.descoberta.publicadaEm??null,localizadaEm:p.descoberta.localizadaEm,situacao:String(r.situacao)});
    }
    return {estado:"disponivel",referencias,mais:linhas.length>LIMITE_ACERVO};
  } catch {
    return {estado:"indisponivel",referencias:[],mais:false};
  }
}

// Busca por nome público e nome completo nos RSS já cadastrados. Não exige
// conta de rede social e nunca interpreta coincidência de nome como identidade.
export async function pesquisarPessoa(pessoa: PessoaParaPesquisa, fetcher: typeof fetch = fetch) {
  const consultadaEm = new Date().toISOString();
  const [acervo, resultados] = await Promise.all([
    consultarAcervoPessoa(pessoa.id),
    Promise.all(FONTES_AUTOMATICAS.map(async fonte => {
      try {
        const itens = await consultarRss(fonte.url, fetcher);
        const publicacoes = itens.flatMap(p => {
          const url = urlPublicacaoDaFonte(p.url, fonte.url);
          return url ? [{...p,url}] : [];
        });
        const pendencias = localizarPublicacoes([pessoa], publicacoes, consultadaEm);
        return {nome:fonte.nome, estado:"consultada" as const, publicacoes:publicacoes.length,
          referencias:pendencias.length, pendencias};
      } catch {
        return {nome:fonte.nome, estado:"indisponivel" as const, publicacoes:0, referencias:0, pendencias:[] as PendenciaPesquisa[]};
      }
    })),
  ]);
  const vistas = new Set(acervo.referencias.map(r=>r.url));
  const pendencias: (PendenciaPesquisa & {fonte: string})[] = [];
  for (const resultado of resultados) {
    for (const p of resultado.pendencias) {
      if (vistas.has(p.descoberta.fonteUrl)) continue;
      vistas.add(p.descoberta.fonteUrl);
      pendencias.push({...p,fonte:resultado.nome});
    }
  }
  pendencias.sort((a,b)=>(b.descoberta.publicadaEm??"").localeCompare(a.descoberta.publicadaEm??""));
  return {consultadaEm,acervo,pendencias,fontes:resultados.map(({nome,estado,publicacoes,referencias})=>({nome,estado,publicacoes,referencias}))};
}
