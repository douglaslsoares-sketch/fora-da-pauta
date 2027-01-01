import { encontrarMunicipioPorNome, normalizarMunicipio } from "@/lib/politicos/municipio-voz";

type MunicipioConsulta = { nome:string; uf:string };
/** Interpreta consultas no catálogo conhecido, sem atribuir mandatos não verificados. */
export function interpretarConsultaRepresentantes(texto:string,pagina:number,municipios:readonly MunicipioConsulta[]): {parametros:URLSearchParams;aviso?:string}{
  const termo=normalizarMunicipio(texto);
  const parametros=new URLSearchParams({pagina:String(pagina),escopo:"acompanhamento",municipais:"1"});
  const cobertura=municipios.map(m=>`${m.nome} (${m.uf})`).join(", ");
  const semResultado=(aviso:string)=>({parametros,aviso});
  let frase=termo.replace(/^por favor /,"").replace(/ por favor$/,"");
  const inicio=/^(?:(?:eu )?(?:quero|gostaria de|preciso|posso) (?:saber|ver|conhecer|consultar|pesquisar|fiscalizar|acompanhar|seguir|cobrar)|como posso (?:conhecer|acompanhar|seguir|cobrar|fiscalizar)|quem (?:e|sao|foi|foram)|quais(?: sao)? os nomes d[oa]s|quais(?: sao)?|qual(?: e)? a (?:trajetoria|historia|atuacao) d[aoe]|qual(?: e)? o nome d[aoe]|qual e|(?:me )?(?:mostre|diga)(?: me)?|conhecer|consultar|pesquisar|acompanhar|seguir|cobrar|fiscalizar|ver|saber)\s+/;
  for(let i=0;i<3;i++)frase=frase.replace(inicio,"").replace(/^(?:o|a|os|as)\s+/,"").trim();
  const localizar=(nome:string)=>encontrarMunicipioPorNome(nome,municipios);
  function aplicarMunicipio(m:MunicipioConsulta){parametros.set("municipio",m.nome);parametros.set("uf",m.uf);}
  const direto=localizar(frase.replace(/^(?:cidade|municipio) de /,""));
  if(direto){aplicarMunicipio(direto);return {parametros};}
  let local:MunicipioConsulta|null=null;
  let nomeSemLocal=frase;
  const preposicoes=[...frase.matchAll(/\s(?:de|do|da|em|no|na)\s+/g)];
  for(const p of preposicoes){
    const sufixo=frase.slice((p.index??0)+p[0].length);
    const cidade=localizar(sufixo);
    if(cidade){local=cidade;nomeSemLocal=frase.slice(0,p.index).replace(/\s(?:da cidade|do municipio)$/,"").trim();break;}
  }
  const papeis=/\b(vice prefeit[oa]s?|vices?|prefeit[oa]s?|vereador(?:es|as?)?|representantes?(?: municipais)?|politicos(?: municipais)?)\b/g;
  const encontrados=[...nomeSemLocal.matchAll(papeis)].map(m=>m[0]);
  const cargos=new Set<string>();
  for(const papel of encontrados){
    if(papel.startsWith("vice"))cargos.add("vice-prefeito");
    else if(papel.startsWith("prefeit"))cargos.add("prefeito");
    else if(papel.startsWith("vereador"))cargos.add("vereador");
    else {cargos.add("prefeito");cargos.add("vice-prefeito");cargos.add("vereador");}
  }
  if(cargos.size){
    if(/\b(?:quem (?:foi|foram)|ex prefeito|ex vereador|ex vice prefeito|antigamente|mandato anterior)\b/.test(termo)||/\b(?:19|20)\d{2}\b/.test(termo))return semResultado("A consulta municipal não confirma mandatos de outros períodos. Pesquise pelo nome do representante.");
    let restante=nomeSemLocal.replace(papeis," ").replace(/\b(?:atual|atuais|em exercicio|meu|minha|meus|minhas|nosso|nossa|nossos|nossas)\b/g," ").trim().replace(/\s+/g," ");
    restante=restante.replace(/^(?:(?:e|o|a|os|as)\b\s*)+/,"").trim();
    if(!local){
      const localDireto=localizar(restante);
      if(localDireto){local=localDireto;restante="";}
      else if(/^(?:de|do|da|em|no|na)\b/.test(restante))return semResultado(`Município ainda não identificado na base. Cobertura municipal: ${cobertura}.`);
    }
    if(!local&&!restante)return semResultado(`Informe o município para listar os representantes. Cobertura municipal: ${cobertura}.`);
    if(local)aplicarMunicipio(local);
    parametros.set("cargos",[...cargos].join(","));
    if(restante)parametros.set("q",restante);
    const aviso=encontrados.some(p=>p==="vereadoras")?"A base ainda não separa vereadores por gênero; a lista inclui todos os representantes desse cargo.":undefined;
    return {parametros,aviso};
  }
  const cargoOutros=frase.match(/^(?:meu|minha|meus|minhas|o|a|os|as)?\s*(?:presidente|governador(?:es|as?)?|senador(?:es|as?)?|deputad[oa]s? (?:federais?|estaduais?|distritais?))\b/);
  if(cargoOutros){
    const nome=frase.slice(cargoOutros[0].length).trim();
    if(!nome||/^(?:de|do|da|em|no|na|por|atual|atuais)\b/.test(nome))return semResultado("A base de 2026 registra candidaturas. Para consultar uma pessoa, pesquise pelo nome; a lista de mandatos estaduais e federais ainda precisa ser confirmada.");
    if(local)aplicarMunicipio(local);
    parametros.set("q",nome);
    return {parametros};
  }
  if(local){aplicarMunicipio(local);if(nomeSemLocal)parametros.set("q",nomeSemLocal);return {parametros};}
  parametros.set("q",frase||texto.trim());
  return {parametros};
}
