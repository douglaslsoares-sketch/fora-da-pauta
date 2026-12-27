"use client";
import {useState} from "react";
import {temporaria,atualizarLeituras,categorias,chaveLeitura,desempenho,inconclusiva,type Rotulos,conferirGrau,graus,prepararImportacaoRotulos,sugestoesDocumentais,preLeiturasValidas,preEquivalenciasValidas,type LeituraFederal} from "@/lib/eleicoes/verificar-perfis";
import revisaoFederal from "@/lib/eleicoes/revisao-federal-2026-12-27.json";
import preLeituras from "@/lib/eleicoes/pre-leituras-federais-2026-12-27.json";
import equivalenciasPublicas from "@/lib/eleicoes/equivalencias-youtube-2026-12-27.json";
import {paginaTSE} from "@/lib/eleicoes/fontes-politicos";
import FontesPolitico from "./FontesPolitico";
import type {comparar,cruzarRedes} from "@/lib/eleicoes/parlamento-federal";

type Linhas=ReturnType<typeof comparar>;
type Manual={id:string;url:string;origem:string;manual:string;alternativas?:{url:string;item:string}[]};
type Dados={manuais:Manual[];alvos:{id:string;url:string;tipo?:"partido"|"rede"}[];cruzamento:ReturnType<typeof cruzarRedes>;linhas:Linhas;avisos:string[];consulta:string;tse?:string;camara:number;senado:number;
  fontes:{manual:string;arquivoCamara:string;listaSenado:string;listaCamara:string}};
