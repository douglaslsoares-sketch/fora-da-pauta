import "server-only";
import { endereco, plataformas } from "./fontes-politicos";

export const arquivoCamara="https://dadosabertos.camara.leg.br/arquivos/deputados/json/deputados.json";
export const listaSenado="https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json";
export const manual="https://www12.senado.leg.br/manualdecomunicacao/como-citar-os-senadores";
export const listaCamara="https://dadosabertos.camara.leg.br/api/v2/deputados";
type Atual={alternativas?:{item:string;url:string}[];partido?:string;descobertos?:string[];sites?:string[];copia?:boolean;casa:"Câmara"|"Senado"; nome:string; civil:string; uf:string; pagina:string; redes:string[]};
type Eleito={id:string; nomeUrna:string; nomeCompleto:string; uf:string; cargo:string};
type Registro={candidatura_id:string;url:string;estado:string};
const normal=(s:string)=>s.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").toUpperCase();
function campo(v:unknown){
  if(typeof v!=="string"||!v.trim())throw Error("Campo ausente");
  return v.trim();
}
function codigo(v:unknown){
  if(!/^[1-9]\d{0,9}$/.test(String(v)))throw Error("Código inválido");
  return String(v);
}
function perfis(valores:unknown){
  const urls=new Set<string>();
  for(const v of Array.isArray(valores)?valores:[]){
    if(typeof v!=="string")continue;
    for(const rede of plataformas.slice(0,5)){
      const url=endereco(v.trim().replace(/^http:/i,"https:"),rede);
      if(url)urls.add(url);
    }
  }
  return Array.from(urls);
}

type Deputado={siglaPartido?:string;id:number;nome:string;siglaUf:string};
type Dados={urlWebsite?:string[];uri:string;nomeCivil:string;urlRedeSocial?:string[]};
export function camara(atuais:Deputado[],arquivo:Dados[]):Atual[]{
  const porId=new Map<string,Dados>();
  for(const d of arquivo){
    const id=d.uri?.match(/\/deputados\/(\d+)\/?$/)?.[1];
    if(id)porId.set(id,d);
  }
  if(!atuais.length||new Set(atuais.map(d=>codigo(d.id))).size!==atuais.length)throw Error("Lista incompleta");
  return atuais.map(d=>{
    const id=codigo(d.id), ficha=porId.get(id);
    return {casa:"Câmara",partido:d.siglaPartido,nome:campo(d.nome),civil:ficha?.nomeCivil?.trim()??"",uf:campo(d.siglaUf),
      pagina:"https://www.camara.leg.br/deputados/"+id,sites:sitesPessoais(ficha?.urlWebsite),redes:perfis(ficha?.urlRedeSocial)};
  });
}

// Recorte do manual oficial de 21/12/2026. Apenas redes identificadas,
// sem completar nomes de usuário nem presumir a rede a partir de “Redes sociais”.
const referencia=[
  ["Alessandro Vieira","SE","Instagram","@AlessandroVieiraSE"],
  ["Angelo Coronel","BA","Instagram","@angelo.coronel"],
  ["Carlos Viana","MG","Facebook","@carlosviana"],
  ["Davi Alcolumbre","AP","Instagram","@DaviAlcolumbre"],
  ["Dr. Hiran","RR","Instagram","@dr.hiran"],
  ["Eduardo Braga","AM","X","@EduardoBraga_AM"],
  ["Eduardo Girão","CE","Instagram","@eduardogiraooficial"],
  ["Fabiano Contarato","ES","X","@ContaratoSenado"],
  ["Irajá","TO","Instagram","@irajasenador"],
  ["Jaime Bagattoli","RO","Instagram","@JaimeBagattoliOficial"],
  ["Jaques Wagner","BA","Instagram","@jaqueswagner"],
  ["Jayme Campos","MT","Instagram","@jaymecamposmt"],
  ["Jorge Kajuru","GO","Instagram","@SenadorKajuru"],
  ["Luis Carlos Heinze","RS","Facebook","@heinzeoficial"],
  ["Magno Malta","ES","Instagram","@magnomalta"],
  ["Marcelo Castro","PI","Instagram","@marcelocastropi"],
  ["Marcio Bittar","AC","Facebook","@MarcioBittarOficial"],
  ["Marcos Rogério","RO","Facebook","@MarcosRogerioOficial"],
  ["Nelsinho Trad","MS","Instagram","@nelsinhotrad"],
  ["Omar Aziz","AM","Instagram","@omaraziz.am"],
  ["Otto Alencar","BA","Instagram","@ottoalencar"],
  ["Paulo Paim","RS","X","@PauloPaim"],
  ["Plínio Valério","AM","Facebook","@PlinioValerioAM"],
  ["Professora Dorinha Seabra","TO","Instagram","@profdorinha"],
  ["Rogério Carvalho","SE","X","@SenadorRogerio"],
  ["Styvenson Valentim","RN","Facebook","@SenadorStyvensonValentim"],
  ["Teresa Leitão","PE","Instagram","@teresaleitaope"],
  ["Veneziano Vital do Rêgo","PB","Instagram","@venezianovitalpb"],
  ["Zenaide Maia","RN","Instagram","@drazenaide"],
  ["Zequinha Marinho","PA","Instagram","@zequinhamarinhooficial"]
];
function associar(linhas:string[][]){
  const porNome=new Map<string,string[]>();
  const hosts:Record<string,string>={INSTAGRAM:"instagram.com/",FACEBOOK:"facebook.com/",X:"x.com/",TWITTER:"x.com/",TIKTOK:"tiktok.com/@",YOUTUBE:"youtube.com/@"};
  for(const [nome,uf,rede,perfil] of linhas){
    if(!nome||!/^[A-Z]{2}$/.test(uf)||!/^@[a-z0-9_.-]+$/i.test(perfil))continue;
    const host=hosts[normal(rede)];
    if(!host)continue;
    const chave=normal(nome)+"|"+uf;
    const links=perfis(["https://"+host+perfil.slice(1)]);
    if(links.length)porNome.set(chave,Array.from(new Set([...(porNome.get(chave)??[]),...links])));
  }
  return porNome;
}

