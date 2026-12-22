import "server-only";
import {resolve4} from "node:dns/promises";
import {get} from "node:https";
import {isIPv4} from "node:net";
import {endereco,plataformas} from "./fontes-politicos";
import {podeLer,type Fonte,type Pagina} from "./verificar-perfis";

export function publico(ip:string){
  if(!isIPv4(ip))return false;
  const [a,b,c]=ip.split(".").map(Number);
  return a>0&&a<224&&a!==10&&a!==127&&!(a===100&&b>=64&&b<128)&&
    !(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&
    !(a===192&&(b===168||(b===0&&(c===0||c===2))||(b===88&&c===99)))&&
    !(a===198&&(b===18||b===19||(b===51&&c===100)))&&!(a===203&&b===0&&c===113)&&ip!=="168.63.129.16";
}

// Isola a navegação geral e aceita somente links diretos de perfis no conteúdo.
export function extrair(html:string,pessoal=false){
  const texto=html.replace(/<!--[\s\S]*?-->/g," ")
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const limpo=pessoal?texto:texto.replace(/<(nav|footer|header|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const corpo=pessoal?limpo:limpo.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1]??limpo;
  const links=new Set<string>();
  for(const [tag] of corpo.matchAll(/<a\s[^<>]{1,4096}>/gi)){
    const href=tag.match(/\shref\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    if(!href)continue;
    const url=(href[1]??href[2]).trim().replace(/^\/\//,"https://").replace(/&amp;/gi,"&");
    for(const rede of plataformas){
      if(rede==="Site oficial"||rede==="Página institucional")continue;
      const link=endereco(url,rede);
      if(link){links.add(link);break;}
    }
    if(links.size>100)throw new Falha("Página com mais de 100 links de perfis");
  }
  return [...links];
}

class Falha extends Error {}
export function destino(origem:URL,local:string){
  let proxima:URL;
  try{proxima=new URL(local,origem);}catch{throw new Falha("Redirecionamento inválido");}
  proxima.hash="";
  const raiz=(u:URL)=>u.hostname.replace(/^www\./,"");
  if(!local||!endereco(proxima.href)||proxima.protocol!=="https:"||proxima.username||proxima.password||
    proxima.port||raiz(proxima)!==raiz(origem)||proxima.search!==origem.search||
    proxima.pathname.replace(/\/$/,"")!==origem.pathname.replace(/\/$/,""))
    throw new Falha("Redirecionamento bloqueado por mudança de destino");
  return proxima;
}
export function diagnostico(e:unknown,tempo=false){
  if(tempo)return "Tempo de leitura excedido";
  if(e instanceof Falha)return e.message;
  const codigo=String((e as NodeJS.ErrnoException)?.code??"");
  if(/^(ENOTFOUND|ENODATA|EAI_AGAIN|ESERVFAIL|EREFUSED)$/.test(codigo))return "Falha de DNS ("+codigo+")";
  if(/CERT|TLS|SSL|SELF_SIGNED|VERIFY_LEAF/.test(codigo))return "Falha no certificado ou na conexão HTTPS";
  if(/^(ECONNRESET|ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|ETIMEDOUT|EPIPE)$/.test(codigo))return "Falha de conexão ("+codigo+")";
  if(e instanceof SyntaxError)return "Metadados inválidos";
  return "Falha inesperada na leitura";
}

async function requisitar(url:URL,signal:AbortSignal){
  const [ip]=await resolve4(url.hostname);
  if(!ip||!publico(ip))throw new Falha("Destino de rede não permitido");
  signal.throwIfAborted();
  // Nova resolução e conexão presa ao IP conferido a cada salto, sem cookies.
  return new Promise<string|URL>((resolve,reject)=>{
    const req=get(url,{signal,agent:false,family:4,lookup:(_host,_options,done)=>done(null,ip,4),
      headers:{Accept:"text/html","Accept-Encoding":"identity","User-Agent":"ForaDaPauta.org/1.0"}},res=>{
      res.on("error",reject);
      const status=res.statusCode??0;
      if([301,302,303,307,308].includes(status)){
        try{resolve(destino(url,res.headers.location??""));}catch(e){reject(e);}
        res.destroy();return;
      }
      if(status!==200||!/^text\/html\b/i.test(res.headers["content-type"]??"")){
        reject(new Falha(status!==200?"HTTP "+status:"Resposta sem HTML"));res.destroy();return;
      }
      const partes:Buffer[]=[];
      let n=0;
      res.on("data",(b:Buffer)=>{
        n+=b.length;
        if(n>1500000){res.destroy(new Falha("Página acima de 1,5 MB"));return;}
        partes.push(b);
      });
      res.on("end",()=>resolve(Buffer.concat(partes).toString("utf8")));
    });
    req.on("error",reject);
  });
}

export async function seguir(url:URL,signal:AbortSignal,ler=requisitar){
  const vistos=new Set<string>();
  for(;;){
    if(vistos.has(url.href))throw new Falha("Ciclo de redirecionamentos");
    if(vistos.size>=4)throw new Falha("Mais de três redirecionamentos");
    vistos.add(url.href);
    const resposta=await ler(url,signal);
    if(typeof resposta==="string")return {html:resposta,final:url.href,saltos:vistos.size-1};
    url=resposta;
  }
}

async function baixar(url:URL){
  const signal=AbortSignal.timeout(7500);
  return Promise.race([seguir(url,signal),new Promise<never>((_,reject)=>
    signal.addEventListener("abort",()=>reject(new Falha("Tempo de leitura excedido")),{once:true}))]);
}
export async function conferir(f:Fonte):Promise<Pagina>{
  if(!podeLer(f))throw Error("Fonte não selecionada");
  const url=new URL(f.url);
  const institucional=f.plataforma==="Página institucional"&&/\.(leg|gov|jus)\.br$/.test(url.hostname)&&url.pathname!=="/";
  const base={id:f.id,candidatura:f.candidatura_id,url:f.url,institucional};
  return {...base,...await consultar(url)};
}

type Referencia={url:string;pessoal:boolean;nome:string;tipo?:"partido"|"rede";uf?:string;civil?:string};
export async function conferirReferencia(r:Referencia){
  if(!endereco(r.url,r.tipo==="rede"?"YouTube":"Site oficial"))throw Error("Endereço inválido");
  const url=new URL(r.url);
  if(r.tipo==="rede")url.hostname="www.youtube.com";
  return consultar(url,r.pessoal,r.nome,r);
}

export function identifica(html:string,nome:string){
  const limpar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const titulo=limpar(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]??"");
  const alvo=limpar(nome);
  return alvo.split(" ").length>=2&&(" "+titulo+" ").includes(" "+alvo+" ");
}

async function consultar(url:URL,pessoal=false,nome="",referencia?:Referencia){
  try{
    const {html,final,saltos}=await baixar(url);
    const resultado=referencia?.tipo==="partido"?perfilPartidario(html,referencia):
      referencia?.tipo==="rede"?descricaoCanal(html,nome,referencia.url):
      pessoal&&!identifica(html,nome)?{...semIdentidade,motivo:"Nome ausente ou diferente no título do site"}:
      {links:extrair(html,pessoal),falha:false};
    if(referencia&&referencia.tipo!=="rede"){
      const canais=resultado.links.filter(u=>endereco(u,"YouTube"));
      // Um site pode publicar o ID e o @ do mesmo canal. Verifique no próprio YouTube.
      const id=canais.find(u=>u.includes("/channel/UC"));
      if(id&&canais.length>1){
        try{
          const canal=new URL(id);
          canal.hostname="www.youtube.com";
          const prova=descricaoCanal((await baixar(canal)).html,nome,id);
          return {...resultado,final,saltos,equivalentes:prova.equivalentes,notaCanal:prova.motivo};
        }catch(e){return {...resultado,final,saltos,notaCanal:diagnostico(e)};}
      }
    }
    return {...resultado,final,saltos};
  }catch(e){return {links:[],falha:true,motivo:diagnostico(e)};}
}

const semIdentidade={links:[] as string[],falha:false,semNome:true,motivo:"Nome, UF ou cargo sem correspondência no diretório"};
const palavras=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .toUpperCase().replace(/[^A-Z0-9]+/g," ").trim();
export function perfilPartidario(html:string,r:Referencia){
  const corpo=html.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style|footer|nav|header|aside|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const rotulo=(s:string)=>palavras(s.replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," "));
  const nome=palavras(r.nome);
  const cabecalho=[...corpo.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)].some(m=>rotulo(m[1])===nome);
  const texto=" "+rotulo(corpo.slice(0,120000))+" ";
  const civil=r.civil&&palavras(r.civil)!==nome&&texto.includes(" "+palavras(r.civil)+" ");
  if(!nome.includes(" ")||(!cabecalho&&!identifica(corpo,r.nome))||
    (!civil&&(!r.uf||!texto.includes(" "+r.uf+" ")||!/(DEPUTAD[OA]( A)? FEDERAL|SENADOR)/.test(texto))))return semIdentidade;
  // Isole os contatos do parlamentar das notícias e redes do partido.
  const partes=corpo.split(/Redes\s+Sociais/i);
  const trecho=(partes[1]??corpo.split(/Informaç[õo]es de contato|(?:Telefone|E-mail)\s*:/i).slice(1).join(" ")).slice(0,9000)
    .split(/Ajude a melhorar|Outros eleitos|[ÚU]ltimas not[ií]cias|Compartilhe|<article\b/i)[0];
  const links=extrair(trecho.replace(/href=(["'])http:\/\//gi,"href=$1https://"))
    .filter(url=>!/(?:^|\/)(?:@)?(?:partidonovo\w*|novo30|ptbrasil|ptnacional|republicanos10\w*|partidorepublicanos\w*)$/i.test(url));
  return {links,falha:false};
}

// Somente os metadados do canal, sem vídeos, comentários ou recomendações.
function canalJson(html:string){
  const pos=html.indexOf('"channelMetadataRenderer"');
  if(pos<0)return {};
  const trecho=html.slice(pos,pos+48000);
  const inicio=trecho.indexOf("{");
  if(inicio<0)return {};
  let nivel=0,aspas=false;
  for(let i=inicio;i<trecho.length;i++){
    if(aspas&&trecho[i]==="\\"){i++;continue;}
    if(trecho[i]==='"')aspas=!aspas;
    if(aspas)continue;
    if(trecho[i]==="{")nivel++;
    if(trecho[i]==="}"&&--nivel===0){
      try{return JSON.parse(trecho.slice(inicio,i+1));}catch{return {};}
    }
  }
  return {};
}

export function descricaoCanal(html:string,nome:string,origem?:string):{
  links:string[];falha:boolean;semNome?:boolean;motivo?:string;equivalentes?:string[]
}{
  const dados=canalJson(html);
  const campo=(chave:string):string=>typeof dados?.[chave]==="string"?dados[chave]:"";
  const meta=new Map<string,string>();
  const cabeca=html.split(/<\/head\s*>/i,1)[0].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"");
  for(const [tag] of cabeca.matchAll(/<(?:meta|link)\s[^<>]{1,4096}>/gi)){
    const attrs=new Map<string,string>();
    for(const m of tag.matchAll(/\s([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))
      attrs.set(m[1].toLowerCase(),(m[2]??m[3]).replace(/&amp;/gi,"&").replace(/&#39;/g,"'"));
    const k=attrs.get("property")||attrs.get("name")||attrs.get("itemprop")||attrs.get("rel");
    if(k)meta.set(k.toLowerCase(),attrs.get("content")||attrs.get("href")||"");
  }
  const titulo=campo("title")||meta.get("og:title")||cabeca.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]||"";
  if(!titulo)return {...semIdentidade,motivo:"Metadados do canal ausentes"};
  if(!palavras(nome).includes(" ")||!(" "+palavras(titulo)+" ").includes(" "+palavras(nome)+" "))
    return {...semIdentidade,motivo:"Nome do canal diferente ou insuficiente"};
  const links=new Set<string>();
  const descricao=campo("description")||meta.get("og:description")||meta.get("description")||"";
  for(const [url] of descricao.matchAll(/https?:\/\/[^\s<>"']+/gi)){
    for(const rede of plataformas.slice(0,5)){
      if(rede==="YouTube")continue;
      const link=endereco(url.replace(/^http:/i,"https:").replace(/[),.;!]+$/,""),rede);
      if(link)links.add(link);
    }
  }
  const urls=[campo("channelUrl"),campo("vanityChannelUrl"),meta.get("og:url"),meta.get("canonical")]
    .map(u=>endereco(u,"YouTube")).filter((u):u is string=>!!u);
  const ids=new Set([campo("externalId"),meta.get("channelid")||"",...urls.map(u=>u.split("/channel/")[1])].filter(Boolean));
  const id=[...ids][0];
  const esperado=origem?.split("/channel/")[1];
  if(ids.size>1||(esperado&&id&&esperado!==id))return {...semIdentidade,motivo:"Identificadores de canal incompatíveis"};
  const canonico="https://youtube.com/channel/"+id;
  const nomes=[...new Set(urls.filter(u=>u.includes("/@")))];
  const equivalentes=id&&/^UC[\w-]{22}$/.test(id)&&nomes.length===1&&
    (origem===canonico||origem===nomes[0])?[canonico,nomes[0]]:undefined;
  return {links:[...links],falha:false,equivalentes,motivo:!descricao?"Canal identificado sem descrição pública":undefined};
}