const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const data=(s:string)=>new Date(s).toLocaleString("pt-BR");
const botao="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
function Link({url,texto}:{url:string;texto:string}){
  return <a className="break-all text-blue-800 underline" href={url} target="_blank" rel="noopener noreferrer">{texto}</a>;
}
export default function ParlamentoFederal(){
  const [dados,setDados]=useState<Dados|null>(null);
  const [busca,setBusca]=useState(""),[grupo,setGrupo]=useState(""),[casa,setCasa]=useState("");
  const [quantidade,setQuantidade]=useState(10);
  const [ocupado,setOcupado]=useState(""),[erro,setErro]=useState("");
  const [mensagem,setMensagem]=useState("");
  async function importar(lote:Linhas){
    if(ocupado||!lote.length)return;
    if(!window.confirm("Cadastrar "+lote.length+" página(s) institucional(is) de todos os resultados filtrados como pendentes? Nenhuma rede será cadastrada e nenhuma coleta será iniciada."))return;
    setOcupado("lote");setErro("");setMensagem("");
    try{
      const itens=lote.map(l=>({id:l.id,url:l.atual?.pagina}));
      const r=await fetch("/api/admin/fontes-politicos/federais",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({acao:"importar",itens})});
      const corpo=await r.json();
      if(!r.ok){setErro(corpo.erro??"Não foi possível cadastrar o lote.");return;}
      const salvos=new Set<string>(corpo.salvos);
      const enviados=new Set(itens.map(i=>i.id));
      setDados(d=>d&&({...d,linhas:d.linhas.map(l=>enviados.has(l.id)?{...l,estado:salvos.has(l.id)?"pendente":"Consulte novamente"}:l)}));
      setMensagem("Páginas salvas como pendentes — "+salvos.size+" de "+itens.length+". "+(salvos.size<itens.length?"Consulte novamente para revisar as demais. ":"")+"Nenhuma coleta ou publicação iniciada.");
    }catch{setErro("Falha na comunicação. Consulte novamente para conferir o que foi salvo.");}
    finally{setOcupado("");}
  }
  async function executar(linha?:Linhas[number]){
    if(ocupado)return;
    setOcupado(linha?.id??"consulta");setErro("");setMensagem("");
    try{
      const url=linha?"/api/admin/fontes-politicos?"+new URLSearchParams({candidatura:linha.id}):"/api/admin/fontes-politicos/federais";
      const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(linha?{acao:"cadastrar",plataforma:"Página institucional",url:linha.atual?.pagina}:{})});
      const corpo=await r.json();
      if(!r.ok){setErro(corpo.erro??"Não foi possível concluir a operação.");return;}
      if(linha){
        setDados(d=>d&&({...d,linhas:d.linhas.map(l=>l.id===linha.id?{...l,estado:"pendente"}:l)}));
      }else{setDados(corpo);setQuantidade(10);}
    }catch{setErro("Falha na comunicação. Consulte novamente antes de repetir o cadastro.");}
    finally{setOcupado("");}
  }
  const lista=dados?.linhas??[];
  const filtrados=lista.filter(l=>(!casa||l.eleicao===casa)&&
    normal([l.nome,l.civil,l.uf,l.id,l.atual?.nome,...l.links.map(p=>p.url)].join(" ")).includes(normal(busca.trim()))&&
    (!grupo||(grupo==="novas"&&l.atual&&!l.estado)||(grupo==="redes"&&l.links.length)||
     (grupo==="outra"&&l.links.some(p=>p.situacao.startsWith("Outra")))||
     (grupo==="sem"&&!l.atual)||(grupo==="mudanca"&&l.atual&&l.atual.casa!==l.eleicao)));
  const lote=filtrados.filter(l=>l.atual&&!l.estado&&!l.ambiguo);
  return <section className="space-y-3 rounded-xl border border-black/10 bg-white p-5 text-sm">
    <h3 className="text-lg font-bold">Câmara e Senado · Páginas e redes sociais</h3>
    <p>Compare os eleitos em 2026 com quem está em exercício hoje. A consulta usa nome civil completo e UF e não grava dados.</p>
    <button type="button" disabled={!!ocupado} className={botao} onClick={()=>executar()}>{ocupado==="consulta"?"Consultando as Casas…":"Consultar Câmara e Senado"}</button>
    {erro&&<p role="alert" className="text-red-800">{erro}</p>}
    {!dados&&mensagem&&<p role="status" className="font-semibold text-green-800">{mensagem}</p>}
    {dados&&<>
      <p role="status"><strong>{lista.filter(l=>l.atual).length} correspondências em {lista.length} eleitos federais</strong> · {lista.filter(l=>l.links.length).length} com redes localizadas</p>
      <p>Consulta em {data(dados.consulta)} · Câmara ({dados.camara}) · Senado ({dados.senado}){dados.tse&&" · Base do TSE em "+data(dados.tse)}</p>
      {dados.avisos.map(a=><p key={a} className="bg-amber-50 p-2 text-amber-900">{a}</p>)}
      <details><summary className="cursor-pointer font-semibold text-blue-800">Fontes e limites da comparação</summary>
        <p className="my-2">A lista em exercício pode mudar. Uma coincidência exige revisão editorial. A ausência de correspondência pode decorrer de grafia, mudança de UF ou dados incompletos. A eleição de 2026 não comprova posse.</p>
        <p><Link url={dados.fontes.listaCamara} texto="Deputados em exercício"/> · <Link url={dados.fontes.arquivoCamara} texto="Cadastro e redes da Câmara"/> · <Link url={dados.fontes.listaSenado} texto="Senadores em exercício"/> · <Link url={dados.fontes.manual} texto="Manual do Senado"/></p>
        <p>Para o Senado, só usamos identificadores com rede explícita no manual. Os links sugeridos não confirmam a titularidade atual.</p>
      </details>
      <Cruzamento key={dados.consulta} dados={dados} ocupado={!!ocupado} travar={ativo=>setOcupado(ativo?"redes":"")}
        concluir={texto=>{setDados(null);setErro("");setMensagem(texto);}}/>
      <h4 className="font-bold">Páginas institucionais · Filtros independentes do cruzamento</h4>
      <div className="flex flex-wrap gap-2 [&>*]:rounded-lg [&>*]:border [&>*]:p-2">
        <input disabled={!!ocupado} className="min-w-0 flex-1" aria-label="Buscar eleito federal" placeholder="Nome, UF, candidatura ou perfil" value={busca} onChange={e=>{setBusca(e.target.value);setQuantidade(10);}}/>
        <select disabled={!!ocupado} aria-label="Casa da eleição de 2026" value={casa} onChange={e=>{setCasa(e.target.value);setQuantidade(10);}}>
          <option value="">Eleição de 2026 · Ambas as Casas</option><option>Câmara</option><option>Senado</option>
        </select>
        <select disabled={!!ocupado} aria-label="Filtrar correspondências" value={grupo} onChange={e=>{setGrupo(e.target.value);setQuantidade(10);}}>
          <option value="">Todos os resultados</option><option value="novas">Páginas para cadastrar</option><option value="redes">Com redes localizadas</option>
          <option value="outra">Rede em outra candidatura</option><option value="mudanca">Mudança de Casa</option><option value="sem">Sem correspondência única</option>
        </select>
      </div>
      <p>Resultados · {filtrados.length}</p>
      {mensagem&&<p role="status" className="font-semibold text-green-800">{mensagem}</p>}
      {lote.length>0&&<div className="space-y-2 rounded-lg bg-blue-50 p-3">
        <strong>Prévia do cadastro em lote · {lote.length} páginas institucionais</strong>
        <p>Inclui todos os resultados filtrados, inclusive os que ainda não aparecem na tela. Ficam de fora páginas já cadastradas, arquivadas, ambíguas ou sem ficha.</p>
        <p>As páginas ficarão pendentes de revisão. Nenhum perfil de rede social será gravado. A coleta e a publicação continuam desativadas para essas páginas.</p>
        <details><summary className="cursor-pointer text-blue-800 underline">Conferir nomes e páginas do lote</summary>
          <ul className="max-h-64 overflow-auto">{lote.map(l=><li key={l.id} className="py-1">{l.nome} · {l.uf} · <Link url={l.atual!.pagina} texto={l.atual!.pagina}/></li>)}</ul>
        </details>
        <button className={botao} type="button" disabled={!!ocupado} onClick={()=>importar(lote)}>
          {ocupado==="lote"?"Revalidando e cadastrando…":"Cadastrar "+lote.length+" como pendentes"}
        </button>
      </div>}
      {filtrados.slice(0,quantidade).map(l=><article key={l.id} className="space-y-1 border-t border-black/10 py-3">
        <strong>{l.nome} · {l.uf} · Eleição 2026 para {l.eleicao==="Câmara"?"a Câmara":"o Senado"}</strong>
        <p>{l.civil} · {l.id}</p>
        {l.atual?<>
          <p>Em exercício · {l.atual.casa} · <Link url={l.atual.pagina} texto={l.atual.nome+" — página institucional"}/></p>
          {l.links.length?<p className="font-semibold">{l.atual.casa==="Senado"?(l.atual.copia?"Manual do Senado · cópia de 21/12/2026":"Identificadores do manual do Senado"):"Redes do cadastro da Câmara"}</p>:<p>Nenhuma rede localizada nas fontes consultadas.</p>}
          {l.links.map(p=><p key={p.url}><Link url={p.url} texto={p.url}/> · {p.situacao}</p>)}
          {!l.estado&&<button type="button" className="font-semibold text-blue-800 underline disabled:opacity-50" onClick={()=>executar(l)} disabled={!!ocupado}>{ocupado===l.id?"Salvando…":"Cadastrar página institucional como pendente"}</button>}
        </>:<p>{l.ambiguo?"Nome ambíguo. Confira a identidade.":"Sem correspondência nas listas disponíveis."}</p>}
        {l.estado&&<p role="status">Cadastro · {l.estado}</p>}
      </article>)}
      {filtrados.length>quantidade&&<button className="text-blue-800 underline" onClick={()=>setQuantidade(q=>q+10)}>Mostrar mais 10</button>}
    </>}
  </section>;
}
const grupos=[
  ["diverge","Divergências"],["novo","Novos na instituição"],["historico","Histórico ou possível troca"],
  ["revisar","Revisão manual"],["coincide","Coincidências"]
] as const;
type Grupo=typeof grupos[number][0];
const referenciasRevisadas=new Map(revisaoFederal.evidencias.flatMap(e=>e.tipos.map(t=>[chaveLeitura({id:e.id,url:t.url}),{...t,nome:e.nome}] as const)));
const totalRevisado=[...referenciasRevisadas.values()].filter(t=>t.tipo!=="A conferir").length;
const totalPendente=referenciasRevisadas.size-totalRevisado;

