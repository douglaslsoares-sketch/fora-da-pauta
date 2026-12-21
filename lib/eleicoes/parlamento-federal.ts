import "server-only";
import { endereco, plataformas } from "./fontes-politicos";

export const arquivoCamara="https://dadosabertos.camara.leg.br/arquivos/deputados/json/deputados.json";
export const listaSenado="https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json";
export const manual="https://www12.senado.leg.br/manualdecomunicacao/como-citar-os-senadores";
export const listaCamara="https://dadosabertos.camara.leg.br/api/v2/deputados";
type Atual={casa:"Câmara"|"Senado"; nome:string; civil:string; uf:string; pagina:string; redes:string[]};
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

export function lerManual(html:string){
  const porNome=new Map<string,string[]>();
  const hosts:Record<string,string>={INSTAGRAM:"instagram.com/",FACEBOOK:"facebook.com/",X:"x.com/",TWITTER:"x.com/",TIKTOK:"tiktok.com/@",YOUTUBE:"youtube.com/@"};
  for(const linha of html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)??[]){
    const col=(linha.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi)??[]).map(v=>v.replace(/<[^>]*>/g,"").replace(/&nbsp;|&#160;/gi," ").trim());
    if(col.length!==8||!col[0]||!/^@[a-z0-9_.-]+$/i.test(col[7]))continue;
    const host=hosts[normal(col[6])];
    if(!host)continue;
    const chave=normal(col[0])+"|"+col[2];
    const links=perfis(["https://"+host+col[7].slice(1)]);
    if(links.length)porNome.set(chave,Array.from(new Set([...(porNome.get(chave)??[]),...links])));
  }
  return porNome;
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
  if(!r.ok||Number(r.headers.get("content-length"))>16000000)throw Error("Fonte indisponível");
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
    const membros=senado(senadores.value,guia.status==="fulfilled"?guia.value:new Map());
    if(!membros.some(s=>s.redes.length))avisos.push("Nenhum perfil pôde ser associado pelo manual do Senado.");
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
    const estado=!fichas.has(e.id)?"Sem ficha":existentes.some(r=>r.candidatura_id!==e.id)?"Página em outra ficha":existentes[0]?.estado??"";
    const links=(atual?.redes??[]).map(url=>{
      const ids=donos?.get(url)??[];
      const situacao=!donos?"TSE indisponível":ids.some(id=>id!==e.id.replace(/^0+/,""))?"Outra candidatura também ou exclusivamente":ids.length?"Coincide com o TSE":"Sem correspondência no TSE";
      return {url,situacao};
    });
    return {id:e.id,nome:e.nomeUrna,civil:e.nomeCompleto,uf:e.uf,eleicao:e.cargo==="senador"?"Senado":"Câmara",atual,ambiguo,estado,links};
  }).sort((a,b)=>Number(!!b.atual)-Number(!!a.atual)||a.nome.localeCompare(b.nome,"pt-BR"));
}
