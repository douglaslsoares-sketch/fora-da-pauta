import dados from "@/data/politicos/municipais-piloto.json";
export type FonteMunicipal = {titulo:string;url:string};
export type IndicadorMunicipal = {id:string;rotulo:string;quantidade:number|null;url:string|null};
export type AtividadeMunicipal = {ano:number;consultadoEm:string;fonte:string;indicadores:IndicadorMunicipal[];documentos:{rotulo:string;url:string}[]};
export type PessoaMunicipal = {id:string;nome:string;nomeEleitoral:string;nomeCompleto:string|null;cargo:string;partidoEleicao:string|null;partidoAtual:string|null;situacao:string;referenciaSituacao:string;posseInicial:string;perfilOficial:string;idCamara:number|null;fontes:string[];atividade:AtividadeMunicipal|null};
export type MunicipioPiloto = {ibge:string;nome:string;uf:string;legislatura:string;composicaoCamaraReferencia:string;consultaEm:string;fontes:Record<string,FonteMunicipal>;pessoas:PessoaMunicipal[];financeiro:{limiteVencimentosGabinete:number;maxCargosComissao:number;vigenciaInicio:string;vigenciaFim:string;fontes:string[]}};
export const municipios:MunicipioPiloto[]=dados.municipios;
export const cargos:Record<string,string>={prefeito:"Prefeito","vice-prefeito":"Vice-prefeito",vereador:"Vereador(a)"};
export const dataMunicipal=(v:string)=>v.split("-").reverse().join("/");
export const situacaoMunicipal=(p:PessoaMunicipal)=>p.situacao==="em-exercicio"?"Em exercício segundo a Câmara em "+dataMunicipal(p.referenciaSituacao)+".":"Identificado no gabinete municipal em "+dataMunicipal(p.referenciaSituacao)+".";
export const mudouLegenda=(p:PessoaMunicipal)=>!!p.partidoAtual&&!!p.partidoEleicao&&p.partidoAtual!==p.partidoEleicao;
export const buscarMunicipal=(id:string)=>{for(const municipio of municipios){const pessoa=municipio.pessoas.find(p=>p.id===id);if(pessoa)return {municipio,pessoa};}return null;};

/** Identidade municipal independente: não converter nomes em IDs do TSE nem fundir homônimos. */
export const idsMunicipais = new Set(municipios.flatMap(m=>m.pessoas.map(p=>p.id)));
export function resumoMunicipal(m:MunicipioPiloto,p:PessoaMunicipal){
  return {id:p.id,nomeUrna:p.nome,nomeCompleto:p.nomeCompleto??p.nome,nomeEleitoral:p.nomeEleitoral,
    cargo:p.cargo,cargoLabel:cargos[p.cargo],uf:m.uf,siglaPartido:p.partidoAtual??p.partidoEleicao??"",
    municipio:m.nome,numero:null,situacaoEleitoral:situacaoMunicipal(p),pessoaPoliticaId:null};
}
