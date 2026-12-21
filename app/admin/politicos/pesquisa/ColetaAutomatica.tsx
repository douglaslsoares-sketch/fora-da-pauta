"use client";
import { useEffect, useState } from "react";
import { UNIDADES_FEDERATIVAS, FONTES_ESTADUAIS, REGIOES } from "@/lib/eleicoes/fontes-estaduais";
import { NATUREZAS_APURACAO, impedimentoPublicacao, validarRascunhoAtividade, type ComandoPublicacao, type EstadoPublicacaoAtividade, type RascunhoAtividade, type RascunhoSalvo, type NaturezaApuracao } from "@/lib/eleicoes/rascunho-atividade-modelo";

type ResumoAcervo = {periodo:string;paginasConcluidas:number;paginasTotal:number;estado:string;publicacoes:number;referencias:number};
type Fonte = {uf?:string;diagnosticoLista?:string|null;ultimaConsulta?:string|null;ultimaTentativa?:string|null;somenteAcervo?:boolean;acervo?:ResumoAcervo;acervos?:ResumoAcervo[];nome: string; estado: string; publicacoes: number; referencias: number; corposLidos?:number; corposIndisponiveis?:number; corposJaLidos?:number; corposPendentes?:number; corposSemRota?:number; diagnosticosCorpo?:Record<string,number>; corposNaFila?:number; retomadasLidas?:number; retomadasIndisponiveis?:number; retomadasReferencias?:number};
type Situacao = "aguardando-revisao" | "selecionada" | "descartada";
type Apuracao = {estado:string;notas:string};
type ItemAnalise = {id?:string;apuracao?:Apuracao;indireta?:boolean;atividade:string;evidencia:string;sugestao:string|null;contexto?:string};
type Analise = {atividades?:ItemAnalise[];estado:"possivel-atividade"|"somente-mencao"|"texto-indisponivel";atividade:string|null;evidencia:string|null;sugestao?:string|null;diagnostico?:string|null};
type Referencia = { publicacao?:EstadoPublicacaoAtividade|null; rascunho?:RascunhoSalvo|null; analise?:Analise|null; chave:string; nome:string; nomeCompleto?:string|null; uf?:string|null; titulo:string; fonte:string; fonte_url:string; publicada_em:string|null; eleito_2026:boolean; situacao:Situacao; motivo?:string|null; mandato?:string|null; ambiente?:string|null; revisada_em?:string|null };
type Decisao = { chave:string; situacao:Situacao; apuracao?:(Apuracao & {chave:string;id:string}); motivo?:string; mandato?:string; ambiente?:string };
const rotulos: Record<Situacao,string> = {"aguardando-revisao":"Pendentes","selecionada":"Para apuração","descartada":"Descartadas"};
const motivos = {homonimo:"Homônimo", "sem-relevancia":"Sem relevância pública",duplicada:"Referência repetida",outro:"Outro motivo"};
type Fila = {
  estado: string; total: number;
  ultima: {concluida_em: string; pessoas: number; eleitos: number; novas: number; fontes: Fonte[]} | null;
  referencias: Referencia[];
  contagens?: Partial<Record<Situacao,number>>;
  rascunhosDisponiveis?:boolean;
  publicacoesDisponiveis?:boolean;
  resumoAnalise?: Partial<Record<Analise["estado"]|"nao-analisada",number>>|null;
  diagnosticosAnalise?: {fonte:string;motivo:string|null;total:number;exemplos?:{titulo:string;url:string|null;nome:string;nomeCompleto:string|null}[]}[]|null;
};
const nomeAusente="O nome não foi localizado no corpo da matéria.";

