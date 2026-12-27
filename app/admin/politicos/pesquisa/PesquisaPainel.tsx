"use client";
import ParlamentoFederal from "./ParlamentoFederal";
import CentralVerificacao from "./CentralVerificacao";
import RedesEleitos from "./RedesEleitos";
import FontesPolitico from "./FontesPolitico";
import ColetaAutomatica from "./ColetaAutomatica";
import { useState, type FormEvent } from "react";
import { verificacoesPesquisa, type PendenciaPesquisa } from "@/lib/eleicoes/pesquisa-publica";
type Pessoa = { id: string; nomeUrna: string; nomeCompleto: string; uf: string; cargoLabel: string; pessoaPoliticaId?: string | null };
type AcervoRef = {chave:string; titulo:string; url:string; fonte:string; publicadaEm:string|null; localizadaEm:string; situacao:string};
type Resultado = {
  consultadaEm: string;
  pendencias: (PendenciaPesquisa & {fonte:string})[];
  acervo: {estado:"disponivel"|"indisponivel"|"ainda-nao-iniciado"|"preview"; referencias:AcervoRef[]; mais:boolean};
  fontes: {nome:string; estado:"consultada"|"indisponivel"; publicacoes:number; referencias:number}[];
};
const dataPesquisa = (data?:string|null) => data ? new Date(data).toLocaleDateString("pt-BR", {timeZone:"America/Sao_Paulo"}) : "Data não informada";
const situacaoAcervo: Record<string,string> = {"aguardando-revisao":"Aguardando revisão", selecionada:"Selecionada na triagem", descartada:"Descartada na triagem"};

