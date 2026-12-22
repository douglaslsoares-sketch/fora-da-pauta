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
    if(links.size>100)throw Error("Página genérica");
  }
  return [...links];
}

async function ler(url:URL,signal:AbortSignal){
  const [ip]=await resolve4(url.hostname);
  if(!ip||!publico(ip))throw Error("Destino inválido");
  signal.throwIfAborted();
  // Conexão presa ao IP conferido. Sem redirecionamentos, cookies ou credenciais.
  return new Promise<string>((resolve,reject)=>{
    const req=get(url,{signal,agent:false,family:4,lookup:(_host,_options,done)=>done(null,ip,4),
      headers:{Accept:"text/html","Accept-Encoding":"identity","User-Agent":"ForaDaPauta.org/1.0"}},res=>{
      res.on("error",reject);
      if(res.statusCode!==200||!/^text\/html\b/i.test(res.headers["content-type"]??"")){
        res.destroy();reject(Error("Página indisponível"));return;
      }
      const partes:Buffer[]=[];
      let n=0;
      res.on("data",(b:Buffer)=>{
        n+=b.length;
        if(n>1500000){res.destroy(Error("Página extensa"));return;}
        partes.push(b);
      });
      res.on("end",()=>resolve(Buffer.concat(partes).toString("utf8")));
    });
    req.on("error",reject);
  });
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
  const signal=AbortSignal.timeout(6500);
  try{
    const html=await Promise.race([ler(url,signal),new Promise<never>((_,reject)=>
      signal.addEventListener("abort",()=>reject(Error("Tempo excedido")),{once:true}))]);
    if(referencia?.tipo==="partido")return perfilPartidario(html,referencia);
    if(referencia?.tipo==="rede")return descricaoCanal(html,nome);
    if(pessoal&&!identifica(html,nome))return {links:[],falha:false,semNome:true};
    return {links:extrair(html,pessoal),falha:false};
  }catch{return {links:[],falha:true};}
}

const semIdentidade={links:[] as string[],falha:false,semNome:true};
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

// Considere apenas a descrição do próprio canal, nunca vídeos, comentários ou sugestões.
export function descricaoCanal(html:string,nome:string){
  const pos=html.indexOf('"channelMetadataRenderer"');
  if(pos<0)return semIdentidade;
  const trecho=html.slice(pos,pos+24000);
  const inicio=trecho.indexOf("{");
  if(inicio<0)return semIdentidade;
  let nivel=0,aspas=false,fim=0;
  for(let i=inicio;i<trecho.length;i++){
    if(aspas&&trecho[i]==="\\"){i++;continue;}
    if(trecho[i]==='"')aspas=!aspas;
    if(aspas)continue;
    if(trecho[i]==="{")nivel++;
    if(trecho[i]==="}"&&--nivel===0){fim=i+1;break;}
  }
  if(!fim)return semIdentidade;
  const dados=JSON.parse(trecho.slice(inicio,fim));
  const campo=(chave:string):string=>typeof dados?.[chave]==="string"?dados[chave]:"";
  if(!palavras(nome).includes(" ")||!(" "+palavras(campo("title"))+" ").includes(" "+palavras(nome)+" "))return semIdentidade;
  const links=new Set<string>();
  for(const [url] of campo("description").matchAll(/https?:\/\/[^\s<>"']+/gi)){
    for(const rede of plataformas.slice(0,5)){
      if(rede==="YouTube")continue;
      const link=endereco(url.replace(/^http:/i,"https:").replace(/[),.;!]+$/,""),rede);
      if(link)links.add(link);
    }
  }
  return {links:[...links],falha:false};
}
