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

export async function conferirReferencia(r:{url:string;pessoal:boolean;nome:string}){
  if(!endereco(r.url,"Site oficial"))throw Error("Endereço inválido");
  return consultar(new URL(r.url),r.pessoal,r.nome);
}

export function identifica(html:string,nome:string){
  const limpar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const titulo=limpar(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]??"");
  const alvo=limpar(nome);
  return alvo.split(" ").length>=2&&(" "+titulo+" ").includes(" "+alvo+" ");
}

async function consultar(url:URL,pessoal=false,nome=""){
  const signal=AbortSignal.timeout(6500);
  try{
    const html=await Promise.race([ler(url,signal),new Promise<never>((_,reject)=>
      signal.addEventListener("abort",()=>reject(Error("Tempo excedido")),{once:true}))]);
    if(pessoal&&!identifica(html,nome))return {links:[],falha:false,semNome:true};
    return {links:extrair(html,pessoal),falha:false};
  }catch{return {links:[],falha:true};}
}