function celula(v:string){
  return v.replace(/<[^>]*>/g,"").replace(/&nbsp;/gi," ").replace(/&commat;/gi,"@")
    .replace(/&#(x[\da-f]+|\d+);/gi,(_,n:string)=>{
      const c=n.toLowerCase().startsWith("x")?parseInt(n.slice(1),16):Number(n);
      return c<=0x10ffff?String.fromCodePoint(c):" ";
    }).replace(/\s+/g," ").trim();
}
export function lerManual(html:string){
  const linhas:string[][]=[];
  const tabela=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,"");
  for(const linha of tabela.split(/<tr\b[^>]*>/i).slice(1)){
    const col=linha.split(/<\/tr\s*>/i)[0].split(/<t[dh]\b[^>]*>/i).slice(1).map(c=>celula(c.split(/<\/t[dh]\s*>/i)[0]));
    if(col.length>=8)linhas.push([col[0],col[2],col[6],col[7]]);
  }
  return associar(linhas);
}
export function redesSenado(lista:Senador[],guia:PromiseSettledResult<Map<string,string[]>>,avisos:string[],agora=Date.now()){
  const membros=senado(lista,guia.status==="fulfilled"?guia.value:new Map());
  const total=membros.filter(m=>m.redes.length).length;
  if(total){
    avisos.push("Manual do Senado consultado ao vivo. Parlamentares em exercício com rede identificada — "+total+".");
    return membros;
  }
  if(guia.status==="rejected"){
    const motivo=guia.reason instanceof Error?guia.reason.message:"";
    avisos.push("Falha ao consultar o manual do Senado"+(/^HTTP \d{3}$/.test(motivo)?" ("+motivo+")":"")+".");
  }else if(guia.value.size){
    avisos.push("Perfis lidos no manual do Senado sem correspondência por nome parlamentar e UF.");
    return membros;
  }else avisos.push("A página do manual foi recebida, mas nenhuma linha com rede explícita pôde ser lida.");
  if(agora<Date.parse("2026-12-21T00:00:00-03:00")||agora>=Date.parse("2027-02-01T00:00:00-03:00"))return membros;
  const copia=senado(lista,associar(referencia));
  avisos.push("Usando cópia de 21/12/2026 do manual do Senado. Confira possíveis mudanças. Parlamentares em exercício com rede identificada — "+copia.filter(m=>m.redes.length).length+".");
  return copia.map(m=>({...m,copia:true}));
}