function DiagnosticoFila({itens,total}:{itens:Fila["diagnosticosAnalise"];total:number}){
  if(!itens)return <p>Referências a conferir: {total}</p>;
  const grupos=[
    {titulo:"Nome não confirmado",descricao:"O leitor encontrou texto, mas não localizou o nome no corpo da matéria. Confira o título, os créditos, as chamadas relacionadas e possíveis homônimos.",itens:itens.filter(d=>d.motivo===nomeAusente)},
    {titulo:"Falha de leitura",descricao:"Confira a disponibilidade da fonte, o endereço e o formato da página.",itens:itens.filter(d=>d.motivo&&d.motivo!==nomeAusente)},
    {titulo:"Sem diagnóstico",descricao:"Ainda não há motivo registrado para estas referências.",itens:itens.filter(d=>!d.motivo)}
  ];
  return <div className="mt-3 space-y-2">
    {grupos.map(grupo=>{
      const quantidade=grupo.itens.reduce((n,d)=>n+d.total,0);
      if(!quantidade)return <p key={grupo.titulo} className="text-xs text-black/75">{grupo.titulo}: 0</p>;
      return <details key={grupo.titulo} className="rounded-lg border border-black/15 bg-white p-3">
        <summary className="cursor-pointer font-semibold text-blue-800">{grupo.titulo} ({quantidade})</summary>
        <p className="mt-2 text-xs text-black/75">{grupo.descricao} A contagem inclui todas as páginas desta aba.</p>
          <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="border-b border-black/15"><tr><th scope="col" className="p-2">Fonte</th><th scope="col" className="p-2">Motivo</th><th scope="col" className="p-2 text-right">Referências</th></tr></thead>
            <tbody>{grupo.itens.map(d=><tr key={JSON.stringify([d.fonte,d.motivo])} className="border-b border-black/10"><td className="p-2 align-top">{d.fonte}</td><td className="p-2 align-top">
              {d.motivo??"Sem diagnóstico registrado"}
              {!!d.exemplos?.length&&<details className="mt-1">
                <summary className="cursor-pointer font-semibold text-blue-800">
                  {d.total===1?"Ver referência":d.exemplos.length<d.total?"Ver "+d.exemplos.length+" de "+d.total+" referências":"Ver referências"}
                </summary>
                <ul className="mt-1 divide-y divide-black/10">
                  {d.exemplos.map((ex,i)=><li className="py-2" key={i}>
                    <p className="text-xs text-black/80">{ex.nome}{ex.nomeCompleto&&ex.nomeCompleto!==ex.nome?" — "+ex.nomeCompleto:""}</p>
                    {ex.url?<a className="break-words text-blue-800 underline" href={ex.url} target="_blank" rel="noopener noreferrer">{ex.titulo}</a>:<span>{ex.titulo} (link indisponível)</span>}
                  </li>)}
                </ul>
              </details>}
            </td><td className="p-2 text-right align-top tabular-nums">{d.total}</td></tr>)}</tbody>
          </table></div>
      </details>;
    })}
  </div>;
}

