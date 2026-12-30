import dados from "@/data/politicos/investigacoes-especiais.json";

export type Fonte = {id:string;orgao:string;data:string;url:string;tipo:string};
export type Evidencia = {texto:string;fontes:string[]};
export type Valor = {tipo:string;valor:number;qualificacao:string;fontes:string[]};
export type Caso = {
  slug:string;titulo:string;operacao:string;ufs:string[];localidades:string[];local:string;
  temas:string[];nivel:string;dataOperacao:string;revisao:string;estado:string;resumo:string;
  impacto:string;origem:Evidencia;valores:Valor[];fatos:Evidencia[];suspeitas:Evidencia[];
  apurar:string[];trilha:Evidencia[];fontes:Fonte[];
};
export const casos: Caso[] = dados.casos;
export const revisadoEm = dados.revisadoEm;
export const ufs = [
  ["AC","Acre"],["AL","Alagoas"],["AP","Amapá"],["AM","Amazonas"],["BA","Bahia"],["CE","Ceará"],
  ["DF","Distrito Federal"],["ES","Espírito Santo"],["GO","Goiás"],["MA","Maranhão"],
  ["MT","Mato Grosso"],["MS","Mato Grosso do Sul"],["MG","Minas Gerais"],["PA","Pará"],
  ["PB","Paraíba"],["PR","Paraná"],["PE","Pernambuco"],["PI","Piauí"],["RJ","Rio de Janeiro"],
  ["RN","Rio Grande do Norte"],["RS","Rio Grande do Sul"],["RO","Rondônia"],["RR","Roraima"],
  ["SC","Santa Catarina"],["SP","São Paulo"],["SE","Sergipe"],["TO","Tocantins"]
] as const;
export const baseInvestigacoes = "/politicos/investigacoes";
export const formatarData=(data:string)=>data.split("-").reverse().join("/");
export const formatarValor=(valor:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:Number.isInteger(valor)?0:2}).format(valor);
const normalizar=(texto:string)=>texto.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
export function filtrarCasos(uf:string,busca:string){
  const termos=normalizar(busca).split(/\s+/).filter(Boolean);
  return casos.filter(c=>{
    if(uf && !c.ufs.includes(uf))return false;
    const texto=normalizar([c.titulo,c.operacao,c.local,...c.localidades,...c.temas,...c.ufs,...ufs.filter(([sigla])=>c.ufs.includes(sigla)).map(([,nome])=>nome)].join(" "));
    return termos.every(t=>texto.includes(t));
  });
}
