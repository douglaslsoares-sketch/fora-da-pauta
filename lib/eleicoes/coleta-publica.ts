import "server-only";
import { createHash } from "node:crypto";
import { candidaturasPorId, idsEleitosEm2026 } from "@/lib/eleicoes/acompanhamento-politico";
import { localizarPublicacoes } from "@/lib/eleicoes/localizar-publicacoes";
import { consultarRss, FONTES_AUTOMATICAS, FONTE_ACERVO_PARANA, urlPublicacaoDaFonte } from "@/lib/eleicoes/rss-piloto";
import { obterConteudoArtigo, urlArtigoPermitida, type LeituraArtigo } from "@/lib/eleicoes/evidencia-atividade";
import { consultarAcervo, FONTE_ACERVO, PERIODO_ACERVO, PAGINAS_ACERVO, PERIODOS_ACERVO } from "@/lib/eleicoes/acervo-senado";
import { consultarAcervoParana, PERIODO_PARANA, PAGINAS_PARANA } from "@/lib/eleicoes/acervo-parana";
import { FONTES_ESTADUAIS } from "@/lib/eleicoes/fontes-estaduais";
import { consultarFonteEstadual, diagnosticoListaEstadual } from "@/lib/eleicoes/coleta-estadual";
import type { PublicacaoDeFonte } from "@/lib/eleicoes/localizar-publicacoes";

type ResumoAcervo = {periodo:string; paginasConcluidas:number; paginasTotal:number; estado:"consultado"|"erro"|"aguardando"|"concluido"; publicacoes:number; referencias:number};
type ResultadoFonte = { uf?:string; diagnosticoLista?:string|null; ultimaTentativa?:string|null; ultimaConsulta?:string|null; somenteAcervo?:boolean; acervo?:ResumoAcervo; acervos?:ResumoAcervo[]; nome: string; estado: "consultada" | "erro" | "limite" | "aguardando"; publicacoes: number; referencias: number; corposLidos: number; corposIndisponiveis: number; corposJaLidos: number; corposPendentes: number; corposSemRota: number; diagnosticosCorpo: Record<string,number>; corposNaFila: number; retomadasLidas: number; retomadasIndisponiveis: number; retomadasReferencias: number };
type Registro = { chave: string; candidatura_id: string; fonte_url: string; titulo: string; fonte: string; publicada_em: string | null; localizada_em: string; eleito_2026: boolean };
const LIMITE_REFERENCIAS = 1000;
const LIMITE_CORPOS = 18;
const RESERVA_RETOMADAS = 6;
type MateriaPendente = {url:string;fonte:string;fonte_url:string;titulo:string;publicada_em:string|null};
const CORPOS_PARALELOS = 6;

// A conexão PostgreSQL pode inferir o OID JSONB e serializar novamente uma
// string JSON. Enviar explicitamente como texto e só então converter no SQL.
// O diagnóstico contém somente a etapa e o código, nunca SQL, valores ou credenciais.
function codigoSeguro(erro: unknown): string {
  const codigo = (erro as {code?: unknown})?.code;
  return typeof codigo === "string" && /^[A-Z0-9_]{2,32}$/.test(codigo) ? codigo : "SEM_CODIGO";
}

class FalhaColeta extends Error {
  constructor(readonly etapa: string, readonly codigo: string) {
    super("Falha na coleta");
  }
}

export function mensagemFalhaColeta(erro: unknown): string {
  return erro instanceof FalhaColeta
    ? "Não foi possível concluir a coleta (" + erro.etapa + " · " + erro.codigo + ")."
    : "Não foi possível concluir a coleta.";
}

const pessoas = Array.from(candidaturasPorId.values(), p => ({id: p.id, nomeCompleto: p.nomeCompleto, nomePublico: p.nomeUrna}));

