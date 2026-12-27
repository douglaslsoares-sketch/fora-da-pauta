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
  const limpo=pessoal?texto.replace(/<(article|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," "):texto.replace(/<(nav|footer|header|aside)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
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
  if(tempo||(e instanceof Error&&e.name==="TimeoutError"))return "Tempo de leitura excedido";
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
      const parser=htmlUtil(),decoder=new TextDecoder();
      let n=0;
      res.on("data",(b:Buffer)=>{
        n+=b.length;
        if(n>4500000){res.destroy(new Falha("Tráfego acima de 4,5 MB"));return;}
        try{parser.adicionar(decoder.decode(b,{stream:true}));}
        catch(e){res.destroy(e as Error);}
      });
      res.on("end",()=>{
        try{parser.adicionar(decoder.decode());resolve(parser.finalizar());}catch(e){reject(e);}
      });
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
// Os diretórios coletivos são compartilhados por todos os parlamentares da Casa.
// Reutilize a leitura em andamento por um intervalo curto, sem armazenar fichas.
const pdtDiretorios=new Set(["https://pdt.org.br/index.php/o-pdt/quem-e-quem/deputados-federais/","https://pdt.org.br/index.php/o-pdt/quem-e-quem/senadores/"]);
const psolDiretorio="https://psol50.org.br/parlamentares/";
const ppDiretorios=new Set(["https://progressistas.org.br/cargo/deputado-federal/","https://progressistas.org.br/cargo/senador/"]);
const pcdobDiretorio="https://pcdobnacamara.org.br/deputados-federais/";
const diretoriosCompartilhados=new Set([...pdtDiretorios,psolDiretorio,...ppDiretorios,pcdobDiretorio]);
const cacheDiretorios=new Map<string,{ate:number;dados:ReturnType<typeof baixar>}>();
function baixarReferencia(url:URL,partidaria:boolean){
  if(!partidaria||!diretoriosCompartilhados.has(url.href))return baixar(url);
  const anterior=cacheDiretorios.get(url.href);
  if(anterior&&anterior.ate>Date.now())return anterior.dados;
  const dados=baixar(url);
  cacheDiretorios.set(url.href,{ate:Date.now()+45000,dados});
  void dados.catch(()=>{if(cacheDiretorios.get(url.href)?.dados===dados)cacheDiretorios.delete(url.href);});
  return dados;
}
export async function conferir(f:Fonte):Promise<Pagina>{
  if(!podeLer(f))throw Error("Fonte não selecionada");
  const url=new URL(f.url);
  const institucional=f.plataforma==="Página institucional"&&/\.(leg|gov|jus)\.br$/.test(url.hostname)&&url.pathname!=="/";
  const base={id:f.id,candidatura:f.candidatura_id,url:f.url,institucional};
  return {...base,...await consultar(url)};
}

type Referencia={url:string;pessoal:boolean;nome:string;tipo?:"partido"|"rede";uf?:string;civil?:string;casa?:string};
export async function conferirReferencia(r:Referencia){
  if(!endereco(r.url,r.tipo==="rede"?"YouTube":"Site oficial"))throw Error("Endereço inválido");
  const url=new URL(r.url);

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
    if(referencia?.tipo==="rede")return await consultarCanal(referencia.url,nome);
    const {html,final,saltos}=await baixarReferencia(url,referencia?.tipo==="partido");
    const peloCorpo=pessoal&&!identifica(html,nome)&&referencia&&identidadeNoConteudo(html,referencia);
    const resultado=referencia?.tipo==="partido"?perfilPartidario(html,referencia):
      pessoal&&!identifica(html,nome)&&!peloCorpo?{...semIdentidade,motivo:"Identidade não comprovada no título ou no conteúdo"}:
      {links:extrair(html,pessoal),falha:false,criterio:peloCorpo?"Nome no cabeçalho ou metadados corroborados, cargo e UF ou nome civil":pessoal?"Título do site":"Ficha confirmada"};
    if(referencia){
      const canais=resultado.links.filter(u=>endereco(u,"YouTube"));
      // Um site pode publicar o ID e o @ do mesmo canal. Verifique no próprio YouTube.
      const id=canais.find(u=>u.includes("/channel/UC"));
      if(id&&canais.length>1){
        try{
          const prova=await consultarCanal(id,nome);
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
  if(pdtDiretorios.has(r.url))return perfilPDT(html,r);
  if(r.url===psolDiretorio)return perfilPSOL(html,r);
  if(r.url===pcdobDiretorio)return perfilPCdoB(html,r);
  if(ppDiretorios.has(r.url))return perfilPP(html,r);
  const corpo=html.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style|footer|nav|header|aside|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const url=new URL(r.url);
  if(url.hostname.replace(/^www\./,"")==="mdb.org.br"&&/^\/parlamentares\/[a-z0-9-]+\/$/.test(url.pathname))return perfilMDB(corpo,r);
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

// A ficha do MDB lista contatos do parlamentar, antes de "Outros Integrantes".
const estadosMDB:Record<string,string>={AC:"ACRE",AL:"ALAGOAS",AP:"AMAPA",AM:"AMAZONAS",BA:"BAHIA",CE:"CEARA",DF:"DISTRITO FEDERAL",ES:"ESPIRITO SANTO",GO:"GOIAS",MA:"MARANHAO",MT:"MATO GROSSO",MS:"MATO GROSSO DO SUL",MG:"MINAS GERAIS",PA:"PARA",PB:"PARAIBA",PR:"PARANA",PE:"PERNAMBUCO",PI:"PIAUI",RJ:"RIO DE JANEIRO",RN:"RIO GRANDE DO NORTE",RS:"RIO GRANDE DO SUL",RO:"RONDONIA",RR:"RORAIMA",SC:"SANTA CATARINA",SP:"SAO PAULO",SE:"SERGIPE",TO:"TOCANTINS"};
export function perfilMDB(html:string,r:Referencia){
  const texto=(s:string)=>palavras(s.replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," "));
  const nome=palavras(r.nome),estado=estadosMDB[r.uf??""];
  if(!nome.includes(" ")||!estado)return semIdentidade;
  const titulos=[...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi)].filter(m=>texto(m[1])===nome);
  if(titulos.length!==1)return semIdentidade;
  const inicio=titulos[0].index!+titulos[0][0].length;
  const anterior=texto(html.slice(Math.max(0,titulos[0].index!-16000),titulos[0].index));
  if(!anterior.includes("PARLAMENTARES EM EXERCICIO"))return semIdentidade;
  const trecho=html.slice(inicio,inicio+30000);
  const fim=[...trecho.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/gi)].find(m=>texto(m[1])==="OUTROS INTEGRANTES");
  if(!fim||fim.index===undefined)return {...semIdentidade,motivo:"Limite da ficha individual do MDB não identificado"};
  const ficha=trecho.slice(0,fim.index);
  const primeiroLink=ficha.search(/(?:facebook|instagram|twitter|x|youtube|tiktok)\.com/i);
  if(primeiroLink<0)return {...semIdentidade,motivo:"Contatos individuais do MDB não identificados"};
  const identificacao=" "+texto(ficha.slice(0,primeiroLink))+" ";
  const cargo=r.casa==="Câmara"?/\bDEPUTAD[OA] FEDERAL\b/:r.casa==="Senado"?/\bSENADOR(?:A)?\b/:null;
  // Use a denominação por extenso, excluindo estados cujo nome contém o esperado.
  const estados=Object.values(estadosMDB).sort((a,b)=>b.length-a.length).filter(e=>identificacao.includes(" "+e+" "));
  const especificos=estados.filter(e=>!estados.some(outro=>outro!==e&&(" "+outro+" ").includes(" "+e+" ")));
  if(!cargo?.test(identificacao)||especificos.length!==1||especificos[0]!==estado)return semIdentidade;
  const links=new Set<string>();
  for(const a of ficha.matchAll(/<a\s[^<>]{1,4096}>([\s\S]*?)<\/a\s*>/gi)){
    const href=a[0].match(/\shref\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    const visivel=a[1].replace(/<[^>]*>/g,"").trim().replace(/&amp;/gi,"&").replace(/^http:/i,"https:");
    const alvo=(href?.[1]??href?.[2]??"").replace(/&amp;/gi,"&").replace(/^http:/i,"https:");
    for(const rede of plataformas.slice(0,5)){
      const link=endereco(alvo,rede);
      // A própria ficha exibe a URL como texto. Não use ícones ou links de rodapé.
      if(link&&link===endereco(visivel,rede)&&!/(?:^|\/)(?:@)?(?:mdb|mdbnacional|mdbbrasil|partidomdb|mdbmulher)(?:[_.-]|$)/i.test(link))links.add(link);
    }
  }
  if(links.size>10)return {...semIdentidade,motivo:"Contatos individuais do MDB ambíguos"};
  return {links:[...links],falha:false,criterio:"Contatos individuais MDB · nome, cargo e UF"};
}

// Diretório público do PDT: cada cartão tem nome-mandato, localização,
// telefone-mandato, links rotulados e seu próprio marcador lgc-clear.
export function perfilPDT(html:string,r:Referencia){
  const casa=r.casa==="Câmara"?"deputados-federais":r.casa==="Senado"?"senadores":"";
  if(!casa||r.url!=="https://pdt.org.br/index.php/o-pdt/quem-e-quem/"+casa+"/")return semIdentidade;
  const estado=estadosMDB[r.uf??""],nome=palavras(r.nome);
  if(!estado||!nome.includes(" "))return semIdentidade;
  const principal=html.match(/<main\b[^>]*>([\s\S]*?)<\/main\s*>/i)?.[1]??"";
  const artigo=principal.match(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/i)?.[1]??"";
  const texto=(s:string)=>palavras(s.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," "));
  const titulos=[...artigo.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi)];
  if(titulos.length!==1||texto(titulos[0][1])!==(casa==="senadores"?"SENADORES":"DEPUTADOS FEDERAIS"))return semIdentidade;
  const conteudo=artigo.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style|footer|nav|header|aside|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const nomes=[...conteudo.matchAll(/<div\b[^>]*\bclass\s*=\s*["']nome-mandato["'][^>]*>([\s\S]*?)<\/div\s*>/gi)].filter(m=>texto(m[1])===nome);
  if(nomes.length!==1)return semIdentidade;
  const inicio=nomes[0].index!+nomes[0][0].length;
  const restante=conteudo.slice(inicio,inicio+12000);
  const fim=restante.search(/<div\b[^>]*\bclass\s*=\s*["']lgc-clear["'][^>]*>/i);
  if(fim<0||/\bclass\s*=\s*["']nome-mandato["']/i.test(restante.slice(0,fim)))return {...semIdentidade,motivo:"Limite do cartão PDT não identificado"};
  const ficha=restante.slice(0,fim);
  const telefone=ficha.search(/<div\b[^>]*\bclass\s*=\s*["']telefone-mandato["'][^>]*>/i);
  if(telefone<0)return semIdentidade;
  const local=ficha.slice(0,telefone).replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").trim().split("/");
  if(local.length!==2||!palavras(local[0])||palavras(local[1])!==estado)return semIdentidade;
  const links=new Set<string>();
  for(const a of ficha.matchAll(/<a\s[^<>]{1,4096}>([\s\S]*?)<\/a\s*>/gi)){
    if(!/\bclass\s*=\s*["']link-info["']/.test(a[0]))continue;
    const label=texto(a[1]);
    const rede=plataformas.slice(0,5).find(p=>palavras(p)===label||(p==="X"&&label==="TWITTER"));
    const href=a[0].match(/\shref\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    const alvo=(href?.[1]??href?.[2]??"").replace(/&amp;/gi,"&");
    const link=rede?endereco(alvo,rede):null;
    if(link&&!/(?:^|\/)(?:@)?(?:pdt|pdtbrasil|pdtnacional|partidopdt|pdt12)(?:[_.-]|$)/i.test(link))links.add(link);
  }
  if(links.size>10)return {...semIdentidade,motivo:"Contatos do cartão PDT ambíguos"};
  return {links:[...links],falha:false,criterio:"Contatos individuais PDT · nome, Casa e UF"};
}

// O PSOL publica ícones de redes no bloco detalhado após nome e estado.
// Não use a aba eleitoral nem o card resumido: os contatos precisam estar
// na lista social imediatamente seguinte aos dois campos nominais.
export function perfilPSOL(html:string,r:Referencia){
  if(r.url!==psolDiretorio||r.casa!=="Câmara")return semIdentidade;
  const nome=palavras(r.nome),estado=estadosMDB[r.uf??""];
  if(!nome.includes(" ")||!estado)return semIdentidade;
  const titulo=palavras(html.match(/<title\b[^>]*>([^<]{1,160})<\/title>/i)?.[1]??"");
  if(titulo!=="PARLAMENTARES FEDERAIS PSOL 50")return semIdentidade;
  const texto=(s:string)=>palavras(s.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," "));
  const assinaturas=new Set<string>();
  for(const m of html.matchAll(/<p\b[^>]*>([\s\S]{1,240}?)<\/p\s*>\s*<\/div\s*>\s*<div\b[^>]*\bclass=["']fusion-text\b[^"']*["'][^>]*>\s*<p\b[^>]*>([\s\S]{1,180}?)<\/p\s*>\s*<\/div\s*>\s*<div\b[^>]*\bclass=["']fusion-social-links\b[^"']*["'][^>]*>/gi)){
    if(texto(m[1])!==nome||texto(m[2])!==estado)continue;
    const trecho=html.slice(m.index!+m[0].length,m.index!+m[0].length+20000);
    const lista=trecho.match(/^\s*<div\b[^>]*\bclass=["']fusion-social-networks\b[^"']*["'][^>]*>\s*<div\b[^>]*\bclass=["']fusion-social-networks-wrapper["'][^>]*>([\s\S]{1,15000}?)<\/div\s*>/i)?.[1];
    if(!lista||/<(?:div|p|h[1-6])\b/i.test(lista))continue;
    const links=new Set<string>();
    for(const a of lista.matchAll(/<a\s[^<>]{1,4096}>/gi)){
      if(!/\bclass=["'][^"']*\bfusion-social-network-icon\b/.test(a[0]))continue;
      const rotulo=a[0].match(/\saria-label=["']([^"']+)["']/i)?.[1]?.toLowerCase();
      const rede=plataformas.slice(0,5).find(p=>p.toLowerCase()===rotulo||(p==="X"&&rotulo==="twitter"));
      const href=a[0].match(/\shref\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
      const link=rede?endereco((href?.[1]??href?.[2]??"").replace(/&amp;/gi,"&"),rede):null;
      if(link&&!/(?:^|\/)(?:@)?(?:psol|psol50|psolnacional)(?:[_.-]|$)/i.test(link))links.add(link);
    }
    if(links.size>10)return {...semIdentidade,motivo:"Contatos do PSOL ambíguos"};
    assinaturas.add(JSON.stringify([...links].sort()));
  }
  if(assinaturas.size!==1)return {...semIdentidade,motivo:"Ficha social individual do PSOL ausente ou ambígua"};
  return {links:JSON.parse([...assinaturas][0]) as string[],falha:false,criterio:"Contatos individuais PSOL · nome, Casa e UF"};
}


// A liderança do PCdoB apresenta nome e UF no rótulo da ficha, seguido de
// um único grupo de ícones. Não inclua redes da liderança ou links da biografia.
export function perfilPCdoB(html:string,r:Referencia){
  if(r.url!==pcdobDiretorio||r.casa!=="Câmara"||!r.uf||!estadosMDB[r.uf])return semIdentidade;
  const titulo=palavras(html.match(/<title\b[^>]*>([^<]{1,160})<\/title>/i)?.[1]??"");
  if(titulo!=="DEPUTADOS FEDERAIS PCDOB NA CAMARA")return semIdentidade;
  const nome=palavras(r.nome);
  if(!nome.includes(" "))return semIdentidade;
  const corpo=html.replace(/<!--[\s\S]*?-->/g," ").replace(/<(header|footer|nav|aside|script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const fichas=[...corpo.matchAll(/<p\b[^>]*>\s*<strong>\s*Deputad[oa]\s+([^<]{1,150}?)\s*\(([A-Z]{2})\)\s*<\/strong>\s*<\/p>/gi)]
    .filter(m=>palavras(m[1])===nome&&m[2].toUpperCase()===r.uf);
  if(fichas.length!==1)return semIdentidade;
  const m=fichas[0],trecho=corpo.slice(m.index!+m[0].length,m.index!+m[0].length+12000);
  const grupo=trecho.match(/^\s*<div\b[^>]*\bclass=["'][^"']*\bwp-block-group\b[^"']*\bis-nowrap\b[^"']*\bis-layout-flex\b[^"']*["'][^>]*>([\s\S]{1,10000}?)<\/div\s*>/i)?.[1];
  if(!grupo||/<(?:div|p|strong|h[1-6])\b/i.test(grupo))return semIdentidade;
  const links=new Set<string>();
  for(const fig of grupo.matchAll(/<figure\b[^>]*>([\s\S]{1,4000}?)<\/figure>/gi)){
    const a=[...fig[1].matchAll(/<a\s[^<>]{1,4096}>/gi)];
    if(a.length!==1)continue;
    const href=a[0][0].match(/\shref\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    for(const rede of plataformas.slice(0,5)){
      const link=endereco((href?.[1]??href?.[2]??"").replace(/&amp;/gi,"&"),rede);
      if(link&&!/(?:^|\/)(?:@)?(?:pcdobnacamara|pcdob|pcdobnacional|liderancapcdob)(?:[_.-]|$)/i.test(link))links.add(link);
    }
  }
  if(links.size>5)return semIdentidade;
  return {links:[...links],falha:false,criterio:"Contatos individuais PCdoB · nome, Casa e UF"};
}

// O Progressistas mostra os contatos num cabeçalho de ficha modal. O campo
// Facebook pode conter um endereço sem protocolo; não deduza URLs de nomes.
export function perfilPP(html:string,r:Referencia){
  const casa=r.casa==="Câmara"?"deputado-federal":r.casa==="Senado"?"senador":"";
  if(!casa||r.url!=="https://progressistas.org.br/cargo/"+casa+"/")return semIdentidade;
  const nome=palavras(r.nome),estado=estadosMDB[r.uf??""];
  if(!nome.includes(" ")||!estado)return semIdentidade;
  const texto=(s:string)=>palavras(s.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," "));
  const titulo=palavras(html.match(/<title\b[^>]*>([^<]{1,160})<\/title>/i)?.[1]??"");
  if(titulo!==(casa==="senador"?"SENADOR ARCHIVES PARTIDO PROGRESSISTAS":"DEPUTADO FEDERAL ARCHIVES PARTIDO PROGRESSISTAS"))return semIdentidade;
  const fichas=[...html.matchAll(/<div\b[^>]*\bclass=["']wq-parlamentar_sobre-header["'][^>]*>([\s\S]{1,14000}?)<div\b[^>]*\bclass=["']wq-parlamentar_sobre-conteudo["'][^>]*>/gi)]
    .map(m=>m[1]).filter(s=>texto(s.match(/<h2\b[^>]*>([\s\S]{1,250}?)<\/h2\s*>/i)?.[1]??"")===nome);
  if(fichas.length!==1)return semIdentidade;
  const ficha=fichas[0];
  if(/\bclass=["']wq-parlamentar_sobre-header["']/i.test(ficha))return semIdentidade;
  const campo=(classe:string)=>texto([...ficha.matchAll(/<span\b[^>]*\bclass=["']([^"']+)["'][^>]*>([\s\S]{1,160}?)<\/span\s*>/gi)].find(m=>m[1]===classe)?.[2]??"");
  const cargo=campo("wq-parlamentar_cargo");
  if(campo("wq-parlamentar_estado")!==estado||(casa==="senador"?!/^SENADOR(?:A)?$/.test(cargo):!/^DEPUTAD[OA] FEDERAL$/.test(cargo)))return semIdentidade;
  const itens=[...ficha.matchAll(/<li\b[^>]*>([\s\S]{0,1500}?)<\/li\s*>/gi)].map(m=>m[1].replace(/<[^>]*>/g," ").trim());
  if(itens.filter(v=>texto(v)==="PARTIDO UF PP "+r.uf).length!==1)return semIdentidade;
  const contatos=itens.filter(v=>/^Telefone\s*:/i.test(v)&&/\bfacebook\s*:/i.test(v));
  if(contatos.length!==1)return {...semIdentidade,motivo:"Campo de redes PP não identificado"};
  const valor=contatos[0].split(/\bfacebook\s*:/i)[1]?.trim().replace(/&amp;/gi,"&")??"";
  const url=/^(?:www\.)?facebook\.com\//i.test(valor)?"https://"+valor:valor;
  const link=endereco(url,"Facebook");
  return {links:link&&!/(?:^|\/)(?:progressistas|progressistas11|partidoprogressistas|ppnacional)(?:[_.-]|$)/i.test(link)?[link]:[],falha:false,criterio:"Contatos individuais PP · nome, Casa e UF"};
}

// Dados públicos de canais. A chave é enviada somente ao endpoint oficial.
export function filtroCanal(url:string){
  const canal=endereco(url,"YouTube");
  if(!canal)return null;
  const caminho=decodeURIComponent(new URL(canal).pathname);
  const id=caminho.match(/^\/channel\/(UC[\w-]{22})$/)?.[1];
  if(id)return ["id",id];
  if(caminho.startsWith("/@"))return ["forHandle",caminho.slice(1)];
  if(caminho.startsWith("/user/"))return ["forUsername",caminho.slice(6)];
  return null;
}
type RetornoCanal={links:string[];falha:boolean;semNome?:boolean;motivo?:string;equivalentes?:string[]};
type Canal={id?:string;snippet?:{title?:string;customUrl?:string;description?:string}};
export function analisarCanal(dados:Canal,nome:string,origem:string):RetornoCanal{
  const id=dados?.id;
  const filtro=filtroCanal(origem);
  if(!filtro||!id||!/^UC[\w-]{22}$/.test(id)||(filtro[0]==="id"&&id!==filtro[1]))
    return {...semIdentidade,motivo:"Identificadores de canal incompatíveis"};
  const titulo=dados.snippet?.title;
  if(!titulo)return {...semIdentidade,motivo:"Metadados do canal ausentes"};
  if(!palavras(nome).includes(" ")||!(" "+palavras(titulo)+" ").includes(" "+palavras(nome)+" "))
    return {...semIdentidade,motivo:"Nome do canal diferente ou insuficiente"};
  const descricao=dados.snippet?.description??"";
  const links=new Set<string>();
  for(const [url] of descricao.matchAll(/https?:\/\/[^\s<>"']+/gi)){
    for(const rede of plataformas.slice(0,5)){
      if(rede==="YouTube")continue;
      const link=endereco(url.replace(/^http:/i,"https:").replace(/[),.;!]+$/,""),rede);
      if(link)links.add(link);
    }
  }
  const canonico="https://youtube.com/channel/"+id;
  const alias=dados.snippet?.customUrl;
  const handle=alias?.startsWith("@")?endereco("https://youtube.com/"+alias,"YouTube"):null;
  if(filtro[0]==="forHandle"&&handle&&handle!==origem)return {...semIdentidade,motivo:"Identificador público incompatível"};
  const outro=origem===canonico?handle:origem;
  return {links:[...links],falha:false,equivalentes:outro?[canonico,outro]:undefined,
    motivo:!descricao?"Canal identificado sem descrição pública":undefined};
}


// O HTML público do canal contém metadados JSON, sem precisar carregar
// vídeos, fazer login ou executar JavaScript. Só o objeto de identidade
// do canal é usado; os demais dados da página nunca entram nas evidências.
type MetaCanalPublico={canonico:string;alias?:string;titulo:string};
export function metadadosCanalPublico(html:string,origem:string,nome:string):MetaCanalPublico|null{
  const filtro=filtroCanal(origem);
  if(!filtro||html.length>4500000)return null;
  const marcadores=[...html.matchAll(/\bvar\s+ytInitialData\s*=\s*(?=\{)/g)];
  if(marcadores.length!==1)return null;
  const inicio=marcadores[0].index!+marcadores[0][0].length;
  let nivel=0,aspas=false,escape=false,fim=0;
  for(let i=inicio;i<html.length;i++){
    const c=html[i];
    if(aspas){if(escape)escape=false;else if(c==="\\")escape=true;else if(c==='"')aspas=false;continue;}
    if(c==='"')aspas=true;
    else if(c==="{")nivel++;
    else if(c==="}"&&--nivel===0){fim=i+1;break;}
  }
  if(!fim)return null;
  try{
    const dados=JSON.parse(html.slice(inicio,fim));
    const meta=dados?.metadata?.channelMetadataRenderer,micro=dados?.microformat?.microformatDataRenderer;
    const id=meta?.externalId;
    if(typeof id!=="string"||!/^UC[\w-]{22}$/.test(id))return null;
    const canonico="https://youtube.com/channel/"+id;
    if(endereco(meta.channelUrl,"YouTube")!==canonico||endereco(micro?.urlCanonical,"YouTube")!==canonico||
      (filtro[0]==="id"&&origem!==canonico))return null;
    if(typeof meta.title!=="string"||typeof micro?.title!=="string"||!palavras(nome).includes(" ")||
      palavras(meta.title)!==palavras(micro.title)||!(" "+palavras(meta.title)+" ").includes(" "+palavras(nome)+" "))return null;
    const normalizar=(u:unknown)=>typeof u==="string"?endereco(u.replace(/^http:/i,"https:"),"YouTube"):null;
    const alias=normalizar(meta.vanityChannelUrl);
    const proprietario=Array.isArray(meta.ownerUrls)?meta.ownerUrls.map(normalizar).filter((x:unknown)=>typeof x==="string"):[] as string[];
    const unico=[...new Set(proprietario.filter((u:string)=>u.includes("/@")))];
    const handle=alias?.includes("/@")&&unico.length===1&&unico[0]===alias?alias:undefined;
    // Exija que o endereço com @ seja o identificador publicado pelo próprio
    // canal; não converta um nome antigo ou um destino aproximado.
    if(filtro[0]!=="id"&&origem!==handle)return null;
    return {canonico,alias:handle,titulo:meta.title.trim()};
  }catch{return null;}
}

async function baixarCanalPublico(origem:string){
  if(!filtroCanal(origem))throw new Falha("Formato de canal para revisão manual");
  const caminho=new URL(origem).pathname;
  const r=await fetch("https://www.youtube.com"+caminho,{redirect:"error",cache:"no-store",credentials:"omit",
    signal:AbortSignal.timeout(8000),headers:{Accept:"text/html"}});
  if(!r.ok)throw new Falha("HTTP "+r.status+" na página pública do YouTube");
  if(!/^text\/html\b/i.test(r.headers.get("content-type")??"")||!r.body)throw new Falha("Página pública do YouTube sem HTML");
  const leitor=r.body.getReader(),partes:Uint8Array[]=[];let n=0;
  for(;;){
    const {value,done}=await leitor.read();if(done)break;
    n+=value.byteLength;
    if(n>4500000){await leitor.cancel();throw new Falha("Página pública do YouTube acima de 4,5 MB");}
    partes.push(value);
  }
  return Buffer.concat(partes).toString("utf8");
}

export async function consultarCanalPublico(origem:string,nome:string,ler=baixarCanalPublico):Promise<RetornoCanal>{
  const primeira=metadadosCanalPublico(await ler(origem),origem,nome);
  if(!primeira)return {...semIdentidade,motivo:"Identidade não corroborada nos metadados públicos do YouTube"};
  if(!primeira.alias)return {links:[],falha:false,motivo:"Canal identificado; endereço alternativo não demonstrado"};
  const outro=origem===primeira.canonico?primeira.alias:primeira.canonico;
  const segunda=metadadosCanalPublico(await ler(outro),outro,nome);
  if(!segunda||segunda.canonico!==primeira.canonico||segunda.alias!==primeira.alias||palavras(segunda.titulo)!==palavras(primeira.titulo))
    return {...semIdentidade,motivo:"Os dois endereços não corroboraram o mesmo canal público"};
  return {links:[],falha:false,equivalentes:[primeira.canonico,primeira.alias],motivo:"Mesmo identificador nos metadados públicos de ambos os endereços"};
}

export async function consultarCanal(origem:string,nome:string):Promise<RetornoCanal>{
  const chave=process.env.YOUTUBE_API_KEY?.trim();
  if(!chave)return consultarCanalPublico(origem,nome);
  const filtro=filtroCanal(origem);
  if(!filtro)throw new Falha("Formato de canal para revisão manual");
  const params=new URLSearchParams({part:"snippet",fields:"items(id,snippet(title,customUrl,description))",[filtro[0]]:filtro[1]});
  const resposta=await fetch("https://www.googleapis.com/youtube/v3/channels?"+params,{
    headers:{"X-Goog-Api-Key":chave},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000)});
  if(!resposta.ok)throw new Falha("HTTP "+resposta.status+" na API do YouTube");
  const {items}=await resposta.json();
  if(!Array.isArray(items)||items.length!==1)return {...semIdentidade,motivo:"Canal sem correspondência única na API"};
  return analisarCanal(items[0],nome,origem);
}
// Descarta blocos pesados conforme chegam, inclusive quando as tags cruzam pacotes.
// O limite de tráfego é separado do limite do HTML útil mantido em memória.
export function htmlUtil(){
  let resto="",bloco="",total=0;
  const partes:string[]=[];
  function guardar(t:string){
    total+=Buffer.byteLength(t);
    if(total>1500000)throw new Falha("HTML útil acima de 1,5 MB");
    if(t)partes.push(t);
  }
  function adicionar(texto:string){
    let s=resto+texto;
    resto="";
    while(s){
      if(bloco){
        const fim=s.toLowerCase().indexOf(bloco);
        if(fim<0){resto=s.slice(-bloco.length);return;}
        s=s.slice(fim+bloco.length);
        bloco="";
        continue;
      }
      const pos=s.search(/<!--|<(?:script|style|noscript|template|svg)\b/i);
      if(pos<0){
        const ultimo=s.lastIndexOf("<");
        if(ultimo>=0&&s.length-ultimo<12){guardar(s.slice(0,ultimo));resto=s.slice(ultimo);}
        else guardar(s);
        return;
      }
      guardar(s.slice(0,pos));
      s=s.slice(pos);
      if(s.length<12){resto=s;return;}
      const tag=s.match(/^<(script|style|noscript|template|svg)\b/i)?.[1]?.toLowerCase();
      if(tag||s.startsWith("<!--")){
        bloco=tag?"</"+tag+">":"-->";
        guardar(" ");
        s=s.slice(1);
      }else{
        guardar("<");s=s.slice(1);
      }
    }
  }
  return {adicionar,finalizar:()=>{if(!bloco)guardar(resto);return partes.join("");}};
}

export function identidadeNoConteudo(html:string,r:Referencia){
  const corpo=html.replace(/<!--[\s\S]*?-->/g," ").replace(/<(aside|footer|nav|article|script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const nome=palavras(r.nome);
  const texto=(s:string)=>palavras(s.replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," "));
  const topo=" "+texto(corpo.slice(0,80000))+" ";
  const titulo=[...corpo.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  const funcao=r.casa==="Senado"?"SENADOR(?:A)?":"DEPUTAD[OA] FEDERAL";
  const uf=r.uf;
  if(!uf||!(/^[A-Z]{2}$/).test(uf)||!r.casa||!nome.includes(" "))return false;
  const nomes=[nome,...(r.civil&&palavras(r.civil).includes(" ")?[palavras(r.civil)]:[])];
  const cabecalho=titulo.length===1&&(" "+texto(titulo[0][1])+" ").includes(" "+nome+" ");
  const rotulos=[...corpo.matchAll(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi)].map(m=>m[1]);
  const meta=[...corpo.matchAll(/<meta\b[^<>]{1,4096}>/gi)].flatMap(([tag])=>{
    const atributo=(chave:string)=>tag.match(new RegExp("\\s"+chave+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i"))?.slice(1).find(v=>v!==undefined)??"";
    return atributo("property").toLowerCase()==="og:site_name"?[atributo("content")]:[];
  });
  const identidadeAlternativa=nomes.some(n=>rotulos.some(s=>texto(s)===n)&&meta.some(s=>texto(s)===n));
  // Nome, cargo e UF no mesmo cabeçalho, com indicação de mandato próprio.
  const cabecalhoMandato=rotulos.some(s=>{
    const t=" "+texto(s)+" ";
    return t.length<=240&&t.includes(" "+nome+" ")&&
      new RegExp(" "+funcao+" ").test(t)&&t.includes(" "+uf+" ")&&
      / (?:SEU MANDATO|MEU MANDATO|NOSSO MANDATO) /.test(t);
  });
  if(!cabecalho&&!identidadeAlternativa&&!cabecalhoMandato)return false;
  if(cabecalhoMandato)return true;
  const civil=r.civil&&palavras(r.civil)!==nome&&topo.includes(" "+palavras(r.civil)+" ");
  return new RegExp(" "+funcao+" ").test(topo)&&!!(civil||new RegExp(" "+funcao+" (?:[A-Z0-9]+ ){0,5}"+uf+" ").test(topo));
}