export default function ColetaAutomatica() {
  const [fila, setFila] = useState<Fila|null>(null);
  const [pagina, setPagina] = useState(0);
  const [situacao, setSituacao] = useState<Situacao>("aguardando-revisao");
  const [salvando, setSalvando] = useState(false);
  const [analisando,setAnalisando]=useState(false);
  const [versao, setVersao] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  useEffect(() => {
    const controle = new AbortController();
    fetch("/api/admin/coleta-publica?"+new URLSearchParams({pagina:String(pagina),situacao}), {cache:"no-store", signal:controle.signal})
      .then(async r => { const dados = await r.json(); if (!r.ok) throw new Error(dados.erro ?? "Falha na consulta."); return dados as Fila; })
      .then(dados => {setFila(dados);setErro("");})
      .catch(e => {if (!controle.signal.aborted) setErro(e.message);});
    return () => controle.abort();
  }, [pagina, versao, situacao]);
  async function coletar() {
    setCarregando(true); setMensagem(""); setErro("");
    try {
      const resposta = await fetch("/api/admin/coleta-publica",{method:"POST",cache:"no-store"});
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.erro ?? "Falha na coleta.");
      setMensagem(dados.estado === "em-andamento" ? "Já existe uma coleta em andamento. Atualize a fila depois." : Array.isArray(dados.fontes) && dados.fontes.every((f: Fonte)=>f.somenteAcervo||f.estado!=="consultada") ? "Execução registrada, mas nenhuma fonte recente foi consultado com sucesso. Confira também as matérias retomadas abaixo." : "Coleta concluída. "+dados.novas+" novas referências armazenadas para revisão.");
      setPagina(0); setVersao(v=>v+1);
    } catch(e) {setErro(e instanceof Error ? e.message : "Falha na coleta.");}
    finally {setCarregando(false);}
  }
  async function analisar(chave?:string) {
    setAnalisando(true);setErro("");setMensagem("");
    try {
      const resposta=await fetch("/api/admin/coleta-publica/atividade",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(chave?{chave}:{})});
      const dados=await resposta.json();
      if(!resposta.ok) throw new Error(dados.estado==="ocupada"?"Já existe uma coleta ou análise em andamento.":dados.erro??"Não foi possível analisar.");
      setMensagem(dados.analisadas===0?"Nenhuma referência nova para analisar no lote.":"Análise concluída: "+dados.analisadas+" referências, "+dados.possiveis+" com possível atividade. Nenhum fato confirmado ou publicado.");
      setVersao(v=>v+1);
    } catch(e) {setErro(e instanceof Error?e.message:"Falha na análise.");}
    finally {setAnalisando(false);}
  }
  async function revisar(decisao:Decisao) {
    setSalvando(true);setErro("");setMensagem("");
    try {
      const r=await fetch("/api/admin/coleta-publica",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(decisao)});
      const dados=await r.json();
      if (!r.ok) throw new Error(dados.erro ?? "Falha ao salvar triagem.");
      setMensagem("Triagem salva. Nenhuma informação foi publicada.");
      if(!decisao.apuracao&&decisao.mandato===undefined&&decisao.ambiente===undefined){setFila(null);setPagina(0);}
      setVersao(v=>v+1);
    } catch(e) {setErro(e instanceof Error ? e.message : "Falha ao salvar triagem.");}
    finally {setSalvando(false);}
  }
  async function salvarRascunho(rascunho:RascunhoAtividade) {
    setSalvando(true);setErro("");setMensagem("");
    try {
      const r=await fetch("/api/admin/coleta-publica/rascunho",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(rascunho)});
      const dados=await r.json();
      if(!r.ok) throw new Error(dados.erro??"Não foi possível salvar o rascunho.");
      setMensagem("Rascunho editorial salvo. Nada foi publicado.");
      setVersao(v=>v+1);
    } catch(e) {setErro(e instanceof Error?e.message:"Falha ao salvar rascunho.");}
    finally {setSalvando(false);}
  }
  async function alterarPublicacao(comando:ComandoPublicacao) {
    setSalvando(true);setErro("");setMensagem("");
    try {
      const r=await fetch("/api/admin/coleta-publica/publicacao",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(comando)});
      const dados=await r.json();
      if(!r.ok) throw new Error(dados.erro??"Não foi possível concluir a operação.");
      setMensagem(dados.estado==="retirada"?"Registro retirado da cronologia pública. O rascunho foi preservado.":"Registro publicado na cronologia pública.");
      setVersao(v=>v+1);
    }catch(e){setErro(e instanceof Error?e.message:"Falha na operação.");}
    finally{setSalvando(false);}
  }
  return <section className="mt-6 rounded-xl border border-black/10 bg-white p-5">
    <h2 className="text-xl font-bold">Coleta automática</h2>
    <p className="mt-2 text-sm leading-6 text-black/70">A consulta diária cruza títulos, resumos e, em lotes, o corpo das matérias das fontes cadastradas (inclusive as que já saíram da lista de notícias recentes) com a base eleitoral de 2026. Eleitos aparecem primeiro na fila, sem excluir os demais. As referências são possíveis menções, não fatos confirmados nem registros da cronologia. O piloto de acervo histórico da Agência Senado consulta, em etapas, três páginas de cada período selecionado (novembro de 2026, outubro de 2022 e outubro de 2018), sem cobertura integral dos meses. A Agência Estadual de Notícias, comunicação oficial do Governo do Paraná, integra o piloto com uma página da consulta de 1 a 7 de outubro de 2022, sem cobertura integral do intervalo.</p>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" disabled={carregando||salvando||analisando||fila?.estado==="preview"} onClick={coletar} className="rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{carregando?"Consultando fontes…":"Executar coleta agora"}</button>
      <button type="button" onClick={()=>setVersao(v=>v+1)} className="font-semibold text-blue-800 underline">Atualizar fila</button>
    </div>
    {mensagem && <p role="status" className="mt-3 text-sm text-green-800">{mensagem}</p>}
    {erro && <p role="alert" className="mt-3 text-sm text-red-700">{erro}</p>}
    {!fila && !erro && <p className="mt-3 text-sm">Consultando fila…</p>}
    {fila?.estado==="preview" && <p className="mt-3 text-sm">A coleta persistente funciona apenas no painel oficial.</p>}
    {fila?.estado==="ainda-nao-iniciada" && <p className="mt-3 text-sm">A primeira coleta ainda não foi executada. O agendamento diário fará a consulta; também é possível iniciá-la acima.</p>}
    <details className="mt-5 rounded-lg border border-black/10 bg-white p-4">
      <summary className="cursor-pointer font-semibold text-blue-900">Cobertura nacional — 26 estados e Distrito Federal</summary>
      <p className="mt-2 text-sm text-black/70">{FONTES_ESTADUAIS.length} de 27 unidades com fonte oficial em integração inicial · {fila?.ultima?.fontes.filter(f=>f.uf&&f.ultimaConsulta).length??0} com consulta de listagem bem-sucedida registrada. Até seis portais por execução, em rodízio. Onde a fonte legislativa direta ainda não foi integrada, são consultadas notícias do governo estadual, identificadas separadamente. A leitura integral e a cobertura histórica são parciais; uma consulta bem-sucedida não indica que todas as atividades foram localizadas.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REGIOES.map(regiao=><div key={regiao} className="rounded-lg bg-[#f1f3f5] p-3">
          <h3 className="font-semibold">{regiao}</h3>
          <ul className="mt-2 space-y-2 text-sm">{UNIDADES_FEDERATIVAS.filter(u=>u.regiao===regiao).sort((a,b)=>a.estado.localeCompare(b.estado,"pt-BR")).map(u=>{
            const f=fila?.ultima?.fontes.find(f=>f.uf===u.uf);
            return <li key={u.uf}><a href={u.portal} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-800 underline">{u.estado} ({u.uf})</a>{u.fonte&&<a href={u.fonte.url} target="_blank" rel="noopener noreferrer" className="block text-xs text-blue-800 underline">{u.fonte.nome}</a>}<span className="block text-xs text-black/70">{!u.fonte?"Integração em preparação":f?.estado==="erro"||f?.estado==="limite"||f?.diagnosticoLista||(f?.ultimaTentativa&&(!f.ultimaConsulta||f.ultimaTentativa>f.ultimaConsulta))?"Última tentativa: consulta falhou":f?.ultimaConsulta?"Listagem consultada":f?.ultimaTentativa?"Nenhuma consulta bem-sucedida ainda":"Aguardando primeira consulta"}{f?.ultimaConsulta&&" · último sucesso: "+new Date(f.ultimaConsulta).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}{f?.estado==="aguardando"&&" · rodízio"}</span>{f?.diagnosticoLista&&<span className="block text-xs text-amber-800">{f.diagnosticoLista}</span>}</li>;
          })}</ul>
        </div>)}
      </div>
    </details>
    {fila?.ultima && <div className="mt-5 rounded-lg bg-[#f1f3f5] p-4 text-sm">
      <h3 className="font-semibold">Última execução: {new Date(fila.ultima.concluida_em).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</h3>
      <p className="mt-1">{fila.ultima.pessoas.toLocaleString("pt-BR")} candidaturas pesquisadas · {fila.ultima.eleitos.toLocaleString("pt-BR")} eleitos na base · {fila.ultima.novas} novas referências</p>
      <ul className="mt-3 space-y-2">{fila.ultima.fontes.filter(f=>f.estado!=="aguardando"||(f.retomadasLidas??0)+(f.retomadasIndisponiveis??0)>0).map(f=><li key={f.nome}><strong>{f.nome}</strong>: {f.somenteAcervo?"Somente acervo histórico e leitura da fila.":f.estado==="consultada"?<>{f.publicacoes} publicações, {f.referencias} possíveis referências{typeof f.corposLidos==="number"&&<span className="block text-xs text-black/65">Corpo das matérias: {f.corposLidos} lidos nesta coleta · {f.corposJaLidos??0} lidos recentemente · {f.corposIndisponiveis??0} indisponíveis · {f.corposPendentes??0} aguardam leitura ou nova tentativa.{(f.corposSemRota??0)>0&&<> · {f.corposSemRota} publicações fora do formato de leitura integral cadastrado.</>}</span>}</>:f.estado==="limite"?"Limite de referências excedido; fonte não armazenada.":f.estado==="aguardando"?"Aguardando rodízio; retomadas da fila abaixo.":"Falha na consulta; não significa ausência de atividades."} {f.estado==="erro"&&f.diagnosticoLista&&<span className="block text-xs text-amber-800">{f.diagnosticoLista}</span>}{!!Object.keys(f.diagnosticosCorpo??{}).length&&<span className="block text-xs text-black/65">Falhas nas leituras desta coleta: {Object.entries(f.diagnosticosCorpo??{}).map(([motivo,total])=>`${total} — ${motivo}`).join(" · ")}</span>}{typeof f.corposNaFila==="number"&&<span className="block text-xs text-black/65">Fila persistente: {f.corposNaFila} aguardam leitura · {f.retomadasLidas??0} matérias antigas lidas · {f.retomadasIndisponiveis??0} indisponíveis na retomada · {f.retomadasReferencias??0} possíveis referências retomadas.</span>}{(f.acervos??(f.acervo?[f.acervo]:[])).map(a=><span key={a.periodo} className="block text-xs text-black/65">Acervo histórico (piloto · {a.periodo.split("/").reverse().join("/")}): {a.paginasConcluidas}/{a.paginasTotal} páginas consultadas · {a.publicacoes} matérias localizadas nesta execução · {a.referencias} possíveis referências por título ou resumo. {a.estado==="erro"?"Consulta indisponível ou não reconhecida; a página será tentada novamente.":a.estado==="aguardando"?"Aguardando próxima consulta.":a.estado==="concluido"?"Amostra inicial concluída. Não representa o acervo completo.":"URLs encaminhadas à fila de leitura."}</span>)}</li>)}</ul>
    </div>}
    {fila && fila.estado!=="preview" && <div className="mt-5">
      <h3 className="font-bold">Central de referências</h3>
      <p className="mt-1 text-sm text-black/70">A coleta é automática. Selecione o que merece apuração; confirme identidade, data, contexto e fontes antes de publicar. Descartes podem ser reabertos.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" disabled={analisando||carregando||salvando} onClick={()=>analisar()} className="rounded-lg border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50">{analisando?"Analisando fontes…":"Analisar atividades (lote)"}</button><span className="text-xs text-black/60">Até 24 referências por lote. Em “Para apuração”, confira cada atividade separadamente. O rascunho é compartilhado pela referência.</span></div>
      <div className="mt-4 flex flex-wrap gap-2" aria-label="Situação da triagem">
        {(Object.keys(rotulos) as Situacao[]).map(s=><button type="button" key={s} aria-pressed={situacao===s} disabled={salvando} onClick={()=>{if(s!==situacao){setFila(null);setPagina(0);setSituacao(s);}}} className={"rounded-lg px-3 py-2 text-sm font-semibold "+(s===situacao?"bg-[#152238] text-white":"border border-black/15 bg-white text-black/75")}>{rotulos[s]} ({fila.contagens?.[s] ?? (s===situacao?fila.total:0)})</button>)}
      </div>
      {fila.resumoAnalise && <div className="mt-3 rounded-lg bg-[#f1f3f5] p-3 text-sm">
        <p className="font-semibold">Referências com possível atividade: {fila.resumoAnalise["possivel-atividade"]??0}</p>
        <p className="mt-1 text-xs text-black/75">Menções sem atividade identificada: {fila.resumoAnalise["somente-mencao"]??0} · Aguardam análise: {fila.resumoAnalise["nao-analisada"]??0}</p>
        <DiagnosticoFila itens={fila.diagnosticosAnalise} total={fila.resumoAnalise["texto-indisponivel"]??0}/>
      </div>}
      {fila.referencias.length===0 && <p className="mt-3 text-sm">Nenhuma referência nesta situação. A cobertura ainda é parcial.</p>}
      <ul className="mt-3 divide-y divide-black/10">{fila.referencias.map(r=><ItemTriagem key={r.chave+":"+r.situacao} r={r} ocupado={salvando||carregando||analisando} revisar={revisar} analisar={analisar} salvarRascunho={salvarRascunho} rascunhosDisponiveis={fila.rascunhosDisponiveis===true} publicacoesDisponiveis={fila.publicacoesDisponiveis===true} alterarPublicacao={alterarPublicacao}/>)}</ul>
      {fila.total>30 && <div className="mt-3 flex items-center gap-4">
        <button type="button" disabled={pagina===0} onClick={()=>setPagina(p=>p-1)} className="font-semibold text-blue-800 disabled:text-black/30">Anterior</button>
        <span className="text-sm">Página {pagina+1}</span>
        <button type="button" disabled={(pagina+1)*30>=fila.total} onClick={()=>setPagina(p=>p+1)} className="font-semibold text-blue-800 disabled:text-black/30">Próxima</button>
      </div>}
    </div>}
  </section>;
}