// Independente da cronologia publicada. Nenhuma coleta confirma identidade ou conduta.
export async function executarColetaPublica() {
  if (process.env.VERCEL_ENV !== "production") throw new Error("A coleta persistente está disponível somente em produção.");
  let etapa = "conexão";
  try {
  const { sql } = await import("@/lib/interesses/db");
  const resultado=await sql.begin(async tx => {
    etapa = "bloqueio";
    const trava = await tx`SELECT pg_try_advisory_xact_lock(713028, 20261217) AS adquirida`;
    if (!trava[0]?.adquirida) return { estado: "em-andamento" as const };
    etapa = "preparação";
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
    await prepararTriagem(tx);
    etapa = "consulta";
    const iniciada = new Date().toISOString();
    // O RSS continua sendo pesquisado integralmente. A leitura do corpo das
    // matérias é adicional, limitada e distribuída entre as fontes para não
    // concentrar a cobertura em um único veículo.
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_acervo_progresso (
      fonte text NOT NULL, periodo text NOT NULL, paginas integer NOT NULL DEFAULT 0,
      tentada_em timestamptz, ultima_assinatura text, PRIMARY KEY(fonte,periodo)
    )`;
    const progressos=await tx`SELECT periodo,paginas,fonte,ultima_assinatura,
      (tentada_em>now()-interval '6 hours') AS recente, extract(epoch FROM tentada_em) AS tentativa
      FROM public.politicos_acervo_progresso WHERE fonte IN (${FONTE_ACERVO}::text,${FONTE_ACERVO_PARANA}::text)`;
    const configuracoes=[
      ...PERIODOS_ACERVO.map(({periodo})=>({fonte:FONTE_ACERVO,periodo,paginasTotal:PAGINAS_ACERVO,consultar:(pagina:number)=>consultarAcervo(pagina,periodo)})),
      {fonte:FONTE_ACERVO_PARANA,periodo:PERIODO_PARANA,paginasTotal:PAGINAS_PARANA,consultar:(_pagina:number)=>consultarAcervoParana()},
    ];
    const acervos=configuracoes.map(config=>{
      const progresso=progressos.find(p=>p.periodo===config.periodo&&p.fonte===config.fonte);
      const paginas=Math.min(config.paginasTotal,Math.max(0,Number(progresso?.paginas??0)));
      const acervo:ResumoAcervo={periodo:config.periodo,paginasConcluidas:paginas,paginasTotal:config.paginasTotal,
        estado:paginas>=config.paginasTotal?"concluido":"aguardando",publicacoes:0,referencias:0};
      return {config,acervo,progresso};
    });
    // Uma página histórica por execução, entre todas as fontes e períodos.
    // Cada combinação tem progresso próprio; falhas não bloqueiam as demais.
    const selecionado=acervos.filter(({acervo,progresso})=>acervo.paginasConcluidas<acervo.paginasTotal&&!progresso?.recente)
      .sort((a,b)=>Number(a.progresso?.tentativa??0)-Number(b.progresso?.tentativa??0))[0];
    const consultaAcervo=selecionado
      ?selecionado.config.consultar(selecionado.acervo.paginasConcluidas+1)
        .then(publicacoes=>({publicacoes,ok:true as const})).catch(()=>({publicacoes:[] as PublicacaoDeFonte[],ok:false as const}))
      :Promise.resolve(null);
    // Rodízio persistente: nunca tentar mais de seis portais estaduais por execução;
    // dar prioridade às UFs ainda não consultadas e às tentativas mais antigas.
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_fontes_estaduais_progresso (
      uf text PRIMARY KEY,tentada_em timestamptz NOT NULL,consultada_em timestamptz
    )`;
    await tx`ALTER TABLE public.politicos_fontes_estaduais_progresso ADD COLUMN IF NOT EXISTS diagnostico_lista text`;
    const progressoEstadual=await tx`SELECT uf,tentada_em::text AS tentada_em,consultada_em::text AS consultada_em,diagnostico_lista,
      (tentada_em>now()-interval '6 hours') AS recente,extract(epoch FROM tentada_em) AS tentativa
      FROM public.politicos_fontes_estaduais_progresso`;
    const porUf=new Map(progressoEstadual.map(p=>[String(p.uf),p]));
    const selecionadasUf=new Set(FONTES_ESTADUAIS.filter(f=>!porUf.get(f.uf)?.recente)
      .sort((a,b)=>Number(porUf.get(a.uf)?.tentativa??0)-Number(porUf.get(b.uf)?.tentativa??0)).slice(0,6).map(f=>f.uf));
    const consultasEstaduais=Promise.all(FONTES_ESTADUAIS.map(async fonte=>{
      const p=porUf.get(fonte.uf);
      const estado:ResultadoFonte={uf:fonte.uf,nome:fonte.nome,estado:"aguardando",publicacoes:0,referencias:0,
        diagnosticoLista:typeof p?.diagnostico_lista==="string"?p.diagnostico_lista:null,
        ultimaTentativa:p?.tentada_em?new Date(p.tentada_em).toISOString():null,
        ultimaConsulta:p?.consultada_em?new Date(p.consultada_em).toISOString():null,
        corposLidos:0,corposIndisponiveis:0,corposJaLidos:0,corposPendentes:0,corposSemRota:0,diagnosticosCorpo:{},corposNaFila:0,
        retomadasLidas:0,retomadasIndisponiveis:0,retomadasReferencias:0};
      let publicacoes:PublicacaoDeFonte[]=[];
      const registros:Registro[]=[];
      if(selecionadasUf.has(fonte.uf)) {
        estado.ultimaTentativa=iniciada;
        try {publicacoes=await consultarFonteEstadual(fonte);estado.publicacoes=publicacoes.length;estado.estado="consultada";estado.diagnosticoLista=null;}
        catch(erro){estado.estado="erro";estado.diagnosticoLista=diagnosticoListaEstadual(erro);console.warn("Coleta política: falha na fonte",fonte.nome,estado.diagnosticoLista);}
      }
      return {estado,publicacoes,registros};
    }));
    const resultados = await Promise.all(FONTES_AUTOMATICAS.map(async fonte => {
      const estado: ResultadoFonte = {nome: fonte.nome, estado: "consultada", publicacoes: 0, referencias: 0,
        corposLidos:0,corposIndisponiveis:0,corposJaLidos:0,corposPendentes:0,corposSemRota:0,diagnosticosCorpo:{},corposNaFila:0,retomadasLidas:0,retomadasIndisponiveis:0,retomadasReferencias:0};
      let publicacoes:PublicacaoDeFonte[]=[];
      const registros: Registro[] = [];
      try {
        const lidas = await consultarRss(fonte.url);
        estado.publicacoes = lidas.length;
        publicacoes = lidas.flatMap(p => {
          const url = urlPublicacaoDaFonte(p.url, fonte.url);
          return url ? [{...p, url}] : [];
        });
      } catch (erro) {
        console.warn("Coleta política: falha na fonte", fonte.nome, codigoSeguro(erro));
        estado.estado = "erro";
      }
      return {estado,publicacoes,registros};
    }));
    // AEN: sem RSS cadastrado. Só o acervo e as retomadas são consultados.
    resultados.push({estado:{nome:FONTE_ACERVO_PARANA,somenteAcervo:true,estado:"consultada",publicacoes:0,referencias:0,
      corposLidos:0,corposIndisponiveis:0,corposJaLidos:0,corposPendentes:0,corposSemRota:0,diagnosticosCorpo:{},corposNaFila:0,
      retomadasLidas:0,retomadasIndisponiveis:0,retomadasReferencias:0},publicacoes:[],registros:[]});
    resultados.push(...await consultasEstaduais);
    etapa="leitura complementar";
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_leituras_materias (
      url text PRIMARY KEY,tentada_em timestamptz NOT NULL,lida_em timestamptz
    )`;
    // Metadados da fila persistente: não guardar texto integral. A chave URL
    // canônica evita duplicar a fila entre diferentes seções do mesmo veículo.
    await tx`CREATE TABLE IF NOT EXISTS public.politicos_fila_materias (
      url text PRIMARY KEY, fonte text NOT NULL, fonte_url text NOT NULL,
      titulo text NOT NULL, publicada_em timestamptz, descoberta_em timestamptz NOT NULL DEFAULT now()
    )`;
    await tx`CREATE INDEX IF NOT EXISTS politicos_fila_materias_ordem_idx
      ON public.politicos_fila_materias(descoberta_em,url)`;
    const metadados=new Map<string,MateriaPendente>();
    for(const {estado,publicacoes} of resultados) {
      for(const p of publicacoes) {
        const url=urlArtigoPermitida(p.url,estado.nome);
        if(url&&!metadados.has(url)) metadados.set(url,{url,fonte:estado.nome,fonte_url:p.url,
          titulo:[...p.titulo.replace(/\u0000/g,"")].slice(0,400).join(""),publicada_em:p.publicadaEm??null});
      }
    }
    const resultadoAcervo=await consultaAcervo;
    for(const fonte of [FONTE_ACERVO,FONTE_ACERVO_PARANA]){
      const estado=resultados.find(r=>r.estado.nome===fonte)!.estado;
      estado.acervos=acervos.filter(a=>a.config.fonte===fonte).map(a=>a.acervo);
      if(fonte===FONTE_ACERVO)estado.acervo=estado.acervos.find(a=>a.periodo===PERIODO_ACERVO);
    }
    if(resultadoAcervo&&selecionado) {
      const {acervo,progresso,config}=selecionado;
      const fonteAcervo=resultados.find(r=>r.estado.nome===config.fonte)!;
      const referencias=resultadoAcervo.ok?localizarPublicacoes(pessoas,resultadoAcervo.publicacoes,iniciada):[];
      const assinatura=resultadoAcervo.ok?createHash("sha256").update(resultadoAcervo.publicacoes.map(p=>p.url).sort().join("\n")).digest("hex"):null;
      acervo.estado=resultadoAcervo.ok&&assinatura!==progresso?.ultima_assinatura&&referencias.length<=LIMITE_REFERENCIAS?"consultado":"erro";
      if(acervo.estado==="consultado") {
        acervo.publicacoes=resultadoAcervo.publicacoes.length;
        acervo.referencias=referencias.length;
        // Títulos localizam possíveis menções; artigos vão para a mesma fila
        // persistente. Não confirmam identidade nem entram na cronologia.
        for(const p of resultadoAcervo.publicacoes) {
          const url=urlArtigoPermitida(p.url,config.fonte);
          if(url&&!metadados.has(url))metadados.set(url,{url,fonte:config.fonte,fonte_url:p.url,titulo:[...p.titulo.replace(/\u0000/g,"")].slice(0,400).join(""),publicada_em:p.publicadaEm??null});
        }
        for(const {chave,descoberta:d} of referencias)fonteAcervo.registros.push({
          chave:createHash("sha256").update(chave).digest("hex"),candidatura_id:d.pessoaId,
          fonte_url:d.fonteUrl,titulo:[...d.titulo.replace(/\u0000/g,"")].slice(0,400).join(""),fonte:config.fonte,publicada_em:d.publicadaEm??null,
          localizada_em:d.localizadaEm,eleito_2026:idsEleitosEm2026.has(d.pessoaId)});
        acervo.paginasConcluidas++;
      }
      // Progresso só avança na mesma transação que armazena as referências e URLs.
      await tx`INSERT INTO public.politicos_acervo_progresso(fonte,periodo,paginas,tentada_em,ultima_assinatura)
        VALUES (${config.fonte}::text,${acervo.periodo}::text,${acervo.paginasConcluidas}::integer,now(),${acervo.estado==="consultado"?assinatura:null}::text)
        ON CONFLICT(fonte,periodo) DO UPDATE SET paginas=EXCLUDED.paginas,tentada_em=now(),
        ultima_assinatura=COALESCE(EXCLUDED.ultima_assinatura,politicos_acervo_progresso.ultima_assinatura)`;
    }
    if(metadados.size) await tx`INSERT INTO public.politicos_fila_materias(url,fonte,fonte_url,titulo,publicada_em)
      SELECT url,fonte,fonte_url,titulo,publicada_em
      FROM jsonb_to_recordset(${JSON.stringify([...metadados.values()])}::text::jsonb)
      AS m(url text,fonte text,fonte_url text,titulo text,publicada_em timestamptz)
      WHERE true ON CONFLICT(url) DO NOTHING`;
    // Manter somente estado operacional, sem copiar o texto integral para o banco.
    // Matérias lidas com sucesso não são buscadas de novo por 72h;
    // falhas são tentadas novamente depois de 6h.
    const porFonte=resultados.map(r=>[...new Set(r.publicacoes.map(p=>urlArtigoPermitida(p.url,r.estado.nome)).filter((u):u is string=>!!u))]);
    const fontesPorUrl=new Map<string,string>();
    // Intercalar fontes federais e estaduais, para que a leitura limitada
    // não se concentre nos portais que aparecem primeiro no cadastro.
    const federais=resultados.map((_,i)=>i).filter(i=>!resultados[i].estado.uf);
    const estaduais=resultados.map((_,i)=>i).filter(i=>!!resultados[i].estado.uf&&porFonte[i].length>0);
    const ordem:number[]=[];
    for(let i=0;i<Math.max(federais.length,estaduais.length);i++){
      if(federais[i]!==undefined)ordem.push(federais[i]);
      if(estaduais[i]!==undefined)ordem.push(estaduais[i]);
    }
    // Intercalar a primeira matéria de cada fonte, depois a segunda etc.
    for(let i=0;i<Math.max(0,...porFonte.map(p=>p.length));i++) {
      for(const j of ordem) {
        const url=porFonte[j][i];
        if(url&&!fontesPorUrl.has(url)) fontesPorUrl.set(url,resultados[j].estado.nome);
      }
    }
    const urls=[...fontesPorUrl.keys()];
    const anteriores=urls.length?await tx`SELECT url,(lida_em IS NOT NULL AND lida_em>now()-interval '72 hours') AS lida,
      (tentada_em>now()-interval '6 hours') AS recente
      FROM public.politicos_leituras_materias
      WHERE url IN (SELECT jsonb_array_elements_text(${JSON.stringify(urls)}::text::jsonb))`:[];
    const jaLidas=new Set(anteriores.filter(r=>r.lida).map(r=>String(r.url)));
    const recentes=new Set(anteriores.filter(r=>r.recente).map(r=>String(r.url)));
    // Retomar matérias que já saíram dos RSS. Primeiro as nunca tentadas,
    // depois as falhas mais antigas, respeitando o intervalo de seis horas.
    // Uma matéria lida com sucesso não volta por esta fila histórica.
    const antigas=await tx<MateriaPendente[]>`SELECT q.url,q.fonte,q.fonte_url,q.titulo,q.publicada_em::text AS publicada_em
      FROM public.politicos_fila_materias q LEFT JOIN public.politicos_leituras_materias l ON l.url=q.url
      WHERE l.lida_em IS NULL AND (l.tentada_em IS NULL OR l.tentada_em<=now()-interval '6 hours')
        AND q.url NOT IN (SELECT jsonb_array_elements_text(${JSON.stringify(urls)}::text::jsonb))
      ORDER BY l.tentada_em ASC NULLS FIRST,q.descoberta_em ASC,q.url LIMIT ${LIMITE_CORPOS}`;
    // Revalidar a origem persistida; a fila não permite ampliar os destinos de rede.
    const elegiveis=antigas.filter(a=>urlArtigoPermitida(a.fonte_url,a.fonte)===a.url);
    const atuais=urls.filter(u=>!jaLidas.has(u)&&!recentes.has(u))
      .slice(0,LIMITE_CORPOS-Math.min(RESERVA_RETOMADAS,elegiveis.length));
    const retomadas=elegiveis.slice(0,LIMITE_CORPOS-atuais.length);
    for(const a of retomadas) fontesPorUrl.set(a.url,a.fonte);
    const selecionadas=[...atuais,...retomadas.map(a=>a.url)];
    const leituras=new Map<string,LeituraArtigo>();
    for(let i=0;i<selecionadas.length;i+=CORPOS_PARALELOS) {
      const lote=await Promise.all(selecionadas.slice(i,i+CORPOS_PARALELOS).map(async url=>{
        const r=await obterConteudoArtigo(url,fontesPorUrl.get(url)!);
        return {url,leitura:r};
      }));
      for(const r of lote)leituras.set(r.url,r.leitura);
    }
    for(let i=0;i<resultados.length;i++) {
      const {estado,publicacoes,registros}=resultados[i];
      const rotas=porFonte[i];
      estado.corposSemRota=estado.publicacoes-publicacoes.filter(p=>urlArtigoPermitida(p.url,estado.nome)).length;
      estado.corposLidos=rotas.filter(u=>(leituras.get(u)?.paragrafos.length??0)>0).length;
      estado.corposIndisponiveis=rotas.filter(u=>leituras.has(u)&&!leituras.get(u)!.paragrafos.length).length;
      for(const url of rotas) {
        const leitura=leituras.get(url);
        if(leitura&&!leitura.paragrafos.length) {
          // Mensagens produzidas pelo leitor, sem URL, erro bruto ou dados privados.
          const motivo=leitura.diagnostico??"Texto editorial insuficiente.";
          estado.diagnosticosCorpo[motivo]=(estado.diagnosticosCorpo[motivo]??0)+1;
        }
      }
      estado.corposJaLidos=rotas.filter(u=>jaLidas.has(u)).length;
      estado.corposPendentes=rotas.length-estado.corposLidos-estado.corposIndisponiveis-estado.corposJaLidos;
      // Jamais atribuir uma atividade pelo mero encontro do nome. O texto
      // complementa somente a busca de menções, que entram na fila privada.
      const enriquecidas=publicacoes.map(p=>{
        const url=urlArtigoPermitida(p.url,estado.nome);
        const paras=url?leituras.get(url)?.paragrafos:undefined;
        return paras?.length?{...p,texto:[p.texto??"",...paras].join(" ")}:p;
      });
      const pendencias=enriquecidas.length?localizarPublicacoes(pessoas,enriquecidas,iniciada):[];
      estado.referencias=pendencias.length;
      if(pendencias.length>LIMITE_REFERENCIAS){estado.estado="limite";continue;}
      for(const {chave,descoberta:d} of pendencias){
        registros.push({chave:createHash("sha256").update(chave).digest("hex"),candidatura_id:d.pessoaId,
          fonte_url:d.fonteUrl,titulo:[...d.titulo.replace(/\u0000/g,"")].slice(0,400).join(""),fonte:estado.nome,
          publicada_em:d.publicadaEm??null,localizada_em:d.localizadaEm,eleito_2026:idsEleitosEm2026.has(d.pessoaId)});
      }
    }
    // Processar as matérias retomadas independentemente da disponibilidade
    // do RSS de hoje. Nenhuma referência sai da fila editorial privada.
    const retomadasConcluidas=new Set<string>();
    for(const {estado,registros} of resultados) {
      const grupo=retomadas.filter(a=>a.fonte===estado.nome);
      const lidas=grupo.filter(a=>(leituras.get(a.url)?.paragrafos.length??0)>0);
      estado.retomadasIndisponiveis=grupo.length-lidas.length;
      for(const a of grupo) {
        const leitura=leituras.get(a.url);
        if(leitura&&!leitura.paragrafos.length) {
          const motivo=leitura.diagnostico??"Texto editorial insuficiente.";
          estado.diagnosticosCorpo[motivo]=(estado.diagnosticosCorpo[motivo]??0)+1;
        }
      }
      if(!lidas.length)continue;
      const referencias=localizarPublicacoes(pessoas,lidas.map(a=>({
        url:a.fonte_url,titulo:a.titulo,texto:leituras.get(a.url)!.paragrafos.join(" "),
        publicadaEm:a.publicada_em?new Date(a.publicada_em).toISOString():undefined,
      })),iniciada);
      if(referencias.length>LIMITE_REFERENCIAS) {
        estado.diagnosticosCorpo["Limite de referências das matérias retomadas; leitura será tentada novamente."]=lidas.length;
        estado.retomadasIndisponiveis+=lidas.length;
        continue;
      }
      estado.retomadasLidas=lidas.length;
      estado.retomadasReferencias=referencias.length;
      for(const a of lidas)retomadasConcluidas.add(a.url);
      for(const {chave,descoberta:d} of referencias) registros.push({
        chave:createHash("sha256").update(chave).digest("hex"),candidatura_id:d.pessoaId,
        fonte_url:d.fonteUrl,titulo:d.titulo,fonte:estado.nome,
        publicada_em:d.publicadaEm??null,localizada_em:d.localizadaEm,eleito_2026:idsEleitosEm2026.has(d.pessoaId),
      });
    }
    // Registrar tentativas malsucedidas também quando a matéria saiu do RSS,
    // mas somente marcar a leitura como concluída após processar referências.
    const antigasSelecionadas=new Set(retomadas.map(a=>a.url));
    const leiturasValidas=[...leituras].map(([url,leitura])=>({
      url,lida:leitura.paragrafos.length>0&&(retomadasConcluidas.has(url)||
        porFonte.some((rotas,i)=>rotas.includes(url)&&resultados[i].estado.estado==="consultada")),
    })).filter(r=>r.lida||antigasSelecionadas.has(r.url)||porFonte.some(rotas=>rotas.includes(r.url)));
    if(leiturasValidas.length)await tx`INSERT INTO public.politicos_leituras_materias(url,tentada_em,lida_em)
      SELECT url,now(),CASE WHEN lida THEN now() ELSE NULL END
      FROM jsonb_to_recordset(${JSON.stringify(leiturasValidas)}::text::jsonb)
      AS l(url text,lida boolean) WHERE true ON CONFLICT(url) DO UPDATE SET tentada_em=now(),
      lida_em=COALESCE(EXCLUDED.lida_em,politicos_leituras_materias.lida_em)`;
    const filaMaterias=await tx`SELECT q.fonte,count(*)::integer AS total
      FROM public.politicos_fila_materias q LEFT JOIN public.politicos_leituras_materias l ON l.url=q.url
      WHERE l.lida_em IS NULL GROUP BY q.fonte`;
    for(const {estado} of resultados)estado.corposNaFila=Number(filaMaterias.find(r=>r.fonte===estado.nome)?.total??0);
    // Pode haver a mesma referência em mais de um RSS; preservar o primeiro
    // registro de cada chave antes do INSERT e manter a deduplicação histórica.
    const unicos=new Map<string,Registro>();
    for(const r of resultados.flatMap(r=>r.registros))if(!unicos.has(r.chave))unicos.set(r.chave,r);
    const registros=[...unicos.values()];
    let novas = 0;
    if (registros.length) {
      etapa = "gravação de referências";
      const inseridas = await tx`INSERT INTO public.politicos_referencias_pesquisa
        (chave, candidatura_id, fonte_url, titulo, fonte, publicada_em, localizada_em, eleito_2026)
        SELECT chave, candidatura_id, fonte_url, titulo, fonte, publicada_em, localizada_em, eleito_2026
        FROM jsonb_to_recordset(${JSON.stringify(registros)}::text::jsonb)
        AS r(chave text,candidatura_id text,fonte_url text,titulo text,fonte text,publicada_em timestamptz,localizada_em timestamptz,eleito_2026 boolean)
        WHERE true ON CONFLICT (chave) DO NOTHING RETURNING chave`;
      novas = inseridas.length;
    }
    // Só indicar consulta bem-sucedida após armazenar referências na transação.
    for(const {estado} of resultados)if(estado.uf&&selecionadasUf.has(estado.uf)){
      const sucesso=estado.estado==="consultada";
      if(!sucesso&&!estado.diagnosticoLista)estado.diagnosticoLista="Limite de referências excedido";
      if(sucesso)estado.ultimaConsulta=iniciada;
      await tx`INSERT INTO public.politicos_fontes_estaduais_progresso(uf,tentada_em,consultada_em,diagnostico_lista)
        VALUES (${estado.uf}::text,${iniciada}::text::timestamptz,${sucesso?iniciada:null}::text::timestamptz,${sucesso?null:estado.diagnosticoLista??"Limite de referências excedido"}::text)
        ON CONFLICT(uf) DO UPDATE SET tentada_em=EXCLUDED.tentada_em,
        consultada_em=COALESCE(EXCLUDED.consultada_em,politicos_fontes_estaduais_progresso.consultada_em),diagnostico_lista=EXCLUDED.diagnostico_lista`;
    }
    const fontes = resultados.map(r => r.estado);
    const concluida = new Date().toISOString();
    etapa = "histórico da execução";
    await tx`INSERT INTO public.politicos_coleta_execucoes
      (iniciada_em, concluida_em, pessoas, eleitos, fontes, novas)
      VALUES (${iniciada}::text::timestamptz, ${concluida}::text::timestamptz, ${pessoas.length}::integer, ${idsEleitosEm2026.size}::integer, ${JSON.stringify(fontes)}::text::jsonb, ${novas}::integer)`;
    etapa = "finalização";
    return {estado: "concluida" as const, fontes, novas, pessoas: pessoas.length, eleitos: idsEleitosEm2026.size, concluida_em: concluida};
  });
  // Somente métricas operacionais agregadas, após confirmar a transação.
  if(resultado.estado==="concluida")console.info("Coleta política: concluída",JSON.stringify({
    novas:resultado.novas,pessoas:resultado.pessoas,eleitos:resultado.eleitos,
    fontes:resultado.fontes.map(f=>({nome:f.nome,estado:f.estado,publicacoes:f.publicacoes,
      lidas:f.corposLidos,retomadas:f.retomadasLidas,pendentes:f.corposNaFila,
      indisponiveis:f.corposIndisponiveis+f.retomadasIndisponiveis,acervos:f.acervos}))
  }));
  return resultado;
  } catch (erro) {
    const codigo = codigoSeguro(erro);
    console.error("Coleta política: falha", etapa, codigo);
    throw new FalhaColeta(etapa, codigo);
  }
}

// A triagem tem tabela própria para preservar a fila original e não alterar
// o contrato de deduplicação nem escrever na cronologia pública.
export const SITUACOES_TRIAGEM = ["aguardando-revisao", "selecionada", "descartada"] as const;
export type SituacaoTriagem = typeof SITUACOES_TRIAGEM[number];
export const MOTIVOS_DESCARTE = ["homonimo", "sem-relevancia", "duplicada", "outro"] as const;
export const CONTEXTOS_MANDATO = ["nao-confirmado", "em-exercicio", "sem-mandato"] as const;
export const AMBIENTES_ATIVIDADE = ["nao-confirmado", "institucional", "externo"] as const;
type DecisaoTriagem = { chave: string; situacao: SituacaoTriagem; motivo: string | null; mandato: string; ambiente: string };

export function validarDecisaoTriagem(valor: unknown): DecisaoTriagem | null {
  if (!valor || typeof valor !== "object") return null;
  const v = valor as Record<string, unknown>;
  if (typeof v.chave !== "string" || !/^[a-f0-9]{64}$/.test(v.chave) ||
      !SITUACOES_TRIAGEM.includes(v.situacao as SituacaoTriagem)) return null;
  const situacao = v.situacao as SituacaoTriagem;
  const motivo = situacao === "descartada" ? v.motivo : null;
  if (situacao === "descartada" && !MOTIVOS_DESCARTE.includes(motivo as typeof MOTIVOS_DESCARTE[number])) return null;
  const mandato = situacao === "selecionada" ? v.mandato ?? "nao-confirmado" : "nao-confirmado";
  const ambiente = situacao === "selecionada" ? v.ambiente ?? "nao-confirmado" : "nao-confirmado";
  if (!CONTEXTOS_MANDATO.includes(mandato as typeof CONTEXTOS_MANDATO[number]) ||
      !AMBIENTES_ATIVIDADE.includes(ambiente as typeof AMBIENTES_ATIVIDADE[number])) return null;
  return {chave:v.chave,situacao,motivo:motivo as string | null,mandato:mandato as string,ambiente:ambiente as string};
}

async function prepararTriagem(tx: import("postgres").TransactionSql) {
  await tx`CREATE TABLE IF NOT EXISTS public.politicos_triagem_pesquisa (
    chave text PRIMARY KEY REFERENCES public.politicos_referencias_pesquisa(chave),
    situacao text NOT NULL CHECK (situacao IN ('aguardando-revisao','selecionada','descartada')),
    motivo text,
    mandato text NOT NULL DEFAULT 'nao-confirmado' CHECK (mandato IN ('nao-confirmado','em-exercicio','sem-mandato')),
    ambiente text NOT NULL DEFAULT 'nao-confirmado' CHECK (ambiente IN ('nao-confirmado','institucional','externo')),
    revisada_em timestamptz NOT NULL DEFAULT now()
  )`;
}

export async function registrarTriagemPublica(decisao: DecisaoTriagem) {
  if (process.env.VERCEL_ENV !== "production") throw new Error("Somente em produção.");
  const {sql} = await import("@/lib/interesses/db");
  return sql.begin(async tx => {
    // Não executar migração em paralelo com outra coleta ou triagem.
    const trava = await tx`SELECT pg_try_advisory_xact_lock(713028, 20261217) AS adquirida`;
    if (!trava[0]?.adquirida) return "ocupada" as const;
    await prepararTriagem(tx);
    if(decisao.situacao!=="selecionada") {
      const existe=await tx`SELECT to_regclass('public.politicos_publicacoes_atividade') IS NOT NULL AS publicada`;
      if(existe[0]?.publicada) {
        const visivel=await tx`SELECT chave FROM public.politicos_publicacoes_atividade WHERE chave=${decisao.chave}::text AND retirada_em IS NULL`;
        if(visivel.length) return "publicada" as const;
      }
    }
    const linhas = await tx`INSERT INTO public.politicos_triagem_pesquisa
      (chave,situacao,motivo,mandato,ambiente)
      SELECT chave,${decisao.situacao}::text,${decisao.motivo}::text,${decisao.mandato}::text,${decisao.ambiente}::text
      FROM public.politicos_referencias_pesquisa WHERE chave=${decisao.chave}::text
      ON CONFLICT (chave) DO UPDATE SET situacao=EXCLUDED.situacao,motivo=EXCLUDED.motivo,
        mandato=EXCLUDED.mandato,ambiente=EXCLUDED.ambiente,revisada_em=now()
      RETURNING chave`;
    return linhas.length ? "salva" as const : "nao-encontrada" as const;
  });
}

// Amostra por grupo, independente da paginação da fila. Um endereço rejeitado
// pelo leitor só vira link se pertencer ao portal cadastrado da própria fonte.
function exemplosDiagnostico(fonte:string, itens:unknown) {
  if(!Array.isArray(itens))return [];
  const nacional=FONTES_AUTOMATICAS.find(f=>f.nome===fonte);
  return itens.slice(0,12).map(item=>{
    const original=String(item.url??"");
    const url=urlArtigoPermitida(original,fonte)??(nacional?urlPublicacaoDaFonte(original,nacional.url):null);
    const pessoa=candidaturasPorId.get(String(item.id));
    return {titulo:String(item.titulo??"").trim()||"Matéria sem título",url,
      nome:pessoa?.nomeUrna??"Identificação pendente",nomeCompleto:pessoa?.nomeCompleto??null};
  });
}

export async function consultarFilaPublica(pagina: number, situacao: SituacaoTriagem = "aguardando-revisao") {
  if (process.env.VERCEL_ENV !== "production") return {estado: "preview", referencias: [], total: 0, ultima: null, contagens:{}};
  const { sql } = await import("@/lib/interesses/db");
  try {
    // A coleta anterior já pode ter referências antes da migração da triagem.
    // GET continua somente leitura; a primeira coleta ou decisão cria a tabela nova.
    const existe = await sql`SELECT to_regclass('public.politicos_triagem_pesquisa') IS NOT NULL AS existe, to_regclass('public.politicos_analise_referencia') IS NOT NULL AS analise`;
    const temTriagem = existe[0]?.existe === true;
    const temAnalise = temTriagem && existe[0]?.analise === true;
    const [ultima, contagem, referencias, resumo, diagnosticos] = await Promise.all([
      sql`SELECT concluida_em, pessoas, eleitos, fontes, novas FROM public.politicos_coleta_execucoes ORDER BY id DESC LIMIT 1`,
      temTriagem
        ? sql`SELECT COALESCE(t.situacao,r.estado) AS situacao,count(*)::integer AS total
          FROM public.politicos_referencias_pesquisa r LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
          GROUP BY COALESCE(t.situacao,r.estado)`
        : sql`SELECT estado AS situacao,count(*)::integer AS total FROM public.politicos_referencias_pesquisa GROUP BY estado`,
      temAnalise
        ? sql`SELECT r.chave,r.candidatura_id,r.fonte_url,r.titulo,r.fonte,r.publicada_em,r.localizada_em,r.eleito_2026,
          COALESCE(t.situacao,r.estado) AS situacao,t.motivo,t.mandato,t.ambiente,t.revisada_em
          FROM public.politicos_referencias_pesquisa r
          LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
          LEFT JOIN public.politicos_analise_referencia a ON a.chave=r.chave
          WHERE COALESCE(t.situacao,r.estado)=${situacao}::text
          ORDER BY CASE WHEN a.estado='possivel-atividade' THEN 0 ELSE 1 END,
            r.eleito_2026 DESC,r.localizada_em DESC,r.chave LIMIT 30 OFFSET ${pagina * 30}`
        : temTriagem
        ? sql`SELECT r.chave,r.candidatura_id,r.fonte_url,r.titulo,r.fonte,r.publicada_em,r.localizada_em,r.eleito_2026,
          COALESCE(t.situacao,r.estado) AS situacao,t.motivo,t.mandato,t.ambiente,t.revisada_em
          FROM public.politicos_referencias_pesquisa r LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
          WHERE COALESCE(t.situacao,r.estado)=${situacao}::text
          ORDER BY r.eleito_2026 DESC,r.localizada_em DESC,r.chave LIMIT 30 OFFSET ${pagina * 30}`
        : sql`SELECT chave,candidatura_id,fonte_url,titulo,fonte,publicada_em,localizada_em,eleito_2026,estado AS situacao
          FROM public.politicos_referencias_pesquisa WHERE estado=${situacao}::text
          ORDER BY eleito_2026 DESC,localizada_em DESC,chave LIMIT 30 OFFSET ${pagina * 30}`,
      temAnalise
        ? sql`SELECT COALESCE(a.estado,'nao-analisada') AS classificacao,count(*)::integer AS total
          FROM public.politicos_referencias_pesquisa r
          LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
          LEFT JOIN public.politicos_analise_referencia a ON a.chave=r.chave
          WHERE COALESCE(t.situacao,r.estado)=${situacao}::text
          GROUP BY COALESCE(a.estado,'nao-analisada')`
        : Promise.resolve([]),
      temAnalise
        ? sql`SELECT r.fonte,NULLIF(BTRIM(to_jsonb(a)->>'diagnostico'),'') AS motivo,count(*)::integer AS total,
          to_jsonb((array_agg(jsonb_build_object('id',r.candidatura_id,'titulo',r.titulo,'url',r.fonte_url)
            ORDER BY r.localizada_em DESC,r.chave))[1:12]) AS exemplos
          FROM public.politicos_referencias_pesquisa r
          LEFT JOIN public.politicos_triagem_pesquisa t ON t.chave=r.chave
          JOIN public.politicos_analise_referencia a ON a.chave=r.chave
          WHERE COALESCE(t.situacao,r.estado)=${situacao}::text AND a.estado='texto-indisponivel'
          GROUP BY r.fonte,NULLIF(BTRIM(to_jsonb(a)->>'diagnostico'),'')
          ORDER BY total DESC,r.fonte,motivo`
        : Promise.resolve([]),
    ]);
    let fontes: unknown = ultima[0]?.fontes;
    if (typeof fontes === "string") {
      try { fontes = JSON.parse(fontes); } catch { fontes = []; }
    }
    const contagens = Object.fromEntries(contagem.map(r=>[r.situacao,Number(r.total)]));
    return {estado: "disponivel", ultima: ultima[0] ? {...ultima[0], fontes: Array.isArray(fontes) ? fontes : []} : null,
      contagens,total:contagens[situacao] ?? 0,
      resumoAnalise:temAnalise?Object.fromEntries(resumo.map(r=>[r.classificacao,Number(r.total)])):null,
      diagnosticosAnalise:temAnalise?diagnosticos.map(r=>({fonte:String(r.fonte),motivo:r.motivo==null?null:String(r.motivo),total:Number(r.total),exemplos:exemplosDiagnostico(String(r.fonte),r.exemplos)})):null,
      referencias: referencias.map(r => {
        const p=candidaturasPorId.get(r.candidatura_id);
        return {...r,chave:String(r.chave),nome:p?.nomeUrna ?? r.candidatura_id,nomeCompleto:p?.nomeCompleto ?? null,uf:p?.uf ?? null};
      })};
  } catch (erro) {
    if ((erro as {code?: string})?.code === "42P01") return {estado: "ainda-nao-iniciada", referencias: [], total: 0, ultima: null, contagens:{}};
    throw erro;
  }
}