type Senador={IdentificacaoParlamentar:{SiglaPartidoParlamentar?:string;CodigoParlamentar:string;NomeParlamentar:string;NomeCompletoParlamentar:string;UfParlamentar?:string};Mandato?:{UfParlamentar:string;Exercicios?:{Exercicio:{DataInicio:string;DataFim?:string}[]}}};
export function senado(lista:Senador[],links:Map<string,string[]>):Atual[]{
  // No dia da troca, a lista pode trazer o titular e o suplente que saiu.
  const hoje=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"}).format(new Date());
  const ativos=lista.filter(s=>{
    const periodos=s.Mandato?.Exercicios?.Exercicio;
    return !periodos||periodos.some(p=>p.DataInicio<=hoje&&(!p.DataFim||p.DataFim>hoje));
  });
  if(!ativos.length)throw Error("Lista vazia");
  return ativos.map(s=>{
    const d=s.IdentificacaoParlamentar,nome=campo(d.NomeParlamentar),uf=campo(d.UfParlamentar??s.Mandato?.UfParlamentar);
    return {casa:"Senado",partido:d.SiglaPartidoParlamentar,nome,uf,civil:campo(d.NomeCompletoParlamentar),
      pagina:"https://www25.senado.leg.br/web/senadores/senador/-/perfil/"+codigo(d.CodigoParlamentar),
      redes:links.get(normal(nome)+"|"+uf)??[]};
  });
}

async function ler(url:string,signal:AbortSignal,html=false){
  const r=await fetch(url,{signal,cache:"no-store",redirect:"error",headers:{Accept:html?"text/html":"application/json"}});
  if(!r.ok)throw Error("HTTP "+r.status);
  if(Number(r.headers.get("content-length"))>16000000)throw Error("Fonte indisponível");
  const texto=await r.text();
  if(texto.length>16000000)throw Error("Resposta excessiva");
  return texto;
}
async function deputados(signal:AbortSignal){
  const atuais:Deputado[]=[];
  for(let pagina=1;pagina<=10;pagina++){
    const r=JSON.parse(await ler(listaCamara+"?itens=100&pagina="+pagina+"&ordem=ASC&ordenarPor=nome",signal));
    if(!Array.isArray(r.dados)||!r.dados.length||!Array.isArray(r.links))throw Error("Formato inesperado");
    atuais.push(...r.dados);
    if(!r.links.some((l:{rel:string})=>l.rel==="next"))return atuais;
  }
  throw Error("Paginação incompleta");
}
export async function consultarCasas(){
  const signal=AbortSignal.timeout(24000);
  const descoberta=diretorioSites().catch(()=>null);
  const [lista,arquivo,senadores,guia]=await Promise.allSettled([
    deputados(signal),ler(arquivoCamara,signal).then(t=>JSON.parse(t).dados as Dados[]),
    ler(listaSenado,signal).then(t=>JSON.parse(t).ListaParlamentarEmExercicio.Parlamentares.Parlamentar as Senador[]),
    ler(manual,signal,true).then(lerManual)
  ]);
  const avisos:string[]=[],atuais:Atual[]=[];
  try{
    if(lista.status!=="fulfilled")throw Error();
    const membros=camara(lista.value,arquivo.status==="fulfilled"?arquivo.value:[]);
    const faltam=membros.filter(d=>!d.civil).length;
    if(faltam)avisos.push("Câmara sem dados civis para "+faltam+" integrantes. Comparação incompleta.");
    const [diretorio,pistas]=await Promise.all([descoberta,redesPublicas(membros).catch(()=>null)]);
    if(pistas)associarPistas(membros,pistas);
    else avisos.push("Consulta complementar de redes no Wikidata indisponível.");
    if(diretorio)associarSites(membros,diretorio);
    else avisos.push("Pesquisa de sites no Wikidata indisponível. As demais fontes continuam disponíveis.");
    atuais.push(...membros);
  }catch{avisos.push("Consulta da Câmara indisponível ou incompleta.");}
  try{
    if(senadores.status!=="fulfilled")throw Error();
    const membros=redesSenado(senadores.value,guia,avisos);
    atuais.push(...membros);
  }catch{avisos.push("Consulta do Senado indisponível ou incompleta.");}
  return {atuais,avisos};
}