function ApuracaoIndividual({item,chave,ocupado,revisar}:{item:ItemAnalise;chave:string;ocupado:boolean;revisar:(d:Decisao)=>Promise<void>}) {
  const [estado,setEstado]=useState(item.apuracao?.estado??"pendente");
  const [notas,setNotas]=useState(item.apuracao?.notas??"");
  const mudou=estado!==(item.apuracao?.estado??"pendente")||notas.trim()!==(item.apuracao?.notas??"");
  return <fieldset disabled={ocupado} className="mt-3 rounded-md border border-black/15 bg-white p-3">
    <legend className="px-1 font-semibold">Apuração desta atividade</legend>
    <label>Situação <select className="rounded border p-1" value={estado} onChange={e=>setEstado(e.target.value)}>
      <option value="pendente">Pendente</option><option value="em-apuracao">Em apuração</option>
      <option value="conferida">Conferida</option><option value="descartada">Descartada</option>
    </select></label>
    <label className="mt-2 block">Notas internas
      <textarea value={notas} maxLength={1200} className="block w-full rounded border p-2" onChange={e=>setNotas(e.target.value)}/>
    </label>
    <button type="button" disabled={!mudou} className="mt-2 font-semibold text-blue-800 underline disabled:opacity-50"
      onClick={()=>{if(item.id)void revisar({chave,situacao:"selecionada",apuracao:{chave,id:item.id,estado,notas}});}}>Salvar apuração individual</button>
    <span className="ml-2 text-xs">{mudou?"Alterações por salvar":item.apuracao?"Apuração salva":""}</span>
  </fieldset>;
}