export default function PesquisaPainel() {
  const [nome, setNome] = useState("");
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [selecionada, setSelecionada] = useState<Pessoa | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [buscou, setBuscou] = useState(false);
  const [ferramentasMontadas,setFerramentasMontadas] = useState(false);
  const [coletaMontada,setColetaMontada] = useState(false);
  async function buscar(e: FormEvent) {
    e.preventDefault();
    if (ocupado || nome.trim().length < 2) return;
    setOcupado(true); setErro(""); setResultado(null); setSelecionada(null); setPessoas([]); setBuscou(false);
    try {
      const r = await fetch("/api/candidatos/buscar?" + new URLSearchParams({nome: nome.trim()}), {cache:"no-store"});
      if (!r.ok) throw new Error();
      const dados = await r.json();
      setPessoas(dados.resultados); setBuscou(true);
    } catch { setErro("Não foi possível buscar na base eleitoral."); }
    finally { setOcupado(false); }
  }
  async function consultar(pessoa: Pessoa) {
    if (ocupado) return;
    setSelecionada(pessoa);
    setOcupado(true); setErro(""); setResultado(null);
    try {
      const r = await fetch("/api/admin/pesquisa-publica?" + new URLSearchParams({id: pessoa.id}), {method:"POST",cache:"no-store"});
      const dados = await r.json();
      if (!r.ok) { setErro(dados.erro ?? "Falha na consulta."); return; }
      setResultado(dados);
    } catch { setErro("Falha na consulta. Tente novamente."); }
    finally { setOcupado(false); }
  }
  return <div className="mt-6 space-y-5">
    <p className="text-sm text-black/70">Digite o nome e selecione a pessoa na base eleitoral. A pesquisa consulta seu nome público e completo no acervo já coletado e nas fontes recentes, sem depender de perfis cadastrados.</p>
    <p className="text-xs text-black/60">Referências identificadas pelo índice <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer" className="text-blue-800 underline">Projeto GDELT</a> são pistas de pesquisa, não fatos confirmados. O índice cobre notícias, não toda a internet.</p>
    <form onSubmit={buscar} className="flex gap-2">
      <input aria-label="Nome da figura política" className="min-w-0 flex-1 rounded-lg border border-black/20 bg-white p-3" value={nome} onChange={e=>setNome(e.target.value)} minLength={2} maxLength={120} required disabled={ocupado} placeholder="Nome da figura política"/>
      <button disabled={ocupado} className="rounded-lg bg-[#075cf0] px-5 font-semibold text-white disabled:opacity-50">Buscar</button>
    </form>
    {buscou && !pessoas.length && <p>Nenhum nome encontrado na base eleitoral.</p>}
    {pessoas.length>0 && <div className="space-y-2">{pessoas.map(p=><button key={p.id} disabled={ocupado} onClick={()=>void consultar(p)} aria-pressed={selecionada?.id===p.id} className={"block w-full rounded-lg border p-3 text-left "+(selecionada?.id===p.id?"border-blue-600 bg-blue-50":"border-black/10 bg-white")}><strong>{p.nomeUrna}</strong> — {p.nomeCompleto}<span className="block text-sm">{p.cargoLabel} · {p.uf} (candidatura)</span></button>)}<p className="text-xs">Até 40 resultados. Refine o nome se necessário.</p></div>}
    {selecionada && <section className="rounded-xl border border-black/10 bg-white p-4">
      <h2 className="text-lg font-bold">{selecionada.nomeUrna}</h2>
      <p className="text-sm text-black/70">{selecionada.nomeCompleto} · {selecionada.cargoLabel} · {selecionada.uf}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={ocupado} onClick={()=>void consultar(selecionada)} className="rounded-lg bg-[#075cf0] px-4 py-3 font-semibold text-white disabled:opacity-50">Consultar novamente</button>
      </div>
      <PesquisaWeb pessoa={selecionada} />
    </section>}
    {ocupado && <p role="status">Pesquisando…</p>}
    {erro && <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-900">{erro}</p>}
    {resultado && <section className="space-y-4" aria-live="polite">
      <h2 className="text-xl font-bold">Referências encontradas</h2>
      <p className="text-sm">Consulta em {new Date(resultado.consultadaEm).toLocaleString("pt-BR", {timeZone:"America/Sao_Paulo"})}. Os resultados indicam possíveis menções, não necessariamente atividades ou fatos confirmados. Nenhum resultado novo é armazenado ou publicado por esta consulta.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-white p-4"><strong className="text-xl">{resultado.acervo.referencias.length}{resultado.acervo.mais?"+":""}</strong><p className="text-sm">Referências no acervo</p></div>
        <div className="rounded-lg bg-white p-4"><strong className="text-xl">{resultado.pendencias.length}</strong><p className="text-sm">Possíveis referências recentes fora do resultado do acervo</p></div>
      </div>
      {resultado.acervo.estado!=="disponivel" && <p className="rounded-lg bg-amber-50 p-3 text-sm">{resultado.acervo.estado==="preview"?"O acervo só está disponível em produção.":resultado.acervo.estado==="ainda-nao-iniciado"?"O acervo ainda não foi iniciado.":"Não foi possível consultar o acervo."} Isso não indica ausência de referências.</p>}
      <details className="rounded-lg bg-white p-4">
        <summary className="cursor-pointer font-semibold">{resultado.fontes.filter(f=>f.estado==="consultada").length} de {resultado.fontes.length} fontes recentes consultadas</summary>
        <ul className="mt-3 space-y-2 text-sm">{resultado.fontes.map(f=><li key={f.nome}>{f.nome} — {f.estado==="consultada"?`${f.publicacoes} itens examinados · ${f.referencias} possíveis menções`:"Indisponível"}</li>)}</ul>
      </details>
      {resultado.acervo.mais && <p className="text-sm">Exibindo até 100 referências do acervo, por data de publicação e coleta.</p>}
      {resultado.acervo.referencias.length>0 && <div className="space-y-2">
        <h3 className="font-bold">Acervo de referências</h3>
        {resultado.acervo.referencias.map(r=><article key={r.chave} className="rounded-lg bg-white p-4">
          <h4 className="font-semibold">{r.titulo}</h4>
          <p className="mt-1 text-sm">{r.fonte} · {dataPesquisa(r.publicadaEm)}</p>
          <p className="mt-1 text-sm">{situacaoAcervo[r.situacao]??"Situação a conferir"}</p>
          <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-blue-800 underline">Consultar fonte original</a>
        </article>)}
      </div>}
      {resultado.pendencias.length>0 && <div className="space-y-2">
        <h3 className="font-bold">Possíveis menções recentes</h3>
        {resultado.pendencias.map(p=><article key={p.chave} className="rounded-lg bg-white p-4">
          <h4 className="font-semibold">{p.descoberta.titulo}</h4>
          <p className="mt-1 text-sm">{p.fonte} · {dataPesquisa(p.descoberta.publicadaEm)}</p>
          <a href={p.descoberta.fonteUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-blue-800 underline">Consultar fonte original</a>
          <details className="mt-3"><summary className="cursor-pointer font-semibold">Verificações necessárias</summary><ul className="list-disc pl-6 text-sm">{p.verificacoes.map(v=><li key={v}>{v}</li>)}</ul></details>
        </article>)}
      </div>}
      {!resultado.acervo.referencias.length&&!resultado.pendencias.length&&<p className="rounded-lg bg-white p-4 text-sm">Nenhuma referência retornada pelas consultas concluídas. Isso não significa ausência de atividades; amplie a pesquisa para outras fontes.</p>}
    </section>}
    <details className="rounded-xl border border-black/10 bg-white p-4">
      <summary className="cursor-pointer font-semibold text-blue-800">Pesquisa histórica e registro de referências</summary>
      <PesquisaHistorica selecionada={selecionada} />
    </details>
    <details className="rounded-xl border border-black/10 bg-white p-4" onToggle={e=>{if(e.currentTarget.open)setFerramentasMontadas(true);}}>
      <summary className="cursor-pointer font-semibold text-blue-800">Ferramentas complementares: sites, perfis e verificação</summary>
      {ferramentasMontadas && <>
        {selecionada && <FontesPolitico key={selecionada.id} pessoa={selecionada} />}
        <RedesEleitos />
        <ParlamentoFederal />
        <CentralVerificacao />
      </>}
    </details>
    <details className="rounded-xl border border-black/10 bg-white p-4" onToggle={e=>{if(e.currentTarget.open)setColetaMontada(true);}}>
      <summary className="cursor-pointer font-semibold text-blue-800">Coleta automática e fila editorial</summary>
      {coletaMontada && <ColetaAutomatica />}
    </details>
  </div>;
}

function PesquisaWeb({pessoa}:{pessoa:Pessoa}) {
  const nome = (valor:string) => '"' + valor.replace(/"/g,"").trim() + '"';
  const publico = nome(pessoa.nomeUrna), completo = nome(pessoa.nomeCompleto);
  const consulta = publico===completo ? publico : "(" + publico + " OR " + completo + ")";
  const buscar = (q:string, noticias=false) => "https://www.google.com/search?" + new URLSearchParams(noticias?{q,tbm:"nws"}:{q}).toString();
  const redes = [["YouTube","youtube.com"],["Instagram","instagram.com"],["Facebook","facebook.com"],["X","x.com"],["TikTok","tiktok.com"]] as const;
  const link = "rounded-lg border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800";
  return <div className="mt-4 border-t border-black/10 pt-4">
    <h3 className="font-bold">Ampliar a pesquisa na web</h3>
    <p className="mt-1 text-sm text-black/70">Links de busca por nome. Abrem resultados externos, inclusive publicações de terceiros, sem cadastro de contas. Não são consultados automaticamente neste painel.</p>
    <div className="mt-3 flex flex-wrap gap-2">
      <a href={buscar(consulta)} target="_blank" rel="noopener noreferrer" className={link}>Web</a>
      <a href={buscar(consulta,true)} target="_blank" rel="noopener noreferrer" className={link}>Notícias</a>
      <a href={buscar(consulta+" ("+pessoa.uf+" OR "+pessoa.cargoLabel+")")} target="_blank" rel="noopener noreferrer" className={link}>Com contexto eleitoral</a>
      <a href={buscar(consulta+" (site:leg.br OR site:gov.br)")} target="_blank" rel="noopener noreferrer" className={link}>Fontes oficiais</a>
      {redes.map(([rotulo,dominio])=><a key={dominio} href={buscar(consulta+" site:"+dominio)} target="_blank" rel="noopener noreferrer" className={link}>{rotulo}</a>)}
    </div>
  </div>;
}

const campo = "mt-1 block w-full rounded-lg border border-black/20 bg-white p-3 text-[#151515]";

function PesquisaHistorica({ selecionada }: { selecionada: Pessoa | null }) {
  const [nomePublico, setNomePublico] = useState("");
  const [vinculo, setVinculo] = useState<Pessoa | null>(null);
  const [ano, setAno] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const nomeBusca = nomePublico.trim().replace(/"/g, "");
  const buscaValida = nomeBusca.length >= 2 && (!ano || /^[12]\d{3}$/.test(ano));
  const consulta = '"' + nomeBusca + '"' + (ano ? " " + ano : "");
  const buscar = (termo: string) => "https://www.google.com/search?q=" + encodeURIComponent(termo);

  function preparar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(""); setMensagem("");
    const dados = new FormData(e.currentTarget);
    const ler = (chave: string) => String(dados.get(chave) ?? "").trim();
    const nome = nomePublico.trim();
    if (nome.length < 2 || !ler("identificacao") || !ler("titulo") || !ler("fonteNome")) {
      setErro("Informe o nome, o contexto de identificação, o título e o nome da fonte."); return;
    }
    let url: URL;
    try {
      url = new URL(ler("fonteUrl"));
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new Error();
    } catch {
      setErro("Informe um endereço público válido da fonte, sem credenciais."); return;
    }
    url.hash = "";
    for (const chave of Array.from(url.searchParams.keys())) {
      if (/^utm_/i.test(chave) || ["fbclid", "gclid"].includes(chave.toLowerCase())) url.searchParams.delete(chave);
    }
    const arquivo = {
      versao: 1,
      estado: "aguardando-revisao",
      coletadaEm: new Date().toISOString(),
      pessoa: {
        nomePublico: nome,
        candidaturaId: vinculo?.id ?? null,
        pessoaPoliticaId: vinculo?.pessoaPoliticaId ?? null,
        contextoIdentificacao: ler("identificacao"),
      },
      referencia: {
        titulo: ler("titulo"),
        fonte: { titulo: ler("fonteNome"), url: url.href },
        publicadaEm: ler("publicadaEm") || null,
        dataOuPeriodoDoFato: ler("dataFato") || null,
        notaEditorial: ler("nota") || null,
      },
      contextoAtuacao: {
        situacaoMandato: ler("mandato"),
        ambiente: ler("ambiente"),
      },
      verificacoes: verificacoesPesquisa,
    };
    const objeto = URL.createObjectURL(new Blob([JSON.stringify(arquivo, null, 2)], { type: "application/json;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = objeto; link.download = "fora-da-pauta-referencia-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(objeto), 1000);
    setMensagem("Arquivo de referência preparado para download. Nenhum registro foi publicado ou enviado ao servidor.");
  }

  return <section className="mt-7 rounded-xl border border-black/10 bg-white p-4 sm:p-6">
    <h2 className="text-xl font-bold">Pesquisa histórica e referências externas</h2>
    <p className="mt-2 text-sm leading-6 text-black/65">Pesquise acontecimentos de qualquer período, dentro e fora de mandatos, inclusive de figuras públicas ainda não cadastradas. Os resultados da busca externa precisam de verificação editorial.</p>
    <form onSubmit={preparar} className="mt-5 space-y-4">
      {selecionada && <button type="button" className="text-sm font-semibold text-blue-800 underline" onClick={() => { setNomePublico(selecionada.nomeUrna); setVinculo(selecionada); setMensagem(""); setErro(""); }}>Usar pessoa selecionada: {selecionada.nomeUrna}</button>}
      <label className="block text-sm font-semibold">Nome público
        <input value={nomePublico} onChange={e => { setNomePublico(e.target.value); setVinculo(null); setMensagem(""); }} required minLength={2} maxLength={120} className={campo} />
      </label>
      {vinculo && <p className="text-sm">Candidatura selecionada: {vinculo.nomeCompleto} · {vinculo.uf}. {vinculo.pessoaPoliticaId ? "Identidade política vinculada." : "Identidade permanente ainda não confirmada."}</p>}
      <label className="block text-sm font-semibold">Contexto para distinguir homônimos
        <input name="identificacao" required maxLength={240} placeholder="Ex.: ex-prefeito de uma cidade, atuação em movimento público" className={campo} />
      </label>
      <label className="block text-sm font-semibold">Ano para a pesquisa (opcional)
        <input value={ano} onChange={e => setAno(e.target.value)} inputMode="numeric" maxLength={4} placeholder="Ex.: 2018" className={campo} />
      </label>
      {buscaValida && <div className="flex flex-wrap gap-3">
        <a href={buscar(consulta)} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#075cf0] px-4 py-3 text-sm font-semibold text-white">Pesquisar na web</a>
        <a href={buscar(consulta + " site:agenciabrasil.ebc.com.br")} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-blue-700 px-4 py-3 text-sm font-semibold text-blue-800">Pesquisar na Agência Brasil</a>
      </div>}
      <div className="border-t border-black/10 pt-4">
        <h3 className="font-bold">Preparar referência para revisão</h3>
        <p className="mt-1 text-sm text-black/65">Registre apenas material público de relevância política. O arquivo não será inserido automaticamente na cronologia.</p>
      </div>
      <label className="block text-sm font-semibold">Título da referência
        <input name="titulo" required maxLength={240} className={campo}/>
      </label>
      <label className="block text-sm font-semibold">Nome da fonte
        <input name="fonteNome" required maxLength={180} className={campo}/>
      </label>
      <label className="block text-sm font-semibold">Endereço da fonte original
        <input name="fonteUrl" type="url" required maxLength={2000} placeholder="https://" className={campo}/>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">Data da publicação (se conhecida)
          <input name="publicadaEm" type="date" className={campo}/>
        </label>
        <label className="block text-sm font-semibold">Data ou período do acontecimento (se conhecido)
          <input name="dataFato" maxLength={100} placeholder="Ex.: março de 2018" className={campo}/>
        </label>
        <label className="block text-sm font-semibold">Mandato na data do fato
          <select name="mandato" defaultValue="nao-confirmada" className={campo}>
            <option value="nao-confirmada">Não confirmado</option><option value="em-exercicio">Em exercício</option><option value="sem-mandato">Sem mandato</option>
          </select>
        </label>
        <label className="block text-sm font-semibold">Ambiente da atividade
          <select name="ambiente" defaultValue="nao-confirmado" className={campo}>
            <option value="nao-confirmado">Não confirmado</option><option value="institucional">Institucional</option><option value="externo">Externo ao ambiente institucional</option>
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold">Notas de pesquisa (opcional)
        <textarea name="nota" maxLength={2000} rows={4} placeholder="Contexto, pontos a confirmar, respostas e outras fontes." className={campo}/>
      </label>
      <button type="submit" className="rounded-lg bg-[#075cf0] px-5 py-3 font-semibold text-white">Baixar referência para revisão</button>
      {erro && <p role="alert" className="text-sm text-red-800">{erro}</p>}
      {mensagem && <p role="status" className="text-sm text-green-800">{mensagem}</p>}
    </form>
  </section>;
}
