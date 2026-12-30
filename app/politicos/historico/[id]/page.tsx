import { PublicacaoAudioButton } from "@/components/PublicacaoAudio";
import { formatarCargo } from "@/lib/eleicoes/formatar-cargo";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import styles from "./conhecer.module.css";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import { ContextoVotacaoCamara } from "@/components/ContextoVotacaoCamara";
import { pertenceACamara } from "@/lib/eleicoes/contexto-votacao-camara";
import { candidaturas } from "@/data/eleicoes/candidaturas";
import { buscarHistoricoPolitico } from "@/data/eleicoes/historico-politico";
import { buscarAtuacaoPolitica } from "@/data/eleicoes/atuacao-politica";
import { UNIDADES_FEDERATIVAS } from "@/lib/eleicoes/fontes-estaduais";
import { consultarCronologiaEditorial } from "@/lib/eleicoes/publicacao-atividade";
import { buscarDossiePorCandidaturaId } from "@/data/eleicoes/dossies";
import { dataParaOrdenacao, rotuloData } from "@/lib/eleicoes/data-cronologia";
import { fontesOficiaisVerificadas } from "@/data/eleicoes/fontes-oficiais-verificadas";
import { FONTE_RESULTADO_TSE_2026, rotuloResultado2026 } from "@/lib/eleicoes/resultado-tse-2026";

export const metadata: Metadata = {
  title: "Conhecer | Ficha Política e Cronologia",
  description: "Consulta cronológica dos registros documentados de políticos, com datas, fontes e contexto.",
};

export const dynamic = "force-dynamic";

type Registro = {
  chave: string;
  data: string;
  rotulo: string;
  tipo?: string;
  categoria: string;
  titulo: string;
  resumo: string;
  fontes: { titulo: string; url: string }[];
  detalhes?: { titulo: string; texto: string }[];
  votacaoCamara?: { id: string; fonte: string };
};