function Cruzamento({dados,ocupado,travar,concluir}:{dados:Dados;ocupado:boolean;travar:(ativo:boolean)=>void;concluir:(texto:string)=>void}){
  const [causa,setCausa]=useState("");
  const [grupo,setGrupo]=useState<Grupo|"">("");
  const [rede,setRede]=useState(""),[termo,setTermo]=useState(""),[aberta,setAberta]=useState("");
  const [limite,setLimite]=useState(8);
  const pessoas=new Map(dados.linhas.map(l=>[l.id,l]));
  const busca=normal(termo.trim());
  const [nivel,setNivel]=useState("");
  const [leituras,setLeituras]=useState<LeituraFederal[]>([]);
  const [aviso,setAviso]=useState("");
  const [somentePistas,setSomentePistas]=useState(false);
  const [rotulosManuais,setRotulosManuais]=useState<Rotulos>({});
  const loteRevisado=prepararImportacaoRotulos(revisaoFederal,leituras,rotulosManuais);
  const protegidos=new Set([...referenciasRevisadas.keys(),...Object.keys(rotulosManuais)]);
  const copias=new Set(dados.linhas.filter(l=>l.atual?.copia).map(l=>l.id));
  const pre=dados.tse?preLeiturasValidas(preLeituras.leituras as LeituraFederal[],leituras,dados.alvos,dados.consulta):[];
  const documentaisAoVivo=sugestoesDocumentais(dados.cruzamento,leituras,protegidos,copias);
  const documentais=sugestoesDocumentais(dados.cruzamento,[...leituras,...pre],protegidos,copias);
  const antecipadas=Object.entries(documentais.fontes).filter(([chave])=>!documentaisAoVivo.rotulos[chave]);
  const rotulos={...documentais.rotulos,...loteRevisado.rotulos,...rotulosManuais};
  const bloquearEquiv=new Set([...referenciasRevisadas].filter(([,t])=>t.tipo!=="Pessoal").map(([k])=>k));
  for(const [k,t] of Object.entries(rotulosManuais))if(t!=="Pessoal")bloquearEquiv.add(k);
  const equivalenciasPre=dados.tse?preEquivalenciasValidas(equivalenciasPublicas.equivalencias,dados.cruzamento,
    leituras,dados.alvos,dados.consulta,bloquearEquiv,copias):[];
  const fontesGrau=[...leituras,...equivalenciasPre];
  const reconciliadas=new Set<string>();
  const todos=dados.cruzamento.flatMap(c=>{
    const f=fontesGrau.filter(r=>r.id===c.id);
    return c.resultados.map(p=>{
      const g=conferirGrau(p,copias.has(c.id),f,rotulos,c.resultados);
      const resolvida=p.diverge&&g.unificado&&!g.conflito&&g.grau!==graus[2];
      if(resolvida)reconciliadas.add(chaveLeitura({id:c.id,url:p.url}));
      return resolvida?{...p,diverge:false,causas:[]}:p;
    });
  });

  const aplicados=Object.entries(loteRevisado.rotulos);
  const [versao,setVersao]=useState(0);
  const [arquivoRotulos,setArquivoRotulos]=useState<{nome:string;documento:unknown}|null>(null);
  const [avisoRotulos,setAvisoRotulos]=useState("");
  const [lendoRotulos,setLendoRotulos]=useState(false);
  const previaRotulos=arquivoRotulos?prepararImportacaoRotulos(arquivoRotulos.documento,leituras,rotulos):null;
  async function lerRotulos(arquivo:File){
    setArquivoRotulos(null);setAvisoRotulos("");setLendoRotulos(true);
    try{
      if(arquivo.size>2_000_000)throw new Error("Arquivo excede 2 MB.");
      const documento:unknown=JSON.parse(await arquivo.text());
      prepararImportacaoRotulos(documento,leituras,rotulos);
      setArquivoRotulos({nome:arquivo.name,documento});
    }catch(e){setAvisoRotulos(e instanceof Error?e.message:"Não foi possível ler o JSON.");}
    finally{setLendoRotulos(false);}
  }
  function aplicarRotulos(){
    if(!arquivoRotulos)return;
    const p=prepararImportacaoRotulos(arquivoRotulos.documento,leituras,rotulos);
    const n=Object.keys(p.rotulos).length;
    if(!n)return;
    setRotulosManuais(antes=>({...antes,...prepararImportacaoRotulos(arquivoRotulos.documento,leituras,{...documentais.rotulos,...loteRevisado.rotulos,...antes}).rotulos}));
    setVersao(v=>v+1);setArquivoRotulos(null);
    setAvisoRotulos(n+" classificações aplicadas à consulta. Nenhum vínculo foi confirmado ou publicado.");
  }
  const [progresso,setProgresso]=useState("");
  const resumo=desempenho(leituras);
  const pendentes=leituras.filter(inconclusiva);
  const transitorias=pendentes.filter(temporaria);
  const [buscaManual,setBuscaManual]=useState("");
  const sugestoes=dados.linhas.flatMap(l=>{
    if(!l.atual||l.atual.casa!==l.eleicao||!["pendente","confirmada"].includes(l.estado))return [];
    const base=dados.cruzamento.find(c=>c.id===l.id)?.resultados??[];
    return (l.atual.alternativas??[]).filter(p=>!dados.cruzamento.some(c=>c.id!==l.id&&c.resultados.some(r=>r.url===p.url))&&
      !base.some(r=>r.url===p.url&&(r.diverge||r.historico||r.estado==="arquivada"))).map(p=>({...p,id:l.id,nome:l.nome,uf:l.uf,
        presente:base.some(r=>r.url===p.url),concorda:base.some(r=>r.url===p.url&&r.institucional&&r.declarado&&!r.diverge)}));
  });
  const pistas=leituras.filter(r=>r.tipo==="rede"&&r.links.length);
  function exportar(){
    const relatorio={
      consultaFederal:dados.consulta,consultaTSE:dados.tse,baseTSE:paginaTSE,fontes:dados.fontes,
      revisaoManual:dados.manuais,temporarias:transitorias.length,desempenho:resumo,previstas:dados.alvos.length,processadas:leituras.length,
      observacao:"Consulta preliminar. Referências entre redes não contam como fonte independente.",
      equivalenciasYouTube:{data:equivalenciasPublicas.data,preVerificadas:equivalenciasPre,reconciliadas:reconciliadas.size,observacao:equivalenciasPublicas.observacao},
      pistasWikidata:sugestoes.map(p=>({...p,observacao:"Pista pública sem peso de evidência, não confirma vínculo."})),
      preLeiturasDocumentais:{data:preLeituras.data,observacao:preLeituras.observacao,sugestoes:antecipadas.map(([chave,fontes])=>{const [id,url]=JSON.parse(chave) as [string,string];return {id,url,tipo:"Pessoal (sugestão)",fontes};})},
      evidencias:leituras.map(r=>{
        const l=pessoas.get(r.id);
        return {...r,encaminhamento:temporaria(r)?"Tentar mais tarde":inconclusiva(r)?"Revisão manual":"Leitura concluída",tipos:r.tipo==="rede"?undefined:r.links.map(url=>{
          const chave=chaveLeitura({id:r.id,url});
          const revisao=loteRevisado.rotulos[chave]?referenciasRevisadas.get(chave):undefined;
          return {url,tipo:rotulos[chave]??categorias[0],...(revisao?{revisaoEditorial:{data:revisaoFederal.data,nota:revisao.nota,fontes:revisao.fontes}}:{}),
            ...(documentais.rotulos[chave]?{sugestaoDocumental:{criterio:"Contatos individuais no diretório partidário (MDB, PDT, PSOL, PP ou PCdoB), mesmo endereço no TSE e fonte federal, sem alternativas ou divergências",fontes:documentais.fontes[chave]}}:{})};
        }),parlamentar:l?.nome,uf:l?.uf,pagina:l?.atual?.pagina,
          resultado:r.falha?"Indisponível":r.semNome?"Identidade inconclusiva":!r.links.length?"Sem link reconhecido":"Links localizados"};
      })
    };
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(relatorio,null,2)],{type:"application/json"}));
    a.download="evidencias-federais-"+dados.consulta.slice(0,10)+".json";
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  async function verificar(repetir=false){
    if(ocupado)return;
    const feitas=new Set(leituras.map(chaveLeitura));
    const fila=repetir?transitorias:dados.alvos.filter(r=>!feitas.has(chaveLeitura(r)));
    setVersao(v=>v+1);
    travar(true);setNivel("");limpar();setAviso("");
    try{
      for(let i=0;i<fila.length;i+=6){
        setProgresso((repetir?"Repetindo falhas temporárias":"Verificando páginas")+" · "+i+" de "+fila.length+" concluídas nesta etapa");
        const chaves=fila.slice(i,i+6).map(chaveLeitura);
        const res=await fetch("/api/admin/fontes-politicos/federais",{method:"POST",
          headers:{"Content-Type":"application/json"},body:JSON.stringify({acao:"terceira",chaves})});
        const corpo=await res.json();
        if(!res.ok){setAviso(corpo.erro||"Falha ao verificar sites.");return;}
        setLeituras(antes=>atualizarLeituras(antes,corpo.leituras));
      }
    }catch{setAviso("Consulta interrompida. Retome a verificação.");}
    finally{setProgresso("");travar(false);}
  }
  const filtrados=dados.cruzamento.flatMap(c=>{
    const l=pessoas.get(c.id);
    if(!l?.atual||(somentePistas&&!pistas.some(r=>r.id===c.id)))return [];
    const nome=normal([l.nome,l.civil,l.uf,l.id,l.atual.nome].join(" ")).includes(busca);
    const fontes=leituras.filter(r=>r.id===l.id);
    const paraGrau=fontesGrau.filter(r=>r.id===l.id);
    const resultados=c.resultados.filter(p=>(!grupo||(p[grupo]&&(grupo!=="diverge"||!reconciliadas.has(chaveLeitura({id:c.id,url:p.url})))))&&(grupo!=="diverge"||!causa||p.causas.includes(causa))&&(!rede||p.rede===rede)&&(nome||normal(p.url).includes(busca)))
      .map(p=>({...p,...conferirGrau(p,!!l.atual?.copia,paraGrau,rotulos,c.resultados)}));
    const invalidos=nome&&!rede&&(!grupo||grupo==="revisar")?c.invalidos:0;
    return resultados.length||invalidos?[{l,a:l.atual,resultados,invalidos,fontes}]:[];
  });
  const visiveis=filtrados.flatMap(c=>{
    if(!nivel)return [c];
    const resultados=c.resultados.filter(p=>p.grau===nivel);
    return resultados.length?[{...c,resultados,invalidos:0}]:[];
  });
  function limpar(){setLimite(8);setAberta("");}
  return <fieldset disabled={ocupado} className="min-w-0 space-y-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
    <h4 className="font-bold text-base">Cruzamento de redes sociais · {todos.length} endereços por candidatura</h4>
    {reconciliadas.size>0&&<details className="rounded-lg border border-green-200 bg-white p-3">
      <summary className="cursor-pointer font-semibold text-green-900">YouTube · {reconciliadas.size} endereços com equivalência técnica verificada</summary>
      <p>O identificador permanente e o endereço com @ apontam para o mesmo canal. Esses endereços saem da divergência técnica, mas nenhum vínculo é confirmado, cadastrado ou publicado.</p>
      {equivalenciasPre.length>0&&<><p>{equivalenciasPre.length} pares pré-verificados em {equivalenciasPublicas.data.split("-").reverse().join("/")}, revalidados com a consulta atual. Uma leitura nova substitui a anterior.</p>
      <ul className="max-h-64 overflow-auto">{equivalenciasPre.map(r=><li key={chaveLeitura(r)} className="border-t py-2 break-words"><strong>{pessoas.get(r.id)?.nome??r.id}</strong>{r.equivalentes?.map(url=><p key={url}><Link url={url} texto={url}/></p>)}</li>)}</ul></>}
    </details>}
    <p>Somente eleitos com correspondência institucional. Um endereço pode aparecer em mais de um grupo. Abra Novos na instituição para cadastrar pendentes ou Coincidências para revisar vínculos em lote. Alterar os filtros limpa a seleção.</p>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      {grupos.map(([id,titulo])=><button key={id} type="button" aria-pressed={grupo===id}
        onClick={()=>{setCausa("");setGrupo(grupo===id?"":id);limpar();}}
        className={"rounded-lg border p-3 text-left "+(grupo===id?"border-blue-800 bg-blue-800 text-white":"border-black/15 bg-white")}>
        {titulo}<strong className="block text-xl">{id==="coincide"&&!dados.tse?"—":todos.filter(p=>p[id]).length}</strong>
      </button>)}
    </div>
    <details><summary className="cursor-pointer text-blue-800 underline">Como interpretar o cruzamento</summary>
      <p className="mt-2">Coincidência exige o mesmo endereço na instituição e no TSE, sem conflito com outra pessoa. Novo indica um perfil institucional ainda sem cadastro e sem conflito de titularidade detectado.</p>
      <p>Endereços diferentes na mesma rede podem pertencer à mesma pessoa. A ausência na declaração atual pode indicar mudança. O painel não consulta a atividade das contas nem determina se estão desativadas.</p>
      <p>Revisão manual inclui novos endereços, diferenças, alertas e casos sem coincidência. Links inválidos aparecem separadamente na ficha. Após uma edição, consulte Câmara e Senado novamente.</p>
    </details>
    <div className="flex flex-wrap gap-2">
      <input className="min-w-0 flex-1 rounded-lg border bg-white p-2" aria-label="Buscar no cruzamento" placeholder="Nome, UF, candidatura ou perfil" value={termo} onChange={e=>{setTermo(e.target.value);limpar();}}/>
      <select className="rounded-lg border bg-white p-2" aria-label="Rede social do cruzamento" value={rede} onChange={e=>{setRede(e.target.value);limpar();}}>
        <option value="">Todas as redes</option>{Array.from(new Set(todos.map(p=>p.rede))).sort().map(r=><option key={r}>{r}</option>)}
      </select>
      <button type="button" className="text-blue-800 underline" onClick={()=>{setRede("");setTermo("");setGrupo("");setCausa("");setNivel("");setSomentePistas(false);limpar();}}>Limpar filtros</button>
    </div>
    {grupo==="diverge"&&<div className="space-y-2">
      <p>Uma divergência pode ter mais de um motivo. Selecione um motivo para investigar os endereços.</p>
      <div className="flex flex-wrap gap-2">{["",...new Set(todos.flatMap(p=>p.causas))].map(c=>
        <button key={c} type="button" aria-pressed={causa===c} className={"rounded border p-2 "+(causa===c?"bg-blue-800 text-white":"bg-white")}
          onClick={()=>{setCausa(c);limpar();}}>{c||"Todos os motivos"} ({todos.filter(p=>c?p.causas.includes(c):p.diverge).length})</button>)}</div>
    </div>}
    <section className="space-y-2 rounded-lg border border-blue-200 bg-white p-3">
      <h5 className="font-bold">Terceira fonte · conferência de links</h5>
      <p>O TSE e o Legislativo são comparados com sites pessoais, páginas selecionadas na ficha e o diretório do NOVO. Todas as páginas adicionais contam juntas como uma fonte.</p>
      <p>Os diretórios do NOVO, MDB, PDT, PSOL, PP e PCdoB são consultados quando elegíveis. PT e Republicanos ficam para revisão manual após recusas de acesso. Sugestões do Wikidata e links nas descrições do YouTube são pistas sem efeito na pontuação.</p>
      <p>{dados.alvos.length} verificações automáticas · {dados.manuais.length} endereços para revisão manual · {sugestoes.length} sugestões do Wikidata</p>
      {!!sugestoes.length&&<details className="rounded-lg border border-slate-300 p-3">
        <summary className="cursor-pointer font-semibold">Pistas do Wikidata · {sugestoes.length} endereços</summary>
        <p>{sugestoes.filter(p=>p.concorda).length} já concordam entre TSE e a fonte federal · {sugestoes.filter(p=>!p.presente).length} não constam no cruzamento. Pistas de todos os partidos, sem peso na confirmação.</p>
        <ul className="max-h-80 overflow-auto">{sugestoes.filter(p=>normal([p.nome,p.uf,p.url].join(" ")).includes(normal(buscaManual.trim()))).map(p=><li className="border-t py-2 break-words" key={chaveLeitura(p)}><strong>{p.nome} · {p.uf}</strong><p><Link url={p.item} texto="Wikidata"/> · <Link url={p.url} texto={p.url}/></p><p>{p.concorda?"Já concorda entre TSE e fonte federal":p.presente?"Já no cruzamento":"Pista ainda não verificada"}</p></li>)}</ul>
      </details>}
      <p>O YouTube é verificado pela API quando configurada, ou pelos metadados públicos de ambos os endereços. A equivalência não conta como terceira fonte independente.</p>
      {dados.manuais.length>0&&<details className="rounded border p-3">
        <summary className="cursor-pointer font-semibold">Revisão manual e fontes alternativas ({dados.manuais.length})</summary>
        <p className="my-2">A lista independe dos filtros acima. Confira a identidade atual em cada fonte antes de registrar um vínculo.</p>
        <input className="w-full rounded border p-2" aria-label="Filtrar revisão manual" placeholder="Nome, UF, fonte ou perfil" value={buscaManual} onChange={e=>setBuscaManual(e.target.value)}/>
        <ul className="max-h-80 overflow-auto">{dados.manuais.filter(r=>normal([pessoas.get(r.id)?.nome,pessoas.get(r.id)?.uf,r.origem,r.url,r.manual,...r.alternativas?.map(p=>p.url)??[]].join(" ")).includes(normal(buscaManual.trim()))).map(r=>
          <li key={chaveLeitura(r)} className="border-t py-2">
            <strong>{pessoas.get(r.id)?.nome} · {pessoas.get(r.id)?.uf}</strong> · <Link url={r.url} texto={r.url}/> · {r.manual}
            {r.alternativas?.map(p=><p key={p.url}><Link url={p.item} texto="Wikidata"/> · <Link url={p.url} texto={p.url}/> · {dados.cruzamento.find(c=>c.id===r.id)?.resultados.some(x=>x.url===p.url)?"Já no cruzamento":"Para apurar"}</p>)}
          </li>)}</ul>
      </details>}
      <p>A leitura abrange todos os sites elegíveis, independentemente do filtro. Os resultados valem para esta consulta e não confirmam vínculos.</p>
      <button type="button" className={botao} disabled={ocupado||leituras.length===dados.alvos.length} onClick={()=>verificar()}>
        {leituras.length&&leituras.length<dados.alvos.length?"Retomar verificação":"Verificar terceira fonte"}
      </button>
      <span role="status"> {leituras.length} de {dados.alvos.length} páginas processadas · {leituras.filter(r=>r.falha||r.semNome).length} inconclusivas</span>
      {leituras.length>0&&<details className="rounded border p-3" open>
        <summary className="cursor-pointer font-semibold">Desempenho por fonte · consulta completa, sem filtros</summary>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm [&_td]:p-2 [&_th]:p-2">
          <thead><tr><th>Fonte</th><th>Lidas ou tentadas</th><th>Com links</th><th>Sem links</th><th>Indisponíveis</th><th>Identidade inconclusiva</th></tr></thead>
          <tbody>{resumo.map(f=><tr key={f.origem} className="border-t">
            <td>{f.origem}{Object.entries(f.motivos).map(([m,n])=><div key={m} className="text-xs text-amber-900">{m} ({n})</div>)}</td>
            <td>{f.total}</td><td>{f.comLinks}</td><td>{f.semLinks}</td><td>{f.indisponiveis}</td><td>{f.identidade}</td>
          </tr>)}</tbody>
        </table></div>
        <p>{transitorias.length} falhas possivelmente temporárias · {pendentes.length-transitorias.length} inconclusivas para revisão manual</p>
        {pendentes.length>0&&<details><summary className="cursor-pointer text-blue-800 underline">Ver páginas inconclusivas ({pendentes.length})</summary>
          <ul className="max-h-64 overflow-auto">{pendentes.map(r=><li key={chaveLeitura(r)} className="border-t py-2">
            {pessoas.get(r.id)?.nome} · <Link texto={r.url} url={r.url}/> · {r.motivo} · {temporaria(r)?"Tentar mais tarde":"Revisão manual"}
          </li>)}</ul>
        </details>}
        {transitorias.length>0&&leituras.length===dados.alvos.length&&<button className={botao+" mt-2"} type="button" disabled={ocupado}
          onClick={()=>verificar(true)}>Repetir falhas temporárias ({transitorias.length})</button>}
      </details>}
      {progresso&&<p role="status">{progresso}</p>}
      {(leituras.length>0||dados.manuais.length>0)&&<div className="flex flex-wrap gap-4">
        <button type="button" className="text-blue-800 underline" onClick={exportar}>Baixar evidências desta consulta (JSON)</button>
        <button type="button" aria-pressed={somentePistas} className="text-blue-800 underline" onClick={()=>{setSomentePistas(!somentePistas);setNivel("");limpar();}}>
          {somentePistas?"Mostrar todas as candidaturas":"Filtrar candidaturas com referências entre redes"} ({new Set(pistas.map(r=>r.id)).size})
        </button>
      </div>}
      {aviso&&<p role="alert">{aviso}</p>}
      <div className="space-y-2 rounded-lg border border-emerald-300 bg-white p-3">
        <h6 className="font-bold text-emerald-900">Revisão editorial integrada · 27/12/2026</h6>
        <p><strong>{aplicados.length} de {totalRevisado} classificações aplicadas nesta consulta</strong>{loteRevisado.preservados>0&&<> · {loteRevisado.preservados} escolhas anteriores preservadas</>}.</p>
        <p>{leituras.length?"A revisão é aplicada apenas ao mesmo endereço da mesma candidatura reencontrado numa leitura válida.":"Use Verificar terceira fonte para aplicar automaticamente as classificações aos links reencontrados."} {totalPendente} endereços do lote permanecem a conferir. Não confirma vínculos, atividade atual ou publicação.</p>
        {aplicados.length>0&&<details>
          <summary className="cursor-pointer text-blue-800 underline">Ver justificativas e fontes ({aplicados.length})</summary>
          <ul className="mt-2 max-h-80 overflow-auto">{aplicados.map(([chave,tipo])=>{
            const t=referenciasRevisadas.get(chave);
            if(!t)return null;
            return <li key={chave} className="space-y-1 border-t py-2 break-words">
              <strong>{t.nome} · {tipo}</strong><p><Link url={t.url} texto={t.url}/></p><p>{t.nota}</p>
              {t.fontes.map(url=><p key={url}><Link url={url} texto={url}/></p>)}
            </li>;
          })}</ul>
        </details>}
      </div>
      <div className="space-y-2 rounded-lg border border-emerald-200 bg-white p-3">
        <h6 className="font-bold">Classificação documental automática · {Object.keys(documentais.rotulos).length} sugestões</h6>
        <p>Nos diretórios do MDB, PDT, PSOL, PP e PCdoB, a indicação provisória de perfil pessoal exige ficha individual com nome, cargo e UF, mesmo endereço na fonte federal e no TSE, sem alternativas na rede, divergências, histórico ou escolhas editoriais. Não confirma vínculo nem comprova atividade atual.</p>
        {antecipadas.length>0&&<p><strong>{antecipadas.length} pré-classificações de {preLeituras.data.split("-").reverse().join("/")}</strong>, reavaliadas com os dados atuais; não contam como terceira fonte lida ao vivo. Substituídas por nova leitura ou descartadas após sete dias.</p>}
        {Object.keys(documentais.rotulos).length>0&&<details>
          <summary className="cursor-pointer text-blue-800 underline">Ver sugestões e fontes</summary>
          <ul className="max-h-80 overflow-auto">{Object.entries(documentais.fontes).map(([chave,urls])=>{
            const [id,url]=JSON.parse(chave) as [string,string];
            return <li className="border-t py-2 break-words" key={chave}><strong>{pessoas.get(id)?.nome??id} · Pessoal (sugestão){!documentaisAoVivo.rotulos[chave]?" · pré-leitura":""}</strong><p><Link url={url} texto={url}/></p>{urls.map(f=><p key={f}><Link url={f} texto={f}/></p>)}</li>;
          })}</ul>
        </details>}
      </div>
      {leituras.length>0&&<div className="space-y-2 rounded-lg border border-blue-200 p-3">
        <h6 className="font-bold">Importar classificações revisadas (JSON)</h6>
        <p>Use um arquivo de evidências com os tipos revisados. Somente os endereços lidos nesta consulta serão aceitos; decisões já realizadas e conflitos serão preservados. A importação não confirma vínculos nem ativa publicação.</p>
        <label className="block font-semibold">Arquivo de evidências revisadas
          <input type="file" accept=".json,application/json" disabled={lendoRotulos} className="mt-1 block w-full text-sm" onChange={ev=>{const arquivo=ev.target.files?.[0];ev.target.value="";if(arquivo)void lerRotulos(arquivo);}}/>
        </label>
        {lendoRotulos&&<p role="status">Lendo arquivo…</p>}
        {previaRotulos&&arquivoRotulos&&<div className="space-y-2">
          <p className="break-all">{arquivoRotulos.nome}</p>
          <p><strong>{Object.keys(previaRotulos.rotulos).length} classificações para aplicar</strong> · {previaRotulos.preservados} preservadas · {previaRotulos.conflitos} conflitos · {previaRotulos.ignorados} fora da consulta</p>
          <details><summary className="cursor-pointer text-blue-800 underline">Conferir classificações do arquivo</summary>
            <ul className="max-h-60 overflow-auto">{Object.entries(previaRotulos.rotulos).map(([chave,tipo])=>{const [id,url]=JSON.parse(chave) as [string,string];return <li key={chave} className="border-t py-1">{pessoas.get(id)?.nome??id} · <Link url={url} texto={url}/> · {tipo}</li>;})}</ul>
          </details>
          <button type="button" className={botao} disabled={!Object.keys(previaRotulos.rotulos).length} onClick={aplicarRotulos}>Aplicar classificações à consulta</button>
          <button type="button" className="ml-2 text-blue-800 underline" onClick={()=>setArquivoRotulos(null)}>Cancelar</button>
        </div>}
        {avisoRotulos&&<p role="status">{avisoRotulos}</p>}
      </div>}
      <p>Contagem dentro dos filtros acima. Se houver várias contas na mesma rede, revise o tipo em Conferir perfis. A classificação vale para esta consulta e o JSON. Contas institucionais e de projetos não comprovam o perfil pessoal. Casos ambíguos ficam fora da confirmação em lote.</p>
      <div className="flex flex-wrap gap-2">{graus.map((g,i)=>
        <button type="button" key={g} aria-pressed={nivel===g} onClick={()=>{setNivel(nivel===g?"":g);limpar();}}
          className={"rounded border p-2 font-semibold "+(nivel===g?"bg-blue-800 text-white":["text-green-800","text-amber-800","text-red-800","text-gray-700"][i])}>
          {g} ({filtrados.reduce((n,c)=>n+c.resultados.filter(p=>p.grau===g).length,0)})
        </button>)}</div>
    </section>
    {(grupo==="novo"||grupo==="coincide")&&<RevisaoSocial key={JSON.stringify([grupo,rede,termo,nivel,leituras.length,somentePistas,versao])} dados={dados} confirmar={grupo==="coincide"}
      itens={visiveis.flatMap(({l,resultados})=>resultados.filter(p=>grupo!=="coincide"||(!p.conflito&&!p.revisar)).map(p=>({l,p})))} ocupado={ocupado} travar={travar} concluir={concluir}/>}
    <details open={somentePistas||!!nivel||!!grupo||!!rede||!!termo} key={String(somentePistas)+nivel+grupo+"-"+rede+"-"+!!termo}>
      <summary className="cursor-pointer font-semibold text-blue-900">Conferir perfis · {visiveis.length} candidaturas · {visiveis.reduce((n,c)=>n+c.resultados.length,0)} endereços válidos</summary>
      {visiveis.slice(0,limite).map(({l,a,resultados,invalidos,fontes})=><article key={l.id} className="mt-3 rounded-lg bg-white p-3">
        <strong>{l.nome} · {l.uf} · {l.id}</strong> · <Link url={a.pagina} texto={a.casa}/>
        <p>{l.civil} · Página institucional {l.estado||"sem cadastro"}</p>
        {dados.manuais.filter(r=>r.id===l.id).map(r=><p key={r.url}>Revisão manual · <Link url={r.url} texto={r.url}/> · {r.manual}</p>)}
        {!dados.alvos.some(r=>r.id===l.id)?<p>Sem site adicional elegível.</p>:!fontes.length&&<p>Site adicional ainda não consultado.</p>}
        {fontes.map(r=><div className="my-2 border-l-2 border-blue-200 pl-2" key={r.url}>
          <Link texto={r.origem+" · "+r.url} url={r.url}/> · {data(r.consultadoEm)}
          {!!r.saltos&&r.final&&<> · <Link texto={"Destino após redirecionamento ("+r.saltos+")"} url={r.final}/></>}
          {r.motivo?<p className="text-amber-900">{r.motivo}</p>:!r.links.length&&<p>Nenhum link direto reconhecido</p>}
          {r.criterio&&<p>Identificação · {r.criterio}</p>}
          {r.notaCanal&&<p>Checagem adicional do YouTube · {r.notaCanal}</p>}
          {r.equivalentes&&<p>Mesmo canal segundo o YouTube · {r.equivalentes.join(" · ")}</p>}
          {r.links.map(u=>{
            const chave=chaveLeitura({id:l.id,url:u});
            return <div className="flex flex-wrap items-center gap-2 py-1" key={u}>
              <Link texto={u} url={u}/>
              {r.tipo==="rede"?(dados.cruzamento.find(c=>c.id===l.id)?.resultados.some(p=>p.url===u)?" (já no cruzamento)":" (pista para apurar)"):
                <select className="rounded border p-1" aria-label={"Tipo de conta para "+l.nome+" em "+u}
                  value={rotulos[chave]??categorias[0]} onChange={ev=>{
                    const tipo=ev.target.value;
                    setRotulosManuais(antes=>({...antes,[chave]:tipo}));setVersao(v=>v+1);
                  }}>{categorias.map(t=><option key={t}>{t}</option>)}</select>}
            </div>;
          })}
        </div>)}
        {invalidos>0&&<p className="text-amber-900">Endereços inválidos para revisão na ficha — {invalidos}</p>}
        {resultados.map(p=><div className="my-2 space-y-1 border-t border-black/10 pt-2" key={p.url}>
          <p className="font-semibold">{p.grau}{p.revisar?" · Revisar o tipo de conta":p.unificado?" · Mesmo canal do YouTube":p.conflito?" · Outro endereço na mesma rede":""}</p>
          <strong>{p.rede}</strong> · <Link texto={p.url} url={p.url}/>
          <p>{p.institucional?(a.copia?"Manual do Senado (21/12/2026)":a.casa):"Sem registro institucional localizado"} · {!dados.tse?"TSE indisponível":p.declarado?"Declarado ao TSE":"Não localizado no TSE para esta candidatura"} · {p.estado?[p.estado,p.classe].join(" · "):"Sem cadastro nesta ficha"}</p>
          <p className="font-semibold">{grupos.filter(([id])=>p[id]).map(([,titulo])=>titulo).join(" · ")}</p>
          {p.motivos.map(m=><p className="text-amber-900" key={m}>{m}</p>)}
        </div>)}
        {l.estado!=="Sem ficha"&&<button type="button" className="text-blue-800 underline" aria-expanded={aberta===l.id} onClick={()=>setAberta(aberta===l.id?"":l.id)}>{aberta===l.id?"Fechar ficha":"Revisar ficha"}</button>}
        {aberta===l.id&&<FontesPolitico pessoa={{id:l.id,nomeUrna:l.nome,nomeCompleto:l.civil,uf:l.uf,cargoLabel:"Eleição 2026 · "+l.eleicao}}/>}
      </article>)}
      {visiveis.length>limite&&<button type="button" className="mt-3 text-blue-800 underline" onClick={()=>setLimite(n=>n+8)}>Mostrar mais 8 candidaturas</button>}
    </details>
  </fieldset>;
}

