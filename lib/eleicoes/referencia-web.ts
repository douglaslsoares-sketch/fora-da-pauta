// Referências descobertas por nome, não um cadastro de portais.
// São apenas links para abertura pelo leitor. Nunca usar esta função para autorizar fetch no servidor.
export function urlReferenciaWeb(valor:unknown):string|null {
  if(typeof valor!=="string"||valor.length>2000)return null;
  try {
    const u=new URL(valor);
    if(u.protocol!=="https:"||u.username||u.password||u.port)return null;
    const host=u.hostname.toLowerCase();
    if(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)||
      /(?:^|\.)(?:localhost|local|internal|test|example|invalid|onion)$/.test(host))return null;
    u.hash="";
    for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||["fbclid","gclid"].includes(k.toLowerCase()))u.searchParams.delete(k);
    u.searchParams.sort();
    return u.href;
  }catch{return null;}
}
export const PREFIXO_BUSCA_WEB="Busca web · ";
export const PREFIXO_GDELT="GDELT · ";
export function identificarReferenciaWeb(url:string):string|null {
  const endereco=urlReferenciaWeb(url);
  return endereco?PREFIXO_BUSCA_WEB+new URL(endereco).hostname:null;
}
// O rótulo deve corresponder exatamente ao domínio original identificado na descoberta.
export function urlReferenciaWebParaPublicacao(url:string,fonte:string):string|null {
  const endereco=urlReferenciaWeb(url);
  return endereco&&(identificarReferenciaWeb(endereco)===fonte||PREFIXO_GDELT+new URL(endereco).hostname===fonte)?endereco:null;
}
type Objeto=Record<string,unknown>;
function obj(x:unknown):Objeto|null{return x&&typeof x==="object"&&!Array.isArray(x)?x as Objeto:null;}
function lista(x:unknown):unknown[]{return Array.isArray(x)?x:[];}
export type ReferenciaDescobertaWeb={url:string;titulo:string;fonte:string};

// Não salvar texto gerado pelo modelo, nem endereços inventados na resposta.
// Aceitar somente citações estruturadas de uma execução real da ferramenta.
export function extrairReferenciasBuscaWeb(resposta:unknown):ReferenciaDescobertaWeb[] {
  const r=obj(resposta);
  if(!r||r.status!=="completed")throw new Error("Busca não concluída");
  const output=lista(r.output).map(obj).filter((o):o is Objeto=>!!o);
  if(!output.some(o=>o.type==="web_search_call"&&o.status==="completed"&&obj(o.action)?.type==="search"))
    throw new Error("Pesquisa web não confirmada");
  const refs=new Map<string,ReferenciaDescobertaWeb>();
  for(const m of output.filter(o=>o.type==="message"&&o.role==="assistant")){
    for(const p of lista(m.content).map(obj).filter((o):o is Objeto=>!!o&&o.type==="output_text")){
      for(const a of lista(p.annotations).map(obj).filter((o):o is Objeto=>!!o&&o.type==="url_citation")){
        const url=urlReferenciaWeb(a.url), titulo=typeof a.title==="string"?[...a.title.replace(/\u0000/g,"").trim()].slice(0,400).join(""):"";
        if(!url||!titulo||refs.has(url))continue;
        if(refs.size<12)refs.set(url,{url,titulo,fonte:identificarReferenciaWeb(url)!});
      }
    }
  }
  return [...refs.values()];
}

// Rodízio estável: mais antigas primeiro. Reserva espaço a eleitos e não
// eleitos, sem privilegiar sigla partidária, estado ou ordem de aparecimento.
export type PessoaRodizio={id:string;eleita:boolean;tentadaEm:number;ordem:string;tentadaHoje:boolean};
export function selecionarRodizio(pessoas:readonly PessoaRodizio[],limite:number):string[]{
  const aptas=pessoas.filter(p=>!p.tentadaHoje).sort((a,b)=>a.tentadaEm-b.tentadaEm||a.ordem.localeCompare(b.ordem)||a.id.localeCompare(b.id));
  const total=Math.max(0,Math.min(24,Math.trunc(limite)));
  const cotaEleitos=Math.ceil(total*0.7);
  const escolhidas=[...aptas.filter(p=>p.eleita).slice(0,cotaEleitos),...aptas.filter(p=>!p.eleita).slice(0,total-cotaEleitos)];
  const ids=new Set(escolhidas.map(p=>p.id));
  for(const p of aptas){if(ids.size>=total)break;if(!ids.has(p.id))ids.add(p.id);}
  return [...ids];
}
