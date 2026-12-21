import "server-only";
import { endereco, plataformas } from "./fontes-politicos";

export const arquivoCamara="https://dadosabertos.camara.leg.br/arquivos/deputados/json/deputados.json";
export const listaSenado="https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json";
export const manual="https://www12.senado.leg.br/manualdecomunicacao/como-citar-os-senadores";
export const listaCamara="https://dadosabertos.camara.leg.br/api/v2/deputados";
type Atual={copia?:boolean;casa:"Câmara"|"Senado"; nome:string; civil:string; uf:string; pagina:string; redes:string[]};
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

type Deputado={id:number;nome:string;siglaUf:string};
type Dados={uri:string;nomeCivil:string;urlRedeSocial?:string[]};
export function camara(atuais:Deputado[],arquivo:Dados[]):Atual[]{
  const porId=new Map<string,Dados>();
  for(const d of arquivo){
    const id=d.uri?.match(/\/deputados\/(\d+)\/?$/)?.[1];
    if(id)porId.set(id,d);
  }
  if(!atuais.length||new Set(atuais.map(d=>codigo(d.id))).size!==atuais.length)throw Error("Lista incompleta");
  return atuais.map(d=>{
    const id=codigo(d.id), ficha=porId.get(id);
    return {casa:"Câmara",nome:campo(d.nome),civil:ficha?.nomeCivil?.trim()??"",uf:campo(d.siglaUf),
      pagina:"https://www.camara.leg.br/deputados/"+id,redes:perfis(ficha?.urlRedeSocial)};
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

type Senador={IdentificacaoParlamentar:{CodigoParlamentar:string;NomeParlamentar:string;NomeCompletoParlamentar:string;UfParlamentar?:string};Mandato?:{UfParlamentar:string;Exercicios?:{Exercicio:{DataInicio:string;DataFim?:string}[]}}};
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
    return {casa:"Senado",nome,uf,civil:campo(d.NomeCompletoParlamentar),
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
