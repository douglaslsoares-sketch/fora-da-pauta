// Valores monetários em centavos; contagem somada de AIHs processadas, não pacientes únicos.
export type TotaisSIH=[number,number,number];
export type MesSIH=[number,number,number,number];
export type PrestadorSIH={cnes:string;nome:string;variantes:number;multiplosLocais:boolean;meses:MesSIH[]};
export type MunicipioSIH={ibge:string;nome:string;prestadores:PrestadorSIH[]};
export type PacoteSIH={schema:number;uf:string;ano:number;municipios:MunicipioSIH[]};
type Fonte={url:string;urlFinal:string;sha256:string;bytes:number;lastModified:string|null};
type Meta={sha256:string;bytes:number;municipios:number;prestadores:number;totais:number[]};
export type ManifestoSIH={schema:number;ano:number;coletadoEm:string;fonte:Fonte;dicionario:Fonte;totaisFonte:number[];totaisPublicados:number[];totaisExcluidos:number[];arquivos:Record<string,Meta>;municipios:number;prestadoresLocal:number;cnesDistintos:number;cnesMultiplosLocais:number};
const obj=(d:unknown):d is Record<string,unknown>=>typeof d==="object"&&d!==null&&!Array.isArray(d);
const int=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x);
export function validarPacoteSIH(d:unknown,uf:string,m:ManifestoSIH):PacoteSIH{
 const meta=m.arquivos[uf];
 if(!meta||!obj(d)||d.schema!==m.schema||d.ano!==m.ano||d.uf!==uf||!Array.isArray(d.municipios)||d.municipios.length!==meta.municipios)throw Error("Pacote incompatível");
 const cidades=new Set<string>();let prestadores=0;const total=[0,0,0];
 for(const c of d.municipios){
  if(!obj(c)||typeof c.ibge!=="string"||!/^\d{7}$/.test(c.ibge)||cidades.has(c.ibge)||typeof c.nome!=="string"||!c.nome||!Array.isArray(c.prestadores)||!c.prestadores.length)throw Error("Município inválido");
  cidades.add(c.ibge);const ids=new Set<string>();
  for(const p of c.prestadores){
   if(!obj(p)||typeof p.cnes!=="string"||!/^\d{7}$/.test(p.cnes)||p.cnes==="0000000"||ids.has(p.cnes)||typeof p.nome!=="string"||!p.nome||!int(p.variantes)||p.variantes<0||typeof p.multiplosLocais!=="boolean"||!Array.isArray(p.meses)||!p.meses.length)throw Error("Prestador inválido");
   prestadores++;ids.add(p.cnes);const meses=new Set<number>();
   for(const row of p.meses){
    if(!Array.isArray(row)||row.length!==4||!row.every(int)||row[0]<1||row[0]>12||meses.has(row[0])||row[3]<1)throw Error("Mês inválido");
    meses.add(row[0]);for(let i=0;i<3;i++)total[i]+=row[i+1];
   }
  }
 }
 if(prestadores!==meta.prestadores||total.some((v,i)=>!int(v)||v!==meta.totais[i]))throw Error("Totais divergentes");
 return d as unknown as PacoteSIH;
}
export function somarSIH(prestadores:PrestadorSIH[],mes:number|null):TotaisSIH{
 const total:TotaisSIH=[0,0,0];
 for(const p of prestadores)for(const [m,q,v,n] of p.meses)if(mes===null||mes===m){total[0]+=q;total[1]+=v;total[2]+=n;}
 return total;
}
export const normalizarSIH=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export const nomesUF:Record<string,string>={AC:"Acre",AL:"Alagoas",AM:"Amazonas",AP:"Amapá",BA:"Bahia",CE:"Ceará",DF:"Distrito Federal",ES:"Espírito Santo",GO:"Goiás",MA:"Maranhão",MG:"Minas Gerais",MS:"Mato Grosso do Sul",MT:"Mato Grosso",PA:"Pará",PB:"Paraíba",PE:"Pernambuco",PI:"Piauí",PR:"Paraná",RJ:"Rio de Janeiro",RN:"Rio Grande do Norte",RO:"Rondônia",RR:"Roraima",RS:"Rio Grande do Sul",SC:"Santa Catarina",SE:"Sergipe",SP:"São Paulo",TO:"Tocantins"};

// Alias documentado no RAG Saúde de Londrina 2025, quadro 14, e no piloto local.
// O nome apresentado pelo SIH permanece no pacote original.
export function nomeExibicaoSIH(p:PrestadorSIH,uf:string,ibge:string){
 return uf==="PR"&&ibge==="4113700"&&p.cnes==="2580055"&&p.nome==="ISCAL"?"Santa Casa de Londrina (ISCAL)":p.nome;
}