function ItemTriagem({r, ocupado, revisar, analisar, salvarRascunho, rascunhosDisponiveis,publicacoesDisponiveis,alterarPublicacao}: {r:Referencia; ocupado:boolean; revisar:(d:Decisao)=>Promise<void>; analisar:(chave:string)=>Promise<void>; salvarRascunho:(v:RascunhoAtividade)=>Promise<void>; rascunhosDisponiveis:boolean;publicacoesDisponiveis:boolean;alterarPublicacao:(v:ComandoPublicacao)=>Promise<void>}) {
  const [motivo,setMotivo]=useState("");
  const [mandato,setMandato]=useState(r.mandato??"nao-confirmado");
  const [ambiente,setAmbiente]=useState(r.ambiente??"nao-confirmado");
  const visivel=Boolean(r.publicacao&&!r.publicacao.retiradaEm);
  return <li className="py-4">
    <p className="text-xs text-black/70">{r.nome}{r.nomeCompleto&&r.nomeCompleto!==r.nome?" — "+r.nomeCompleto:""}{r.uf?" · "+r.uf:""}{r.eleito_2026?" · eleito em 2026":""} · {r.fonte}{r.publicada_em?" · "+new Date(r.publicada_em).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):""}</p>
    <a href={r.fonte_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-blue-800 underline">{r.titulo}</a>
    {r.publicacao && <div className="mt-3 rounded-lg border border-black/10 bg-white p-3 text-sm">
      <p className="font-semibold">{visivel?"Publicado na cronologia":"Retirado da cronologia"}</p>
      {visivel && <div className="mt-2 flex flex-wrap gap-3">
        <a href={"/politicos/historico/"+r.publicacao.candidaturaId+"?origem=escolher#cronologia-titulo"} target="_blank" rel="noopener noreferrer" className="text-blue-800 underline">Ver cronologia pública</a>
        <button type="button" disabled={ocupado||!publicacoesDisponiveis} className="text-red-700 underline disabled:opacity-50" onClick={()=>{if(r.publicacao&&window.confirm("Retirar este registro da cronologia pública? O rascunho será preservado."))void alterarPublicacao({acao:"retirar",chave:r.chave,versao:r.publicacao.publicadaEm});}}>Retirar publicação</button>
      </div>}
    </div>}
    {r.analise && <div className="mt-3 rounded-lg border border-black/10 bg-[#f1f3f5] p-3 text-sm">
      {r.analise.atividades?.length ? <ol className="divide-y divide-black/10">
        {r.analise.atividades.map((item,i,lista)=><li key={item.id??i} className="py-2">
          <p className="font-semibold">{lista.length>1&& (i+1)+". "}{item.atividade}</p>
          {item.indireta&&<p className="mt-1 font-semibold text-amber-900">Referência indireta. Confira a identidade e a autoria antes de usar.</p>}
          {item.sugestao&&<p className="mt-2"><strong>Síntese sugerida</strong> — {item.sugestao}</p>}
          <p className="mt-1 text-xs text-black/75">Trecho da fonte — “{item.evidencia}”</p>
          {item.contexto&&<p className="mt-1 text-xs text-black/75">Contexto a conferir na fonte — “{item.contexto}”</p>}
          {r.situacao==="selecionada"&&item.id&&<ApuracaoIndividual item={item} chave={r.chave} ocupado={ocupado} revisar={revisar}/>}
        </li>)}
      </ol> : <>
      <p className="font-semibold">{r.analise.estado==="possivel-atividade"?r.analise.atividade:r.analise.estado==="somente-mencao"?"Menção localizada; atividade não identificada":r.analise.diagnostico===nomeAusente?"Nome não confirmado":r.analise.diagnostico?"Falha de leitura":"Sem diagnóstico"}</p>
      {r.analise.diagnostico&&<p className="mt-1 text-xs text-black/75">{r.analise.diagnostico}</p>}
      {r.analise.sugestao&&<p className="mt-2 text-sm"><strong>Síntese sugerida:</strong> {r.analise.sugestao}</p>}
      {r.analise.evidencia&&<p className="mt-1 text-xs text-black/75">Trecho da fonte: “{r.analise.evidencia}”</p>}
      </>}
      <p className="mt-2 text-xs text-black/65">Análise automática preliminar. Consulte a fonte e confirme identidade, data e ação. Não é um registro da cronologia.</p>
    </div>}
    {r.situacao!=="descartada" && (r.fonte==="Câmara Legislativa — DF"||!r.analise||r.analise.estado!=="possivel-atividade"||!r.analise.sugestao) && <button type="button" disabled={ocupado} onClick={()=>analisar(r.chave)} className="mt-2 block text-xs font-semibold text-blue-800 underline disabled:opacity-50">{r.analise?"Tentar analisar novamente":"Analisar fonte original"}</button>}
    {r.situacao==="descartada" && r.motivo && <p className="mt-1 text-xs text-black/65">Motivo: {motivos[r.motivo as keyof typeof motivos]??r.motivo}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-3">
      {r.situacao!=="selecionada" && <button type="button" disabled={ocupado} onClick={()=>revisar({chave:r.chave,situacao:"selecionada"})} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Selecionar para apuração</button>}
      {r.situacao!=="aguardando-revisao" && !visivel && <button type="button" disabled={ocupado} onClick={()=>revisar({chave:r.chave,situacao:"aguardando-revisao"})} className="text-xs font-semibold text-blue-800 underline">Reabrir</button>}
      {r.situacao!=="descartada" && !visivel && <details className="text-xs">
        <summary className="cursor-pointer font-semibold text-black/70">Descartar</summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select aria-label="Motivo do descarte" value={motivo} onChange={e=>setMotivo(e.target.value)} className="rounded border border-black/20 bg-white p-2">
            <option value="">Motivo do descarte</option>{Object.entries(motivos).map(([v,l])=><option key={v} value={v}>{l}</option>)}
          </select>
          <button type="button" disabled={!motivo||ocupado} onClick={()=>revisar({chave:r.chave,situacao:"descartada",motivo})} className="rounded bg-gray-700 px-3 py-2 font-semibold text-white disabled:opacity-50">Confirmar</button>
        </div>
      </details>}
    </div>
    {r.situacao==="selecionada" && <details className="mt-3 text-xs">
      <summary className="cursor-pointer font-semibold text-blue-800">Classificar contexto da atividade (opcional)</summary>
      <p className="mt-2 text-black/65">Informe apenas o contexto verificado em fonte pública; deixe como não confirmado quando houver dúvida.</p>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label>Mandato na data do fato<select value={mandato} onChange={e=>setMandato(e.target.value)} className="mt-1 block rounded border border-black/20 bg-white p-2"><option value="nao-confirmado">Não confirmado</option><option value="em-exercicio">Em exercício</option><option value="sem-mandato">Sem mandato</option></select></label>
        <label>Ambiente da atividade<select value={ambiente} onChange={e=>setAmbiente(e.target.value)} className="mt-1 block rounded border border-black/20 bg-white p-2"><option value="nao-confirmado">Não confirmado</option><option value="institucional">Institucional</option><option value="externo">Externo</option></select></label>
        <button type="button" disabled={ocupado} onClick={()=>revisar({chave:r.chave,situacao:"selecionada",mandato,ambiente})} className="rounded bg-blue-700 px-3 py-2 text-white disabled:opacity-50">Salvar contexto</button>
      </div>
    </details>}
    {r.situacao==="selecionada" && (rascunhosDisponiveis
      ? <RascunhoEditorial r={r} ocupado={ocupado} salvar={salvarRascunho} publicacoesDisponiveis={publicacoesDisponiveis} alterarPublicacao={alterarPublicacao}/>
      : <p role="status" className="mt-3 text-xs text-red-700">Rascunhos indisponíveis neste momento. Atualize a fila antes de editar.</p>)}
  </li>;
}

function RascunhoEditorial({r,ocupado,salvar,publicacoesDisponiveis,alterarPublicacao}:{r:Referencia;ocupado:boolean;salvar:(v:RascunhoAtividade)=>Promise<void>;publicacoesDisponiveis:boolean;alterarPublicacao:(v:ComandoPublicacao)=>Promise<void>}) {
  const [v,setV]=useState<RascunhoAtividade>(()=>{
    const s=r.rascunho;
    if(s) return {chave:s.chave,titulo:s.titulo,resumo:s.resumo,dataFato:s.dataFato,natureza:s.natureza,
      notas:s.notas,identidadeConferida:s.identidadeConferida,fonteConferida:s.fonteConferida,
      dataConferida:s.dataConferida,contextoConferido:s.contextoConferido};
    const sugestao=r.analise?.atividade?.replace(/^Possível /i,"");
    const titulo=(r.analise?.atividades?.length??0)>1?"Atividades a verificar":sugestao?sugestao[0].toUpperCase()+sugestao.slice(1):"Atividade a verificar";
    return {chave:r.chave,titulo,resumo:(r.analise?.atividades?.length??0)>1||r.analise?.atividades?.[0]?.apuracao?.estado==="descartada"?"":r.analise?.sugestao??"",dataFato:null,natureza:"nao-classificada",notas:"",
      identidadeConferida:false,fonteConferida:false,dataConferida:false,contextoConferido:false};
  });
  const atual=validarRascunhoAtividade(v),salvo=validarRascunhoAtividade(r.rascunho);
  const mesmaVersao=!!atual&&!!salvo&&JSON.stringify(atual)===JSON.stringify(salvo);
  const contextoAlterado=!!r.revisada_em&&!!r.rascunho&&new Date(r.revisada_em).getTime()>new Date(r.rascunho.atualizadoEm).getTime();
  const impedimento=impedimentoPublicacao(v)??(contextoAlterado?"O contexto mudou. Revise e salve o rascunho novamente.":null);
  const jaPublicada=!!r.publicacao&&!r.publicacao.retiradaEm&&r.publicacao.versaoRascunho===r.rascunho?.atualizadoEm;
  const campo="mt-1 block w-full rounded-md border border-black/20 bg-white p-2 text-sm";
  const sugestoes=(r.analise?.atividades?.length?r.analise.atividades.filter(a=>a.apuracao?.estado!=="descartada").map(a=>a.sugestao):[r.analise?.sugestao]).filter((s):s is string=>!!s);
  const alterar=(parte:Partial<RascunhoAtividade>)=>setV(a=>({...a,...parte}));
  return <details className="mt-3 rounded-lg border border-blue-100 bg-blue-50/40 p-3">
    <summary className="cursor-pointer text-sm font-semibold text-blue-800">
      {r.rascunho?"Rascunho editorial salvo — revisar":"Preparar rascunho editorial"}
    </summary>
    <form className="mt-3 space-y-3" onSubmit={e=>{e.preventDefault();void salvar(v);}}>
      <p className="text-xs text-black/70">A pessoa, a fonte e a evidência já estão vinculadas. A síntese automática é uma sugestão atribuída à fonte, não uma conclusão verificada. Confira a reportagem, a data e o contexto. Salvar o rascunho não publica. A publicação exige uma decisão separada.</p>
      <label className="block text-sm font-medium">Título provisório
        <input className={campo} value={v.titulo} required minLength={3} maxLength={200} disabled={ocupado}
          onChange={e=>alterar({titulo:e.target.value,fonteConferida:false})}/>
      </label>
      {sugestoes.map((s,i)=>{
        if(v.resumo.includes(s))return null;
        const resumo=v.resumo.trim()?v.resumo.trimEnd()+"\n\n"+s:s;
        return <div key={i} className="rounded-md border border-blue-100 bg-white p-3 text-sm">
          <p><strong>Sugestão automática</strong> — {s}</p>
          <button type="button" disabled={ocupado||resumo.length>2400} className="mt-2 text-xs font-semibold text-blue-800 underline disabled:opacity-50" onClick={()=>alterar({resumo,fonteConferida:false,contextoConferido:false,dataConferida:false,identidadeConferida:false})}>{v.resumo.trim()?"Acrescentar ao rascunho":"Usar síntese sugerida"}</button>
          {resumo.length>2400&&<p>O acréscimo ultrapassa o limite de 2.400 caracteres.</p>}
        </div>;
      })}
      {!sugestoes.length&&<p className="text-xs text-black/70">Nenhuma síntese disponível para inclusão. Consulte a fonte ou tente analisar novamente.</p>}
      <label className="block text-sm font-medium">Síntese da atividade a revisar
        <textarea className={campo+" min-h-24"} value={v.resumo} maxLength={2400} disabled={ocupado}
          placeholder="O que aconteceu? Em que contexto? O que a fonte sustenta?"
          onChange={e=>alterar({resumo:e.target.value,fonteConferida:false,contextoConferido:false})}/>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Data do fato (não a publicação)
          <input className={campo} type="date" value={v.dataFato??""} disabled={ocupado}
            onChange={e=>alterar({dataFato:e.target.value||null,dataConferida:false})}/>
        </label>
        <label className="text-sm font-medium">Natureza da informação
          <select className={campo} value={v.natureza} disabled={ocupado}
            onChange={e=>alterar({natureza:e.target.value as NaturezaApuracao,contextoConferido:false})}>
            {Object.entries(NATUREZAS_APURACAO).map(([chave,rotulo])=><option key={chave} value={chave}>{rotulo}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium">Notas internas de apuração (opcional)
        <textarea className={campo+" min-h-20"} value={v.notas} maxLength={2400} disabled={ocupado}
          placeholder="Contexto adicional, fontes que faltam, respostas ou desdobramentos."
          onChange={e=>alterar({notas:e.target.value})}/>
      </label>
      <fieldset className="grid gap-2 text-xs sm:grid-cols-2" disabled={ocupado}>
        <legend className="mb-2 text-sm font-semibold">Verificações realizadas</legend>
        <label className="flex items-center gap-2"><input type="checkbox" checked={v.identidadeConferida} onChange={e=>alterar({identidadeConferida:e.target.checked})}/> Identidade conferida</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={v.fonteConferida} disabled={!v.resumo.trim()} onChange={e=>alterar({fonteConferida:e.target.checked})}/> Fonte e síntese conferidas</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={v.dataConferida} disabled={!v.dataFato} onChange={e=>alterar({dataConferida:e.target.checked})}/> Data do fato conferida</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={v.contextoConferido} disabled={v.natureza==="nao-classificada"} onChange={e=>alterar({contextoConferido:e.target.checked})}/> Contexto e natureza conferidos</label>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={ocupado||v.titulo.trim().length<3} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Salvar rascunho</button>
        {r.rascunho&&<span className="text-xs text-black/65">Último salvamento: {new Date(r.rascunho.atualizadoEm).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</span>}
      </div>
      <div className="mt-3 border-t border-black/10 pt-3">
        <h4 className="text-sm font-semibold">Publicação na cronologia</h4>
        <p className="mt-1 text-xs text-black/70">{!publicacoesDisponiveis?"Estado da publicação indisponível. Atualize a fila.":impedimento??(!mesmaVersao?"Salve a revisão antes de publicar.":jaPublicada?"Esta versão já está publicada.":"Confira se o fato já está na cronologia. Somente título, síntese, data, natureza, fonte e contexto serão públicos.")}</p>
        <button type="button" disabled={ocupado||!publicacoesDisponiveis||!!impedimento||!mesmaVersao||jaPublicada} className="mt-2 rounded-lg border border-blue-700 px-4 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50"
          onClick={()=>{if(r.rascunho&&window.confirm("Publicar este rascunho revisado na cronologia pública de "+r.nome+"?"))void alterarPublicacao({acao:"publicar",chave:r.chave,versao:r.rascunho.atualizadoEm});}}>{r.publicacao&&!r.publicacao.retiradaEm?"Atualizar registro público":"Publicar na cronologia"}</button>
      </div>
    </form>
  </details>;
}





