// Consulta de repasses municipais agregados; cada valor em centavos.
export type GrupoFNS=[number,number,number,number,number];
export type PeriodoFNS={bruto:number;liquido:number;linhas:number;grupos:GrupoFNS[]};
export type MunicipioFNS={ibge:string;nome:string;periodos:Record<string,PeriodoFNS>};
export type PacoteFNS={schema:number;uf:string;municipios:MunicipioFNS[]};
export type FonteFNS={url:string;urlFinal:string;sha256:string;bytes:number;lastModified:string|null;ate:string;ultimaLiberacao:string;linhasArquivo:number;linhasMunicipais:number;municipios:number;bruto:number;liquido:number;exclusoes:Record<string,number>};
export type ManifestoFNS={schema:number;coletadoEm:string;fonteIBGE:{url:string;sha256:string};fontes:Record<string,FonteFNS>;blocos:string[];grupos:string[];arquivos:Record<string,{sha256:string;bytes:number;municipios:number}>;escopo:string};
const isObj=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const int=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v);
const natural=(v:unknown):v is number=>int(v)&&v>=0;
export function validarPacoteFNS(d:unknown,uf:string,m:ManifestoFNS):PacoteFNS {
  const meta=m.arquivos[uf];
  if(!meta||!isObj(d)||d.schema!==1||d.uf!==uf||!Array.isArray(d.municipios)||d.municipios.length!==meta.municipios)throw Error("Pacote incompatível");
  const ids=new Set<string>();
  for(const c of d.municipios){
    if(!isObj(c)||typeof c.ibge!=="string"||!/^\d{7}$/.test(c.ibge)||ids.has(c.ibge)||typeof c.nome!=="string"||!c.nome||!isObj(c.periodos)||!Object.keys(c.periodos).length)throw Error("Município inválido");
    ids.add(c.ibge);
    for(const [year,p] of Object.entries(c.periodos)){
      if(!m.fontes[year]||!isObj(p)||!int(p.bruto)||!int(p.liquido)||!natural(p.linhas)||p.linhas<1||!Array.isArray(p.grupos)||!p.grupos.length)throw Error("Período inválido");
      const seen=new Set<string>();let bruto=0,liquido=0,linhas=0;
      for(const g of p.grupos){
        if(!Array.isArray(g)||g.length!==5||!natural(g[0])||g[0]>=m.blocos.length||!natural(g[1])||g[1]>=m.grupos.length||!int(g[2])||!int(g[3])||!natural(g[4])||g[4]<1)throw Error("Grupo inválido");
        const key=g[0]+":"+g[1];if(seen.has(key))throw Error("Grupo repetido");seen.add(key);
        bruto+=g[2];liquido+=g[3];linhas+=g[4];
      }
      if(bruto!==p.bruto||liquido!==p.liquido||linhas!==p.linhas)throw Error("Totais divergentes");
    }
  }
  return d as unknown as PacoteFNS;
}
export const normalizarFNS=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function buscarMunicipiosFNS(cidades:MunicipioFNS[],busca:string){
  const q=normalizarFNS(busca);return cidades.filter(c=>normalizarFNS(c.nome).includes(q)||c.ibge.includes(q));
}
