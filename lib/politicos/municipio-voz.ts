/** Reconhece apenas municípios cadastrados, sem confundir homônimos ou estados. */
export const normalizarMunicipio = (s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const estados:Record<string,string> = {"AC":"Acre","AL":"Alagoas","AP":"Amapá","AM":"Amazonas","BA":"Bahia","CE":"Ceará","DF":"Distrito Federal","ES":"Espírito Santo","GO":"Goiás","MA":"Maranhão","MT":"Mato Grosso","MS":"Mato Grosso do Sul","MG":"Minas Gerais","PA":"Pará","PB":"Paraíba","PR":"Paraná","PE":"Pernambuco","PI":"Piauí","RJ":"Rio de Janeiro","RN":"Rio Grande do Norte","RS":"Rio Grande do Sul","RO":"Rondônia","RR":"Roraima","SC":"Santa Catarina","SP":"São Paulo","SE":"Sergipe","TO":"Tocantins"};
export function encontrarMunicipioFalado<T extends {nome:string;uf:string}>(texto:string,municipios:readonly T[]){
 const frase=normalizarMunicipio(texto)
  .replace(/^por favor /,"").replace(/ por favor$/,"")
  .replace(/^(?:(?:eu )?quero (?:ver|conhecer|consultar|pesquisar|saber(?: sobre)?)|(?:me )?mostre|(?:me )?diga|buscar|pesquisar|consultar|quem sao|quais sao) /,"")
  .replace(/^(?:(?:os |as |o |a )?(?:representantes|politicos|vereadores|prefeito|municipio|cidade)(?: municipais)? (?:de|do|da|em) )+/,"")
  .trim();
 return encontrarMunicipioPorNome(frase,municipios);
}

/** Correspondência estrita para que perguntas por cargo não sejam confundidas com o nome de uma cidade. */
export function encontrarMunicipioPorNome<T extends {nome:string;uf:string}>(texto:string,municipios:readonly T[]){
 const frase=normalizarMunicipio(texto);
 if(!frase)return null;
 const encontrados=municipios.filter(m=>{
  const nome=normalizarMunicipio(m.nome),uf=normalizarMunicipio(m.uf),estado=normalizarMunicipio(estados[m.uf.toUpperCase()]??"");
  return [nome,`${nome} ${uf}`,`${nome} ${uf.split("").join(" ")}`,...(estado?[`${nome} ${estado}`,`${nome} no ${estado}`,`${nome} na ${estado}`,`${nome} do ${estado}`,`${nome} da ${estado}`]:[])].includes(frase);
 });
 return encontrados.length===1?encontrados[0]:null;
}