type ItemSocial={l:Linhas[number];p:Dados["cruzamento"][number]["resultados"][number]};
function RevisaoSocial({itens,confirmar,dados,ocupado,travar,concluir}:{
  itens:ItemSocial[];confirmar:boolean;dados:Dados;ocupado:boolean;
  travar:(ativo:boolean)=>void;concluir:(mensagem:string)=>void;
}){
  const [escolhas,setEscolhas]=useState(new Set<string>());
  const [conferido,setConferido]=useState(false);
  const [erro,setErro]=useState("");
  const [salvando,setSalvando]=useState(false);
  const acao=confirmar?"confirmarRedes":"cadastrarRedes";
  const elegiveis=itens.filter(i=>i.p.selecao?.acao===acao);
  const chaves=elegiveis.map(i=>i.p.selecao!.chave);
  const selecionados=chaves.filter(c=>escolhas.has(c));
  function escolher(novas:Set<string>){setEscolhas(novas);setConferido(false);setErro("");}
  async function salvar(){
    if(ocupado||salvando||!selecionados.length||(confirmar&&!conferido))return;
    const pergunta=confirmar?"Confirmar editorialmente os vínculos selecionados":"Cadastrar como pendentes os perfis selecionados";
    if(!window.confirm(pergunta+" ("+selecionados.length+")? A coleta continuará desativada. Nada será publicado."))return;
    travar(true);setSalvando(true);setErro("");
    try{
      const resposta=await fetch("/api/admin/fontes-politicos/federais",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({acao,itens:selecionados,conferido})});
      const r=await resposta.json();
      if(!resposta.ok){setErro(r.erro??"Falha ao salvar. Consulte novamente.");setConferido(false);return;}
      concluir((confirmar?"Vínculos confirmados":"Perfis cadastrados como pendentes")+" — "+r.salvos+" de "+r.total+". "+
        (r.salvos<r.total?"Registros alterados durante a operação foram preservados. ":"")+
        "Nenhuma coleta ou publicação iniciada. Consulte Câmara e Senado novamente para atualizar os grupos.");
    }catch{setErro("Resposta indisponível. Consulte novamente para conferir o resultado antes de repetir.");setConferido(false);}
    finally{travar(false);setSalvando(false);}
  }
  return <fieldset disabled={ocupado} className="min-w-0 space-y-2 rounded-lg border border-blue-200 bg-white p-3">
    <legend className="bg-white px-2 font-bold">{confirmar?"Revisão das coincidências":"Cadastro de novos perfis"}</legend>
    <p>{elegiveis.length} de {itens.length} perfis filtrados disponíveis para o lote. A seleção abrange a lista completa abaixo.</p>
    <p>{confirmar?"Somente pendentes sem edição anterior e sem conflito. A confirmação registra a fonte, a data e uma nota editorial.":"Endereços diferentes na mesma rede ficam pendentes para apuração. Nenhum perfil será substituído."} A operação não ativa coleta nem publicação.</p>
    <p>O lote exige página cadastrada, fonte federal ao vivo e consulta ao <Link url={paginaTSE} texto="TSE"/>. Arquivamentos e decisões anteriores são preservados.</p>
    {!!elegiveis.length&&<>
      <label className="block font-semibold"><input type="checkbox" checked={selecionados.length===chaves.length}
        onChange={e=>escolher(new Set(e.target.checked?chaves:[]))}/> Selecionar todos os elegíveis deste filtro ({chaves.length})</label>
      <div className="max-h-80 overflow-auto rounded border border-black/15">
        {elegiveis.map(({l,p})=>{
          const chave=p.selecao!.chave;
          return <div key={chave} className="border-b border-black/10 p-2">
            <label className="block font-semibold"><input type="checkbox" checked={escolhas.has(chave)} onChange={e=>{
              const novas=new Set(escolhas);
              if(e.target.checked)novas.add(chave);else novas.delete(chave);
              escolher(novas);
            }}/> {l.nome} · {l.uf} · {p.rede} · {l.id}</label>
            <Link url={p.url} texto={p.url}/> · <Link url={l.atual!.pagina} texto="Página institucional"/> · <Link url={l.atual!.casa==="Senado"?dados.fontes.manual:dados.fontes.arquivoCamara} texto={"Fonte da rede · "+l.atual!.casa}/>
            <p>{p.declarado?"Mesmo endereço no TSE":"Sem coincidência no TSE"} · {l.civil}</p>
            {p.motivos.map(m=><p className="text-amber-900" key={m}>{m}</p>)}
          </div>;
        })}
      </div>
      {confirmar&&<label className="block"><input type="checkbox" disabled={!selecionados.length} checked={conferido} onChange={e=>setConferido(e.target.checked)}/> Conferi a identidade, as evidências e o vínculo atual de cada perfil selecionado.</label>}
      <button className={botao} type="button" disabled={!selecionados.length||(confirmar&&!conferido)||salvando} onClick={salvar}>
        {salvando?"Revalidando a seleção…":(confirmar?"Confirmar vínculos":"Cadastrar como pendentes")+" ("+selecionados.length+")"}
      </button>
    </>}
    {erro&&<p role="alert" className="text-red-800">{erro}</p>}
  </fieldset>;
}