export default async function HistoricoDeUmPolitico({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ordem?: string | string[]; origem?: string | string[]; ano?: string; tipo?: string; assunto?: string }>;
}) {
  const { id } = await params;
  const consulta = await searchParams;
  const { ordem: ordemSolicitada, origem } = consulta;
  const ordem = ordemSolicitada === "asc" ? "asc" : "desc";
  const veioDosAcompanhados = origem === "acompanhados";

  if (!/^\d{8,20}$/.test(id)) notFound();

  const politico = candidaturas.find(candidato => candidato.id === id);
  if (!politico) notFound();

  const historico = buscarHistoricoPolitico(id);
  const atuacao = buscarAtuacaoPolitica(id);
  const fonteOficial = fontesOficiaisVerificadas(politico);
  const estado = UNIDADES_FEDERATIVAS.find(u => u.uf === politico.uf);
  // Diretórios institucionais não equivalem a perfil pessoal validado ou posse.
  const diretorio = politico.cargo === "deputado-federal"
    ? { titulo: "Pesquisar na Câmara dos Deputados", url: "https://www.camara.leg.br/deputados/quem-sao" }
    : politico.cargo === "senador"
      ? { titulo: "Votações nominais — Senado Federal", url: "https://www12.senado.leg.br/dados-abertos/legislativo/plenario/votacoes-nominais" }
      : (politico.cargo === "deputado-estadual" || politico.cargo === "deputado-distrital") && estado
        ? { titulo: `Consultar casa legislativa — ${estado.estado}`, url: estado.portal }
        : politico.cargo === "presidente"
          ? { titulo: "Consultar atos publicados no Diário Oficial da União", url: "https://www.gov.br/pt-br/servicos/acessar-o-diario-oficial-da-uniao" }
          : null;
  const semVoto = atuacao?.votacoes.filter(v => !v.voto?.trim()).length ?? 0;
  const semEmenta = atuacao?.proposicoes.filter(v => !v.ementa?.trim()).length ?? 0;
  const datasAtuacao = [...(atuacao?.votacoes ?? []), ...(atuacao?.proposicoes ?? [])].map(r => r.data.slice(0, 10)).sort();
  const periodoAtuacao = datasAtuacao.length ? `${rotuloData(datasAtuacao[0])} a ${rotuloData(datasAtuacao[datasAtuacao.length - 1])}` : null;
  const dossie = buscarDossiePorCandidaturaId(id) ?? fonteOficial?.dossie;
  const registros: Registro[] = [];

  for (const [indice, item] of (historico?.trajetoria ?? []).entries()) {
    registros.push({
      chave: `trajetoria-${indice}`,
      data: dataParaOrdenacao(item.periodo ?? ""),
      rotulo: rotuloData(item.periodo ?? ""),
      categoria: "Trajetória",
      titulo: item.titulo,
      resumo: item.descricao ?? "",
      fontes: [item.fonte],
    });
  }

  for (const evento of dossie?.eventos ?? []) {
    const detalhes: Registro["detalhes"] = [];
    for (const fato of evento.fatoDocumentado ?? []) {
      detalhes.push({ titulo: "Fato documentado", texto: fato });
    }
    for (const registro of evento.oQueFoiPublicadoOuQuestionado ?? []) {
      detalhes.push({ titulo: registro.atribuicao, texto: registro.texto });
    }
    for (const resposta of evento.respostas ?? []) {
      detalhes.push({ titulo: `Resposta — ${resposta.atribuicao}`, texto: resposta.texto });
    }
    for (const desdobramento of evento.desdobramentos ?? []) {
      detalhes.push({ titulo: "Desdobramento", texto: desdobramento });
    }
    if (evento.contextoAtuacao) {
      const contexto = evento.contextoAtuacao;
      detalhes.push({ titulo: "Ambiente da atividade", texto: ({ institucional: "Institucional", externo: "Externo ao ambiente institucional", "nao-confirmado": "Não confirmado" })[contexto.ambiente] });
      detalhes.push({ titulo: "Mandato na data do fato", texto: ({ "em-exercicio": "Em exercício", "sem-mandato": "Sem mandato", "nao-confirmada": "Situação não confirmada" })[contexto.situacaoMandato] });
      if (contexto.cargoNaData) detalhes.push({ titulo: "Cargo na data", texto: contexto.cargoNaData });
    }
    if (evento.condutaPublica) {
      detalhes.push({ titulo: "Relevância pública", texto: evento.condutaPublica.relevanciaPublica });
      detalhes.push({ titulo: "Contexto da conduta pública", texto: evento.condutaPublica.contexto });
    }
    if (evento.verificacaoDocumental) {
      const v = evento.verificacaoDocumental;
      detalhes.push({ titulo: "Verificação documental", texto: v.sintese });
      for (const texto of v.evidenciasQueSustentam ?? []) detalhes.push({ titulo: "Evidência de apoio", texto });
      for (const texto of v.evidenciasQueLimitamOuContrariam ?? []) detalhes.push({ titulo: "Evidência que limita ou contraria", texto });
      for (const texto of v.naoFoiPossivelConfirmar ?? []) detalhes.push({ titulo: "Não confirmado", texto });
    }
    registros.push({
      chave: `evento-${evento.id}`,
      data: dataParaOrdenacao(evento.data.inicio),
      rotulo: rotuloData(evento.data.rotulo || evento.data.inicio),
      tipo: evento.tipoManifestacao
        ? ({
            plenario: "Manifestação em plenário",
            comissao: "Manifestação em comissão",
            "cpi-cpmi": "Manifestação em CPI ou CPMI",
            "audiencia-publica": "Audiência pública",
            "pronunciamento-oficial": "Pronunciamento oficial",
            entrevista: "Entrevista",
            coletiva: "Coletiva de imprensa",
            "rede-social": "Manifestação em rede social",
            outro: "Outra manifestação pública",
          } as const)[evento.tipoManifestacao]
        : evento.tema === "Eleições" || evento.tema === "Projeto de lei" || evento.tema === "Trajetória" || evento.tema === "Atuação institucional"
          ? evento.tema
          : "Outros registros públicos",
      categoria: evento.natureza.join(" · ") || "Registro público",
      titulo: evento.titulo,
      resumo: [evento.resumo, evento.tema ? `Tema: ${evento.tema}` : "", evento.contextoManifestacao].filter(Boolean).join("\n\n"),
      fontes: [...new Map([
        ...evento.fontes,
        ...(evento.contextoAtuacao?.fontes ?? []),
        ...(evento.condutaPublica?.fontes ?? []),
        ...(evento.verificacaoDocumental?.fontes ?? []),
      ].map(fonte => [fonte.url, { titulo: fonte.titulo, url: fonte.url }] as const)).values()],
      detalhes,
    });
  }

  for (const [indice, votacao] of (atuacao?.votacoes ?? []).entries()) {
    registros.push({
      chave: `votacao-${votacao.votacaoId}-${indice}`,
      data: dataParaOrdenacao(votacao.data),
      rotulo: rotuloData(votacao.data),
      categoria: "Votação documentada",
      titulo: votacao.voto?.trim() ? `Voto registrado: ${votacao.voto}` : "Voto individual não informado na fonte",
      resumo: votacao.descricao?.trim() || "Descrição não informada na fonte.",
      fontes: [votacao.fonte],
      votacaoCamara: pertenceACamara(votacao.votacaoId, votacao.fonte.url) ? { id: votacao.votacaoId, fonte: votacao.fonte.url } : undefined,
    });
  }

  for (const [indice, proposicao] of (atuacao?.proposicoes ?? []).entries()) {
    registros.push({
      chave: `proposicao-${proposicao.proposicaoId}-${indice}`,
      data: dataParaOrdenacao(proposicao.data),
      rotulo: rotuloData(proposicao.data),
      categoria: "Proposição documentada",
      titulo: proposicao.identificacao,
      resumo: `${proposicao.ementa?.trim() || "Ementa não informada na fonte."} · ${proposicao.papel?.trim() ? `Papel registrado: ${proposicao.papel}.` : "Papel individual não informado na fonte."}`,
      fontes: [proposicao.fonte],
    });
  }

  let registrosEditoriaisIndisponiveis=false;
  try {
    for(const r of await consultarCronologiaEditorial(id)) registros.push({...r,data:dataParaOrdenacao(r.data),rotulo:rotuloData(r.data)});
  } catch {
    registrosEditoriaisIndisponiveis=true;
    console.warn("Consulta da cronologia editorial indisponível.");
  }

  registros.sort((a, b) => (
    (ordem === "asc"
      ? a.data.localeCompare(b.data)
      : b.data.localeCompare(a.data)) || a.chave.localeCompare(b.chave)
  ));

  const anos = [...new Set(registros.map(r => r.data.slice(0, 4)).filter(a => /^[12]\d{3}$/.test(a)))].sort().reverse();
  const atividade = (r: Registro) => r.tipo ?? r.categoria;
  const tipos = [...new Set(registros.map(atividade))].sort();
  const ano = anos.find(a => a === consulta.ano) ?? "";
  const tipo = tipos.find(t => t === consulta.tipo) ?? "";
  const assunto = typeof consulta.assunto === "string" ? consulta.assunto.trim().slice(0, 100) : "";
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const busca = normalizar(assunto);
  const resultados = registros.filter(r =>
    (!ano || r.data.startsWith(ano)) && (!tipo || atividade(r) === tipo) &&
    (!busca || normalizar([r.titulo, r.resumo, atividade(r), ...(r.detalhes ?? []).map(d => d.texto)].join(" ")).includes(busca))
  );
  const origemLista = veioDosAcompanhados ? "acompanhados" : "escolher";
  const contextoOrigem = "&" + new URLSearchParams({ origem: origemLista, ano, tipo, assunto }).toString();
  const bio = dossie?.biografia;
  const perfil = [
    ["Naturalidade", bio?.naturalidade],
    ["Formação", bio?.formacao],
    ["Atuação profissional", bio?.atividadeProfissional],
  ].filter(([, valor]) => valor);
  const marcos = registros.filter(r => r.tipo === "Eleições" || r.tipo === "Trajetória" || r.categoria === "Trajetória")
    .sort((a, b) => a.data.localeCompare(b.data));
  const filtrando = Boolean(ano || tipo || assunto);
  const comFiltros = consulta.ordem || filtrando;
  return (
    <main className={styles.pagina} aria-label="Conhecer">
      <div className="mx-auto max-w-2xl">
      <header className="mb-5 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl"><Link href="/politicos">Políticos</Link></h1>
        <p className="mt-1 text-lg font-bold">Conhecer</p>
      </header>
      <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-[#30455d] bg-[#0C192B] py-2">
        <div className={styles.foto}><CandidatePhoto id={politico.id} name={politico.nomeUrna} /></div>
        <h2 className="min-w-0 flex-1 break-words font-extrabold leading-tight sm:text-xl">{politico.nomeUrna}</h2>
        <Link
          href={veioDosAcompanhados ? "/politicos/acompanhados" : `/politicos?perfil=${politico.id}`}
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-[#F4C64D] hover:underline"
        >← Voltar</Link>
      </div>

      <nav aria-label="Conhecer" className="mt-4 grid gap-3 sm:grid-cols-2">
        <a href="#ficha-politica" className={`${styles.linkFicha} rounded-xl bg-[#24364B] p-4 text-sm`}>
          <strong className="block text-lg text-[#F4C64D]">Ficha Política</strong>
          Quem é essa pessoa?
        </a>
        <a href="#cronologia-titulo" className={`${styles.linkCronologia} rounded-xl bg-[#24364B] p-4 text-sm`}>
          <strong className="block text-lg text-[#F4C64D]">Cronologia</strong>
          O que essa pessoa tem feito e como tem atuado publicamente?
        </a>
      </nav>

      <section id="ficha-politica" data-publicacao-texto tabIndex={-1} aria-labelledby="titulo-ficha" className={`${styles.painel} ${styles.ficha} mt-6 space-y-4 break-words`}>
        <h2 id="titulo-ficha" className="text-2xl font-extrabold">Ficha Política</h2>
        <PublicacaoAudioButton rootId="ficha-politica" titulo={`Ficha política — ${politico.nomeUrna}`} rotulo="Ouvir ficha política"/>
        <p className="font-semibold">{politico.nomeCompleto || politico.nomeUrna}</p>
        {perfil.length > 0 ? (
          <dl className="space-y-3 leading-6">
            {perfil.map(([rotulo, valor]) => <div key={rotulo}>
              <dt className="font-semibold text-[#F4C64D]">{rotulo}</dt>
              <dd>{valor}</dd>
            </div>)}
          </dl>
        ) : (dossie?.emPoucasLinhas || bio?.paragrafos?.[0]) && (
          <p className="leading-6">{dossie?.emPoucasLinhas || bio?.paragrafos?.[0]}</p>
        )}
        {marcos.length > 0 && (
          <div>
            <h3 className="text-lg font-bold">Trajetória política</h3>
            <ol className="mt-2 divide-y divide-slate-700">
              {marcos.map(m => <li key={m.chave} className="flex flex-wrap gap-x-4 py-2">
                <span className="font-bold text-[#F4C64D]">{m.rotulo}</span>
                {m.titulo}
              </li>)}
            </ol>
          </div>
        )}
        {dossie?.biografia?.paragrafos?.length ? (
          <details data-leitura-expandir className="space-y-3 leading-6 text-slate-200">
            <summary className="cursor-pointer font-bold text-[#F4C64D]">Biografia e fontes</summary>
            {dossie.biografia.paragrafos.map((texto, i) => <p key={i}>{texto}</p>)}
            {dossie.biografia.fontes.filter(f => /^https?:\/\//.test(f.url)).map((f, i) => (
              <a key={i} href={f.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-[#F4C64D] underline">
                Fonte da biografia: {f.titulo}
              </a>
            ))}
          </details>
        ) : <p className="text-sm text-slate-300">Ainda não há biografia disponível. Veja os registros eleitorais e a cronologia.</p>}
        <div className="rounded-xl border border-[#30455d] p-4">
          <h3 className="font-bold">Candidatura de {politico.eleicao}</h3>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-300">Cargo disputado</dt><dd>{formatarCargo(politico.cargo)}</dd></div>
            <div><dt className="text-slate-300">Partido na eleição</dt><dd>{politico.partido || politico.siglaPartido || "Não informado"}</dd></div>
            <div><dt className="text-slate-300">Nome na urna</dt><dd>{politico.nomeUrna}</dd></div>
            <div><dt className="text-slate-300">Resultado eleitoral</dt><dd>{rotuloResultado2026(politico)}</dd>{politico.resultadoEleitoral && <dd className="mt-1 text-xs text-slate-300">Turno: {politico.resultadoEleitoral.turno}º · Fonte gerada em {politico.resultadoEleitoral.geradoEmTse}</dd>}</div>
          </dl>
          <a className="mt-3 block text-sm text-[#F4C64D] underline" href={FONTE_RESULTADO_TSE_2026} target="_blank" rel="noopener noreferrer">Consultar base oficial de resultados do TSE</a>
          {/^https?:\/\//.test(politico.fonteOficial) && (
            <a className="mt-3 inline-block text-sm text-[#F4C64D] underline" href={politico.fonteOficial} target="_blank" rel="noopener noreferrer">Consultar fonte eleitoral</a>
          )}
        </div>
      </section>

      <section id="cronologia-titulo" data-publicacao-texto tabIndex={-1} aria-labelledby="titulo-atividades" className={`${styles.painel} ${styles.cronologia} ${comFiltros ? styles.padrao : ""} mt-6 break-words`}>
        <h2 id="titulo-atividades" className="text-2xl font-extrabold text-white">Cronologia</h2>
        <div className="mt-3"><PublicacaoAudioButton rootId="cronologia-titulo" titulo={`Cronologia — ${politico.nomeUrna}`} rotulo="Ouvir cronologia"/></div>
        <p className="mt-2 text-sm text-slate-300" aria-live="polite">
          <strong className="text-white">{resultados.length} {resultados.length === 1 ? "registro encontrado" : "registros encontrados"}{filtrando ? ` de ${registros.length}` : ""}.</strong>{" "}
          Atividades e conduta pública, dentro e fora dos mandatos. A cobertura ainda é parcial; a ausência de registros não demonstra ausência de atuação. Consulte as fontes de cada registro.
        </p>
        <aside className="mt-4 rounded-xl border border-[#30455d] bg-[#14253A] p-4 text-sm">
          <h3 className="font-bold text-white">Cobertura de fiscalização desta ficha</h3>
          {atuacao && (atuacao.totalVotacoes > 0 || atuacao.totalProposicoes > 0) ? (
            <>
              <dl className="mt-3 grid grid-cols-2 gap-3">
                <div><dt className="text-slate-300">Votações registradas</dt><dd className="text-2xl font-bold text-[#F4C64D]">{atuacao.totalVotacoes.toLocaleString("pt-BR")}</dd></div>
                <div><dt className="text-slate-300">Proposições registradas</dt><dd className="text-2xl font-bold text-[#F4C64D]">{atuacao.totalProposicoes.toLocaleString("pt-BR")}</dd></div>
              </dl>
              {periodoAtuacao && <p className="mt-3 text-slate-300">Período dos registros: {periodoAtuacao}.</p>}
              <p className="mt-1 text-slate-300">Data mais recente de atualização dos arquivos: {rotuloData(atuacao.atualizadoEm.slice(0,10))}.</p>
              {(semVoto > 0 || semEmenta > 0) && <p className="mt-2 text-slate-200">{semVoto > 0 ? `${semVoto} registro(s) sem voto individual informado. ` : ""}{semEmenta > 0 ? `${semEmenta} proposição(ões) sem ementa informada. ` : ""}Essas lacunas não são interpretadas como posição política.</p>}
              <p className="mt-2 text-slate-300">Inclui atuação em mandatos anteriores, quando documentada. Não é uma medida de produtividade, presença ou mandato atual.</p>
            </>
          ) : <p className="mt-2 text-slate-300">Ainda não há votos nominais ou proposições importados para esta ficha. Isso não demonstra ausência de atuação. Cargos do Executivo exigem outras evidências, como atos e execução de políticas públicas.</p>}
          {atuacao?.vinculoSenado && <p className="mt-3 text-slate-300">Recorte de votos nominais públicos do Senado em 2026. Vínculo cadastral conferido em {rotuloData(atuacao.vinculoSenado.verificadoEm)}. <a className="text-[#F4C64D] underline" href={`https://www25.senado.leg.br/web/senadores/senador/-/perfil/${atuacao.vinculoSenado.codigoParlamentar}`} target="_blank" rel="noopener noreferrer">Perfil institucional no Senado (mandato histórico)</a>.</p>}
          {diretorio && <a href={diretorio.url} target="_blank" rel="noopener noreferrer" className="mt-3 block text-[#F4C64D] underline">{diretorio.titulo} (consulta institucional)</a>}
          <Link href="/politicos/cobertura" className="mt-3 block text-[#F4C64D] underline">Ver a cobertura geral do projeto</Link>
        </aside>
        {fonteOficial && <aside className="mt-3 rounded-lg border border-[#30455d] p-3 text-sm"><p className="font-semibold text-white">Fiscalize também na fonte oficial</p><p className="mt-1 text-slate-300">{fonteOficial.descricao} A consulta externa pode conter registros ainda não importados.</p><a href={fonteOficial.perfilUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[#F4C64D] underline">{fonteOficial.perfilTitulo}</a></aside>}
        {registrosEditoriaisIndisponiveis && <p role="status" className="mt-2 text-sm text-slate-300">Alguns registros editoriais estão temporariamente indisponíveis.</p>}
        {filtrando && (
          <p className="mt-2 text-sm">
            {[ano, tipo, assunto].filter(Boolean).join(" · ")}{" "}
            <Link className="ml-2 text-[#F4C64D] underline" href={`?origem=${origemLista}&ordem=${ordem}#cronologia-titulo`}>Limpar filtros</Link>
          </p>
        )}
        <details data-editorial-ignore className="mt-3" key={contextoOrigem}>
          <summary className="w-fit cursor-pointer py-3 text-sm font-bold text-[#F4C64D]">Filtrar registros</summary>
        <form action={`/politicos/historico/${id}#cronologia-titulo`} method="get" className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#152d45] p-4 text-sm">
          <input type="hidden" name="origem" value={origemLista} />
          <input type="hidden" name="ordem" value={ordem} />
          <label>Ano
            <select name="ano" defaultValue={ano} className="mt-1 block min-h-11 w-full rounded-lg bg-[#24364B] px-2">
              <option value="">Todos</option>
              {anos.map(a => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label>Atividade
            <select name="tipo" defaultValue={tipo} className="mt-1 block min-h-11 w-full rounded-lg bg-[#24364B] px-2">
              <option value="">Todas</option>
              {tipos.map(t => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="col-span-2">Assunto
            <input name="assunto" type="search" maxLength={100} defaultValue={assunto} placeholder="Ex. saúde, moradia, cultura" className="mt-1 block min-h-11 w-full rounded-lg bg-[#24364B] px-3" />
          </label>
          <button className="min-h-11 rounded-lg bg-[#F4C64D] font-bold text-[#0C192B]">Filtrar</button>
          <Link className="my-auto text-center underline" href={`?origem=${origemLista}&ordem=${ordem}#cronologia-titulo`}>Limpar filtros</Link>
        </form>
        </details>
        <nav aria-label="Ordenar histórico por data" className="mt-1 flex gap-2">
          <Link
            href={`?ordem=desc${contextoOrigem}#cronologia-titulo`}
            aria-current={ordem === "desc" ? "page" : undefined}
            className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 py-2 text-center text-sm font-semibold transition-colors sm:flex-none ${ordem === "desc" ? "border-[#ffd333] bg-[#ffd333] text-[#071827]" : "border-[#4a6178] bg-[#152d45] text-white hover:border-[#ffd333]"}`}
          >
            ↓ Mais recentes
          </Link>
          <Link
            href={`?ordem=asc${contextoOrigem}#cronologia-titulo`}
            aria-current={ordem === "asc" ? "page" : undefined}
            className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 py-2 text-center text-sm font-semibold transition-colors sm:flex-none ${ordem === "asc" ? "border-[#ffd333] bg-[#ffd333] text-[#071827]" : "border-[#4a6178] bg-[#152d45] text-white hover:border-[#ffd333]"}`}
          >
            ↑ Mais antigos
          </Link>
        </nav>
        {registros.length === 0 ? (
          <p className="mt-5 rounded-xl bg-[#152d45] p-5 leading-7 text-slate-200">Ainda não há registros históricos suficientes para apresentar uma cronologia deste político.</p>
        ) : resultados.length === 0 ? (
          <p className="mt-4">Nenhum registro corresponde aos filtros. Tente outro assunto ou limpe os filtros.</p>
        ) : (
          <ol className="mt-4 space-y-4 border-l-2 border-[#d7b43a] pl-5">
            {resultados.map(registro => (
              <li key={registro.chave} className="relative rounded-xl border border-[#30455d] bg-[#152d45] p-5">
                <span aria-hidden="true" className="absolute -left-[29px] top-5 h-3 w-3 rounded-full bg-[#ffd333]" />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-sm font-bold text-[#ffd333]">{registro.rotulo}</span>
                  <span className="text-xs font-medium text-slate-400">{registro.tipo ? `${registro.tipo} · ` : ""}{registro.categoria}</span>
                </div>
                <h3 className="mt-3 text-lg font-bold leading-6 text-white">{registro.titulo}</h3>
                {registro.resumo && <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-200">{registro.resumo}</p>}
                {registro.votacaoCamara && <ContextoVotacaoCamara id={registro.votacaoCamara.id} fonte={registro.votacaoCamara.fonte} />}
                {(registro.detalhes?.length ?? 0) > 0 && (
                  <details data-leitura-expandir className="mt-4 rounded-lg border border-[#354d62] px-3 py-2">
                    <summary className="cursor-pointer text-sm font-semibold text-[#ffd333]">Ver contexto, respostas e desdobramentos</summary>
                    <div className="mt-3 space-y-3">
                      {registro.detalhes?.map((item, indice) => (
                        <div key={indice}>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{item.titulo}</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-200">{item.texto}</p>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
                <div className="mt-4 flex flex-col items-start gap-2">
                  {registro.fontes.filter(fonte => /^https?:\/\//.test(fonte.url)).map((fonte, indice) => (
                    <a key={`${fonte.url}-${indice}`} href={fonte.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[#ffd333] underline underline-offset-4">
                      Consultar fonte: {fonte.titulo}
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
          </div>
    </main>
  );
}

