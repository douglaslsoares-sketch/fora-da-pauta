import { readFileSync } from "node:fs";
import { join } from "node:path";
import resumo from "@/data/eleicoes/gerado/resumo-emendas-territorio.json";

export type MunicipioTerritorio = { ibge:string; nome:string; uf:string };
export type IndiceTerritorio = { municipios:MunicipioTerritorio[]; ufsIndisponiveis:string[] };

export function montarIndiceTerritorio(root=process.cwd()):IndiceTerritorio {
  const municipios:MunicipioTerritorio[]=[];
  const ufsIndisponiveis:string[]=[];
  const ids=new Set<string>();
  for(const estado of resumo.estados){
    try{
      const dados=JSON.parse(readFileSync(join(root,"public","dados","politicos","emendas-territorio",estado.uf+".json"),"utf8"));
      if(dados.uf!==estado.uf||dados.fonteCGU!==resumo.fonteCGU.sha256||!Array.isArray(dados.municipios)||dados.municipios.length!==estado.municipios)throw Error("Versão ou cobertura divergente.");
      const locais=new Set<string>();
      const lista:MunicipioTerritorio[]=dados.municipios.map((c:unknown)=>{
        if(!Array.isArray(c)||typeof c[0]!=="string"||!/^\d{7}$/.test(c[0])||typeof c[1]!=="string"||!c[1].trim()||ids.has(c[0])||locais.has(c[0]))throw Error("Município inválido ou duplicado.");
        locais.add(c[0]);
        return {ibge:c[0],nome:c[1],uf:estado.uf};
      });
      for(const m of lista){ids.add(m.ibge);municipios.push(m);}
    }catch{ufsIndisponiveis.push(estado.uf);}
  }
  return {municipios:municipios.sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR")||a.uf.localeCompare(b.uf)),ufsIndisponiveis};
}
