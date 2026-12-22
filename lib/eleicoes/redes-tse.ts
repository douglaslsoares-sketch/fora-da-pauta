import "server-only";
import {crc32,inflateRawSync} from "node:zlib";
import {endereco,plataformas,type Plataforma} from "./fontes-politicos";

const arquivo="https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/rede_social_candidato_2026.zip";
const limite=24*1024*1024;
type Indice=Map<string,Set<string>>;
type Perfil={plataforma:Plataforma;url:string};

// Lê apenas CSVs do pacote do TSE em memória. O diretório central informa
// o tamanho inclusive quando o cabeçalho local usa um descritor de dados.
function* tabelas(zip:Buffer){
  const fim=zip.lastIndexOf(Buffer.from([80,75,5,6]));
  if(fim<0||zip.length>limite||fim+22>zip.length)throw Error("ZIP inválido");
  const qtd=zip.readUInt16LE(fim+10);
  let pos=zip.readUInt32LE(fim+16),saldo=96*1024*1024;
  if(qtd>256)throw Error("Excesso de arquivos");
  for(let i=0;i<qtd;i++){
    const p=pos;
    if(zip.readUInt32LE(p)!==0x02014b50)throw Error("Diretório inválido");
    const n=zip.readUInt16LE(p+28);
    pos+=46+n+zip.readUInt16LE(p+30)+zip.readUInt16LE(p+32);
    const nome=zip.toString("latin1",p+46,p+46+n);
    if(!/\.csv$/i.test(nome)||/leia.?me|__MACOSX/i.test(nome))continue;
    const inicio=zip.readUInt32LE(p+42),metodo=zip.readUInt16LE(p+10);
    if(zip.readUInt32LE(inicio)!==0x04034b50||![0,8].includes(metodo))throw Error("Formato ZIP inválido");
    const a=inicio+30+zip.readUInt16LE(inicio+26)+zip.readUInt16LE(inicio+28);
    const b=a+zip.readUInt32LE(p+20),tamanho=zip.readUInt32LE(p+24);
    if(!tamanho)continue;
    if(b>fim||tamanho>saldo)throw Error("Tamanho inválido");
    saldo-=tamanho;
    const dados=metodo===8?inflateRawSync(zip.subarray(a,b),{maxOutputLength:tamanho}):zip.subarray(a,b);
    if(dados.length!==tamanho||crc32(dados)!==zip.readUInt32LE(p+16))throw Error("CSV corrompido");
    yield dados.toString(dados[0]===239&&dados[1]===187&&dados[2]===191?"utf8":"latin1");
  }
}

function campos(linha:string){
  let valor="",aspas=false;
  const partes:string[]=[];
  for(let i=0;i<linha.length;i++){
    const c=linha[i];
    if(c==='"'){
      if(aspas&&linha[i+1]==='"'){valor+='"';i++;}
      else aspas=!aspas;
    }else if(c===";"&&!aspas){partes.push(valor.trim());valor="";}
    else valor+=c;
  }
  return aspas?[]:[...partes,valor.trim()];
}

export function indexar(zip:Buffer):Indice{
  const mapa:Indice=new Map();
  for(const csv of tabelas(zip)){
    const linhas=csv.split(/\r?\n/);
    const cab=campos(linhas[0]).map(x=>x.toUpperCase());
    const id=cab.indexOf("SQ_CANDIDATO"),ano=cab.findIndex(x=>x==="AA_ELEICAO"||x==="ANO_ELEICAO");
    const url=cab.findIndex(x=>["DS_URL","DS_URL_REDE_SOCIAL","DS_REDE_SOCIAL"].includes(x));
    if(id<0||url<0||ano<0)continue;
    for(let i=1;i<linhas.length;i++){
      if(linhas[i].length>8192)continue;
      const linha=campos(linhas[i]);
      if(linha.length!==cab.length||linha[ano]!=="2026"||!/^\d{1,20}$/.test(linha[id]))continue;
      const chave=linha[id].replace(/^0+(?=\d)/,"");
      const lista=mapa.get(chave)??new Set<string>();
      if(linha[url]&&linha[url].length<=1800)lista.add(linha[url]);
      mapa.set(chave,lista);
    }
  }
  if(!mapa.size)throw Error("Não foi possível identificar as colunas eleitorais");
  return mapa;
}

// Nunca consultar os destinos indicados pelos candidatos.
export function perfis(mapa:Indice,id:string){
  const unicos=new Map<string,Perfil>();
  let outros=0;
  for(const valor of mapa.get(id.replace(/^0+(?=\d)/,""))??[]){
    const link="https://"+valor.replace(/^(?:https?:)?\/\//i,"");
    let encontrado=false;
    for(const plataforma of plataformas){
      if(plataforma==="Site oficial"||plataforma==="Página institucional")continue;
      const url=endereco(link,plataforma);
      if(!url)continue;
      unicos.set(url,{url,plataforma});encontrado=true;break;
    }
    if(!encontrado)outros++;
  }
  return {perfis:[...unicos.values()],outros};
}

async function baixar(){
  const resposta=await fetch(arquivo,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
  if(!resposta.ok||!resposta.body)throw Error("Falha na consulta ao TSE");
  const leitor=resposta.body.getReader(),partes:Uint8Array[]=[];
  let total=0;
  for(;;){
    const {done,value}=await leitor.read();
    if(done)break;
    total+=value.byteLength;
    if(total>limite){await leitor.cancel();throw Error("Arquivo excessivo");}
    partes.push(value);
  }
  return {mapa:indexar(Buffer.concat(partes)),consultadoEm:new Date().toISOString()};
}

let cache:ReturnType<typeof baixar>|undefined;
let validade=0;
async function baseRedes(){
  if(!cache||Date.now()>validade){
    validade=Date.now()+6*3600_000;
    cache=baixar().catch(e=>{cache=undefined;throw e;});
  }
  return cache;
}

// Inclui declarações de candidaturas não eleitas para detectar endereços compartilhados.
export async function declaracoesDe(urls:Set<string>,candidaturas:string[]=[]){
  const {mapa,consultadoEm}=await baseRedes();
  const procurados=new Set(urls);
  const declarados=new Map<string,string[]>();
  for(const id of candidaturas){
    const links=perfis(mapa,id).perfis.map(p=>p.url);
    declarados.set(id,links);
    for(const url of links)procurados.add(url);
  }
  const donos=new Map<string,string[]>();
  for(const id of mapa.keys()){
    for(const {url} of perfis(mapa,id).perfis){
      if(!procurados.has(url))continue;
      const lista=donos.get(url)??[];
      lista.push(id);
      donos.set(url,lista);
    }
  }
  return {donos,consultadoEm,declarados};
}

export async function descobrir(id:string){
  const {mapa,consultadoEm}=await baseRedes();
  return {...perfis(mapa,id),consultadoEm};
}