export function comparar(eleitos:Eleito[],atuais:Atual[],fichas:ReadonlyMap<string,unknown>,registros:Registro[],donos:Map<string,string[]>|null){
  const chave=(nome:string,uf:string)=>normal(nome)+"|"+uf;
  const chaveUrl=(url:string)=>url.split(/[?#]/)[0].replace(/^https?:\/\/(www\.)?/i,"").replace(/\/$/,"");
  return eleitos.map(e=>{
    const k=chave(e.nomeCompleto,e.uf);
    const encontrados=atuais.filter(a=>a.civil&&chave(a.civil,a.uf)===k);
    const ambiguo=encontrados.length>1||eleitos.filter(outro=>chave(outro.nomeCompleto,outro.uf)===k).length>1;
    const atual=ambiguo?null:encontrados[0]??null;
    const existentes=atual?registros.filter(r=>chaveUrl(r.url)===chaveUrl(atual.pagina)):[];
    const estado=atual&&atuais.filter(a=>a.pagina===atual.pagina).length>1?"Página repetida na fonte":!fichas.has(e.id)?"Sem ficha":existentes.some(r=>r.candidatura_id!==e.id)?"Página em outra ficha":existentes[0]?.estado??"";
    const links=(atual?.redes??[]).map(url=>{
      const ids=donos?.get(url)??[];
      const situacao=!donos?"TSE indisponível":ids.some(id=>id!==e.id.replace(/^0+/,""))?"Outra candidatura também ou exclusivamente":ids.length?"Coincide com o TSE":"Sem correspondência no TSE";
      return {url,situacao};
    });
    return {id:e.id,nome:e.nomeUrna,civil:e.nomeCompleto,uf:e.uf,eleicao:e.cargo==="senador"?"Senado":"Câmara",atual,ambiguo,estado,links};
  }).sort((a,b)=>Number(!!b.atual)-Number(!!a.atual)||a.nome.localeCompare(b.nome,"pt-BR"));
}

// A seleção do navegador só restringe a prévia recalculada no servidor.
export function selecionarPaginas(linhas:ReturnType<typeof comparar>,itens:unknown){
  if(!Array.isArray(itens)||!itens.length||itens.length>650)return null;
  const disponiveis=new Map(linhas.filter(l=>l.atual&&!l.ambiguo&&!l.estado).map(l=>[l.id,l.atual!.pagina]));
  const vistas=new Set<string>();
  const lote:{id:string;url:string}[]=[];
  for(const item of itens){
    const url=disponiveis.get(item?.id);
    if(!url||url!==item.url||vistas.has(url))return null;
    vistas.add(url);
    lote.push({id:item.id,url});
  }
  return lote;
}

export type RedeSalva=Registro&{preparar?:boolean;id:string;versao:number;intacta:boolean;plataforma:typeof plataformas[number];classe:string;importada:boolean};
type BaseSocial={donos:Map<string,string[]>;declarados:Map<string,string[]>};
const redesSociais=plataformas.slice(0,5);
export function cruzarRedes(linhas:ReturnType<typeof comparar>,atuais:Atual[],fontes:RedeSalva[],tse:BaseSocial|null){
  const paginasAtivas=new Map<string,RedeSalva>();
  const arquivadas=new Set<string>();
  for(const f of fontes){
    if(f.plataforma==="Página institucional"&&f.estado!=="arquivada")paginasAtivas.set(f.url,f);
    if(f.estado==="arquivada")arquivadas.add(endereco(f.url,f.plataforma)??f.url);
  }
  const porFicha=new Map<string,Map<string,RedeSalva>>();
  const cadastros=new Map<string,Set<string>>();
  const paginas=new Map<string,Set<string>>();
  const invalidos=new Map<string,number>();
  for(const a of atuais){
    for(const url of a.redes){
      const ids=paginas.get(url)??new Set<string>();
      paginas.set(url,ids.add(a.pagina));
    }
  }
  for(const f of fontes){
    if(!redesSociais.includes(f.plataforma))continue;
    const url=endereco(f.url,f.plataforma);
    if(!url){
      if(f.estado!=="arquivada")invalidos.set(f.candidatura_id,(invalidos.get(f.candidatura_id)??0)+1);
      continue;
    }
    const salvas=porFicha.get(f.candidatura_id)??new Map<string,RedeSalva>();
    if(!salvas.has(url)||f.estado!=="arquivada")salvas.set(url,f);
    porFicha.set(f.candidatura_id,salvas);
    const ids=cadastros.get(url)??new Set<string>();
    cadastros.set(url,ids.add(f.candidatura_id));
  }
  return linhas.flatMap(l=>{
    if(!l.atual)return [];
    const ficha=porFicha.get(l.id);
    const pagina=paginasAtivas.get(l.atual.pagina);
    const institucionais=new Set(l.atual.redes);
    const declarados=new Set(tse?.declarados.get(l.id)??[]);
    const todas=new Set([...institucionais,...declarados,...(ficha?.keys()??[])]);
    const resultados=[];
    for(const url of todas){
      const rede=redesSociais.find(p=>endereco(url,p));
      if(!rede)continue;
      const salva=ficha?.get(url);
      const institucional=institucionais.has(url),declarado=declarados.has(url);
      if(salva?.estado==="arquivada"&&!institucional&&!declarado)continue;
      const motivos:string[]=[];
      const outros=tse?.donos.get(url)?.filter(id=>id!==l.id.replace(/^0+(?=\d)/,""))??[];
      if(outros.length)motivos.push("Declarado ao TSE por outra candidatura ("+outros.join(", ")+").");
      if(Array.from(cadastros.get(url)??[]).some(id=>id!==l.id))motivos.push("Endereço em outra ficha, inclusive no histórico.");
      if(Array.from(paginas.get(url)??[]).some(p=>p!==l.atual?.pagina))motivos.push("Endereço associado a outro parlamentar pela fonte federal.");
      const causas:string[]=[];
      if(outros.length)causas.push("Outra candidatura no TSE");
      if(Array.from(cadastros.get(url)??[]).some(id=>id!==l.id))causas.push("Outra ficha no painel");
      if(Array.from(paginas.get(url)??[]).some(p=>p!==l.atual?.pagina))causas.push("Outro parlamentar na fonte federal");
      const conflito=causas.length>0;
      const mesmaRede=(links:Set<string>)=>Array.from(links).some(link=>link!==url&&endereco(link,rede));
      const diferente=(institucional&&!declarado&&mesmaRede(declarados))||
        (declarado&&!institucional&&mesmaRede(institucionais))||
        (!institucional&&!declarado&&!!salva&&(mesmaRede(institucionais)||mesmaRede(declarados)));
      if(diferente)causas.push("Endereços diferentes na mesma rede");
      if(diferente)motivos.push("Há outro endereço na mesma rede. Confira se são contas distintas ou se houve troca de perfil.");
      const historico=salva?.classe==="Histórico ou inativo"||!!(tse&&salva?.importada&&!declarado);
      if(salva?.classe==="Histórico ou inativo")motivos.push("Classificado na ficha como histórico ou inativo.");
      if(tse&&salva?.importada&&!declarado)motivos.push("Importado antes do TSE e ausente da declaração atual. Verifique se o endereço mudou.");
      if(salva?.estado==="arquivada")motivos.push("Já arquivado nesta ficha.");
      if(l.estado==="Sem ficha"||l.estado==="Página em outra ficha"||l.estado==="Página repetida na fonte"||l.estado==="arquivada")motivos.push("Confira o vínculo da página institucional.");
      if(l.atual.copia&&institucional)motivos.push("Referência de 21/12/2026. Confira o manual atualizado.");
      const novo=institucional&&!cadastros.has(url)&&!conflito&&(!l.estado||["pendente","confirmada"].includes(l.estado));
      const coincide=institucional&&declarado&&!conflito;
      const revisar=novo||motivos.length>0||!coincide;
      // A página pode estar pendente. A prova é a lista oficial consultada ao vivo.
      const apto=tse&&pagina&&pagina.candidatura_id===l.id&&pagina.classe!=="Histórico ou inativo"&&
        ["pendente","confirmada"].includes(l.estado)&&!l.atual.copia&&!conflito&&!arquivadas.has(url);
      const acao=apto&&novo?"cadastrarRedes":apto&&coincide&&!revisar&&salva?.intacta&&
        salva.estado==="pendente"&&salva.versao===1&&salva.url===url?"confirmarRedes":null;
      const selecao=acao&&pagina?{acao,chave:JSON.stringify([acao,l.id,url,pagina.url,pagina.id,pagina.versao,
        salva?.id,salva?.versao,diferente,declarado]),paginaId:pagina.id,paginaVersao:pagina.versao,
        fonteId:salva?.id,versao:salva?.versao}:null;
      resultados.push({causas,selecao,url,rede,institucional,declarado,estado:salva?.estado,classe:salva?.classe,
        motivos,novo,coincide,diverge:conflito||diferente,historico,revisar});
    }
    return [{id:l.id,resultados,invalidos:invalidos.get(l.id)??0}];
  });
}

export function selecionarRedes(cruzamento:ReturnType<typeof cruzarRedes>,linhas:ReturnType<typeof comparar>,
  acao:"cadastrarRedes"|"confirmarRedes",itens:unknown){
  if(!Array.isArray(itens)||!itens.length||itens.length>1000||itens.some(i=>typeof i!=="string"))return null;
  const pedido=new Set(itens);
  if(pedido.size!==itens.length)return null;
  const pessoas=new Map(linhas.map(l=>[l.id,l]));
  const lote=[];
  for(const c of cruzamento){
    const atual=pessoas.get(c.id)?.atual;
    if(!atual||atual.copia)continue;
    for(const p of c.resultados){
      const s=p.selecao;
      if(!s||s.acao!==acao||!pedido.has(s.chave))continue;
      lote.push({id:c.id,url:p.url,plataforma:p.rede,pagina:atual.pagina,pagina_id:s.paginaId,
        pagina_versao:s.paginaVersao,fonte_id:s.fonteId,versao:s.versao,
        evidencia:atual.casa==="Senado"?manual:arquivoCamara});
    }
  }
  if(lote.length!==pedido.size||new Set(lote.map(i=>i.url)).size!==lote.length)return null;
  return lote;
}

// Só o servidor escolhe os destinos. A ficha tem precedência sobre o diretório.
export function referencias(linhas:ReturnType<typeof comparar>,fontes:RedeSalva[],atuais:Atual[]){
  const sites=fontes.filter(f=>f.plataforma==="Site oficial"||f.plataforma==="Página institucional");
  function dominio(url:string){
    try{return new URL(url).hostname.replace(/^www\./,"");}catch{return "";}
  }
  return linhas.flatMap(l=>{
    const a=l.atual;
    if(!a||!["pendente","confirmada"].includes(l.estado)||a.copia)return [];
    const lista=new Map<string,{id:string;url:string;nome:string;origem:string;pessoal:boolean;
      tipo?:"partido"|"rede";uf?:string;civil?:string;casa?:string;manual?:string;alternativas?:{item:string;url:string}[]}>();
    const incluir=(url:string,pessoal:boolean,origem:string)=>{
      const host=dominio(url);
      if(!host||!endereco(url,pessoal?"Site oficial":"Página institucional")||
        /(^|\.)(camara|senado)\.(leg|gov)\.br$|\.(jus|tse)\.br$|(^|\.)tse\.gov\.br$/.test(host)||
        atuais.some(b=>b.pagina!==a.pagina&&[...b.sites??[],...b.descobertos??[]].some(s=>dominio(s)===host)))return;
      const registros=sites.filter(f=>dominio(f.url)===host);
      if(registros.some(f=>f.candidatura_id!==l.id||f.estado!=="confirmada"||!f.preparar||f.classe==="Histórico ou inativo"))return;
      if(registros.length&&!registros.some(f=>f.url===url))return;
      if(!lista.has(host))lista.set(host,{id:l.id,url,nome:a.nome,origem,pessoal,uf:a.uf,casa:a.casa,civil:a.civil});
    };
    for(const f of sites)if(f.candidatura_id===l.id)incluir(f.url,f.plataforma==="Site oficial","Fonte confirmada na ficha");
    for(const url of a.sites??[])incluir(url,true,"Site indicado pela Câmara");
    for(const url of a.descobertos??[])incluir(url,true,"Site localizado pelo código da Câmara no Wikidata");
    const chave=(url:string)=>url.split(/[?#]/)[0].replace(/^https?:\/\/(?:www\.)?/,"").replace(/\/$/,"");
    const permitido=(url:string)=>!fontes.some(f=>chave(f.url)===chave(url)&&
      (f.candidatura_id!==l.id||f.estado==="arquivada"||f.classe==="Histórico ou inativo"||
      (f.plataforma!=="YouTube"&&(!f.preparar||f.estado!=="confirmada"))));
    const partido=a.partido?.toUpperCase()??"";
    if(partido==="PDT"){
      const url="https://pdt.org.br/index.php/o-pdt/quem-e-quem/"+(a.casa==="Câmara"?"deputados-federais":"senadores")+"/";
      if(permitido(url)&&atuais.filter(b=>b.casa===a.casa&&b.uf===a.uf&&normal(b.nome)===normal(a.nome)).length===1)
        lista.set(url,{id:l.id,url,nome:a.nome,civil:a.civil,uf:a.uf,casa:a.casa,tipo:"partido",pessoal:false,origem:"Diretório do PDT"});
    }
    if(partido==="PCDOB"&&a.casa==="Câmara"){
      const url="https://pcdobnacamara.org.br/deputados-federais/";
      if(permitido(url)&&atuais.filter(b=>b.casa===a.casa&&b.uf===a.uf&&normal(b.nome)===normal(a.nome)).length===1)
        lista.set(url,{id:l.id,url,nome:a.nome,civil:a.civil,uf:a.uf,casa:a.casa,tipo:"partido",pessoal:false,origem:"Diretório do PCdoB"});
    }
    if(partido==="PSOL"&&a.casa==="Câmara"||["PP","PROGRESSISTAS"].includes(partido)){
      const ePsol=partido==="PSOL";
      const url=ePsol?"https://psol50.org.br/parlamentares/":"https://progressistas.org.br/cargo/"+(a.casa==="Câmara"?"deputado-federal":"senador")+"/";
      if(permitido(url)&&atuais.filter(b=>b.casa===a.casa&&b.uf===a.uf&&normal(b.nome)===normal(a.nome)).length===1)
        lista.set(url,{id:l.id,url,nome:a.nome,civil:a.civil,uf:a.uf,casa:a.casa,tipo:"partido",pessoal:false,origem:"Diretório do "+(ePsol?"PSOL":"PP")});
    }
    const base=diretorios.get(partido);
    const slug=normal(a.nome).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    if(base&&slug.includes("-")&&atuais.filter(b=>normal(b.nome)===normal(a.nome)).length===1){
      const caminho=partido==="MDB"&&normal(a.nome)==="DELEGADO PALUMBO"?"mario-palumbo":slug;
      const url=base+caminho+(partido==="REPUBLICANOS"?"":"/");
      if(permitido(url))lista.set(url,{id:l.id,url,nome:a.nome,civil:a.civil,uf:a.uf,casa:a.casa,
        tipo:"partido",pessoal:false,origem:"Diretório do "+partido,
        manual:["NOVO","MDB"].includes(partido)?undefined:"Revisão manual após recusas HTTP 403",
        alternativas:a.alternativas?.filter(p=>!fontes.some(f=>f.url===p.url&&(f.candidatura_id!==l.id||f.estado==="arquivada"||f.classe==="Histórico ou inativo")))});
    }
    for(const url of a.redes){
      if(!endereco(url,"YouTube")||!permitido(url)||atuais.some(b=>b!==a&&b.redes.includes(url)))continue;
      lista.set(url,{id:l.id,url,nome:a.nome,tipo:"rede",pessoal:false,origem:"YouTube Data API · "+a.casa,
        manual:!process.env.YOUTUBE_API_KEY?.trim()?"YouTube Data API sem chave configurada":
          url.includes("/c/")?"Endereço antigo de canal":undefined});
    }
    return [...lista.values()];
  });
}

function sitesPessoais(valores:unknown){
  if(!Array.isArray(valores))return [];
  return valores.flatMap(s=>{
    if(typeof s!=="string")return [];
    const site=s.trim().replace(/^https?:\/\//i,"");
    return /^(?:www\.)?[a-z0-9-]+\.(?:com|org|net)(?:\.br)?\/?$/i.test(site)
      ?[new URL("https://"+site).href]:[];
  });
}

const diretorios=new Map([
  ["NOVO","https://novo.org.br/eleitos/"],
  ["MDB","https://www.mdb.org.br/parlamentares/"],
  ["PT","https://pt.org.br/"],
  ["REPUBLICANOS","https://republicanos10.org.br/quem-e-quem/"]
]);

// P7480 identifica o deputado na Câmara. P856 só sugere onde procurar.
// A consulta é única e não envia nomes, candidaturas ou fichas do painel.
type Entrada={p?:{value:string};rede?:{value:string};valor?:{value:string};codigo?:{value?:string};site?:{value?:string}};
async function buscarSites():Promise<Entrada[]>{
  const query="SELECT DISTINCT ?codigo ?site WHERE { ?p wdt:P7480 ?codigo ; wdt:P856 ?site . } LIMIT 10000";
  return consultarWiki(query);
}
async function consultarWiki(query:string):Promise<Entrada[]>{
  const url="https://query.wikidata.org/sparql?format=json&query="+encodeURIComponent(query);
  const r=await fetch(url,{signal:AbortSignal.timeout(8500),redirect:"error",cache:"no-store",
    headers:{Accept:"application/sparql-results+json","User-Agent":"ForaDaPauta/1.0 (https://foradapauta.org/)"}});
  if(!r.ok||!r.body)throw Error();
  const leitor=r.body.getReader(),partes:Uint8Array[]=[];
  let n=0;
  for(;;){
    const {done,value}=await leitor.read();
    if(done)break;
    n+=value.byteLength;
    if(n>4000000){await leitor.cancel();throw Error();}
    partes.push(value);
  }
  const linhas=JSON.parse(Buffer.concat(partes).toString("utf8")).results?.bindings;
  if(!Array.isArray(linhas))throw Error();
  return linhas;
}

export function associarSites(membros:Atual[],linhas:Entrada[]){
  const urls=new Map<string,Set<string>>();
  for(const linha of linhas){
    const id=linha?.codigo?.value;
    if(!id||!/^\d+$/.test(id))continue;
    const site=sitesPessoais([linha.site?.value])[0];
    if(!site||!endereco(site,"Site oficial"))continue;
    const grupo=urls.get(id)??new Set<string>();
    grupo.add(site);
    urls.set(id,grupo);
  }
  for(const a of membros){
    const id=a.pagina.split("/").pop()??"";
    const nomes=normal(a.nome).toLowerCase().split(/[^a-z0-9]+/).filter(n=>n.length>=3);
    const sites=[...urls.get(id)??[]].filter(u=>{
      const host=new URL(u).hostname.replace(/^www\./,"").split(".")[0].replace(/-/g,"");
      return nomes.length>=2&&nomes.filter(n=>host.includes(n)).length>=2;
    });
    if(sites.length)a.descobertos=sites.slice(0,2);
  }
}

let pesquisa:Promise<Entrada[]>|undefined;
let expira=0;
function diretorioSites(){
  if(!pesquisa||Date.now()>expira){
    expira=Date.now()+3600000;
    pesquisa=buscarSites().catch(e=>{pesquisa=undefined;throw e;});
  }
  return pesquisa;
}

// IDs legislativos públicos. Nenhum dado das fichas é enviado.
// As sugestões não entram na pontuação nem na lista de importação.
const propriedades=new Map([
  ["P2003","https://instagram.com/"],["P2002","https://x.com/"],
  ["P2013","https://facebook.com/"],["P2397","https://youtube.com/channel/"],
  ["P7085","https://tiktok.com/@"]
]);
let cacheRedes:{ate:number;dados:Promise<Entrada[]>}|undefined;
async function redesPublicas(membros:Atual[]){
  if(!membros.length)return [];
  if(cacheRedes&&cacheRedes.ate>Date.now())return cacheRedes.dados;
  const props=[...propriedades.keys()].map(k=>"wdt:"+k).join(" ");
  // O conjunto global de códigos legislativos permite detectar endereço
  // compartilhado com outro parlamentar, mesmo fora do partido consultado.
  const query="SELECT DISTINCT ?p ?codigo ?rede ?valor WHERE { ?p wdt:P7480 ?codigo . VALUES ?rede { "+props+" } ?p ?rede ?valor . } LIMIT 10000";
  const dados=consultarWiki(query).then(linhas=>{
    if(linhas.length>=10000)throw Error("Consulta de pistas truncada");
    return linhas;
  }).catch(e=>{cacheRedes=undefined;throw e;});
  cacheRedes={ate:Date.now()+3600000,dados};
  return dados;
}

export function associarPistas(membros:Atual[],linhas:Entrada[]){
  const grupos=new Map<string,Map<string,string>>();
  const identidades=new Map<string,Set<string>>();
  const donos=new Map<string,Set<string>>();
  for(const l of linhas){
    const id=l?.codigo?.value,item=l?.p?.value?.match(/^https?:\/\/www\.wikidata\.org\/entity\/(Q\d+)$/)?.[1];
    const prop=l?.rede?.value?.split("/").pop()??"",prefixo=propriedades.get(prop),v=l?.valor?.value;
    if(!id||!/^\d{1,10}$/.test(id)||!item)continue;
    const itens=identidades.get(id)??new Set<string>();itens.add(item);identidades.set(id,itens);
    if(!prefixo||!v||!/^@?[\w.-]{1,100}$/.test(v))continue;
    if(prop==="P2397"&&!/^UC[\w-]{22}$/.test(v))continue;
    const url=perfis([prefixo+v.replace(/^@/,"")])[0];
    if(!url)continue;
    const mapa=grupos.get(id)??new Map<string,string>();
    grupos.set(id,mapa.set(url,item));
    donos.set(url,(donos.get(url)??new Set<string>()).add(id));
  }
  for(const m of membros){
    const grupo=grupos.get(m.pagina.split("/").pop()??"");
    if(!grupo||identidades.get(m.pagina.split("/").pop()??"")?.size!==1)continue;
    m.alternativas=[...grupo].filter(([url])=>donos.get(url)?.size===1)
      .map(([url,item])=>({url,item:"https://www.wikidata.org/wiki/"+item}));
  }
}
