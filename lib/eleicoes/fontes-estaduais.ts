// Cadastro das 27 UFs a partir do diretório de assembleias da Câmara.
// Portal cadastrado é diferente de fonte integrada e de cobertura efetiva.
export type Regiao = "Norte"|"Nordeste"|"Centro-Oeste"|"Sudeste"|"Sul";
export type FonteEstadual = {uf:string; nome:string; url:string; rota:RegExp; hosts?:string[]; query?:boolean; tituloRestrito?:boolean; minimo?:number};
type Unidade = {uf:string; estado:string; regiao:Regiao; portal:string; fonte?:FonteEstadual};
function unidade(uf:string,estado:string,regiao:Regiao,portal:string,url?:string,rota?:RegExp,hosts?:string[],query?:boolean,tituloRestrito?:boolean,nomeFonte?:string,minimo?:number):Unidade {
  return {uf,estado,regiao,portal,fonte:url&&rota?{uf,nome:nomeFonte??((uf==="DF"?"Câmara Legislativa":"Assembleia Legislativa")+" — "+uf),url,rota,hosts,query,tituloRestrito,minimo}:undefined};
}
// A ordem inicial distribui as consultas entre todas as regiões.
export const UNIDADES_FEDERATIVAS:Unidade[]=[
  unidade("TO","Tocantins","Norte","https://www.al.to.leg.br/","https://www.al.to.leg.br/noticia",/^\/noticia\/\d+\/[\w-]+\/?$/i,["al.to.leg.br"]),
  unidade("AL","Alagoas","Nordeste","https://www.al.al.leg.br/","https://www.al.al.leg.br/comunicacao/noticias/agregador",/^\/comunicacao\/noticias\/(?!agregador\/?$|noticias-ascom\/?$|rss\/?$)[\w-]+\/?$/i),
  unidade("GO","Goiás","Centro-Oeste","https://portal.al.go.leg.br/","https://portal.al.go.leg.br/noticias",/^\/noticias\/\d+(?:\/[\w-]+)?\/?$/i),
  unidade("MG","Minas Gerais","Sudeste","https://www.almg.gov.br/","https://www.almg.gov.br/comunicacao/noticias/",/^\/comunicacao\/noticias\/arquivos\/[\w-]+\/?$/i),
  unidade("PR","Paraná","Sul","https://www.assembleia.pr.leg.br/","https://www.assembleia.pr.leg.br/comunicacao/noticias?page=1",/^\/comunicacao\/noticias\/[\w-]+\/?$/i),
  unidade("DF","Distrito Federal","Centro-Oeste","https://www.cl.df.gov.br/","https://www.cl.df.gov.br/web/guest/lista-de-noticias",/^\/(?:pt\/|web\/guest\/|pt\/web\/guest\/)?-\/[\w-]+\/?$/i),
  unidade("PA","Pará","Norte","https://www.alepa.pa.gov.br/","https://alepa.pa.gov.br/Comunicacao/Noticias",/^\/Comunicacao\/Noticia\/\d+\/[\w-]+\/?$/i,["www.alepa.pa.gov.br"]),
  unidade("BA","Bahia","Nordeste","https://www.al.ba.gov.br/","https://www.al.ba.gov.br/midia-center/noticias",/^\/midia-center\/noticias\/\d+\/?$/i),
  unidade("SP","São Paulo","Sudeste","https://www.al.sp.gov.br/","https://www.al.sp.gov.br/",/^\/noticia\/?$/i,["al.sp.gov.br"],true),
  unidade("SC","Santa Catarina","Sul","https://www.alesc.sc.gov.br/","https://www.alesc.sc.gov.br/agencia/",/^\/agencia\/noticia\/[\w-]+\/?$/i,["alesc.sc.gov.br"]),
  unidade("RO","Rondônia","Norte","https://www.al.ro.leg.br/","https://www.al.ro.leg.br/noticias/",/^\/noticias\/[\w-]+\/?$/i),
  unidade("CE","Ceará","Nordeste","https://www.al.ce.gov.br/","https://www.al.ce.gov.br/index.php/noticias",/^\/(?:index\.php\/)?noticias\/\d+-[\w-]+\/?$/i),
  unidade("RJ","Rio de Janeiro","Sudeste","https://www.alerj.rj.gov.br/","https://www.alerj.rj.gov.br/",/^\/Visualizar\/Noticia\/\d+\/?$/i),
  unidade("RR","Roraima","Norte","https://al.rr.leg.br/","https://al.rr.leg.br/noticias/",/^\/\d{4}\/\d{2}\/\d{2}\/[\w-]+\/?$/i),
  unidade("PB","Paraíba","Nordeste","https://www.al.pb.leg.br/","https://www.al.pb.leg.br/agencia-de-noticias",/^\/\d+\/[\w-]+\.html$/i),
  unidade("PI","Piauí","Nordeste","https://www.al.pi.leg.br/","https://www.al.pi.leg.br/comunicacao/noticias",/^\/comunicacao\/noticias\/(?!noticias-ascom\/?$|agregador\/?$|rss\/?$)[\w-]+\/?$/i),
  unidade("RN","Rio Grande do Norte","Nordeste","https://www.al.rn.leg.br/","https://www.al.rn.leg.br/noticias",/^\/noticia\/\d+\/[\w-]+\/?$/i),
  unidade("AC","Acre","Norte","https://www.al.ac.leg.br/","https://agencia.ac.gov.br/ultimas-noticias/",/^\/[\w]+(?:-[\w]+){3,}\/?$/i,undefined,false,true,"Agência de Notícias do Governo do Acre"),
  unidade("AP","Amapá","Norte","https://www.al.ap.leg.br/","https://www.al.ap.leg.br/pagina.php?pg=buscar_noticia",/^\/pagina\.php$/i,["al.ap.leg.br"],true),
  unidade("AM","Amazonas","Norte","https://www.aleam.gov.br/","https://www.aleam.gov.br/noticias/",/^\/[\w]+(?:-[\w]+){3,}\/?$/i,undefined,false,true),
  unidade("ES","Espírito Santo","Sudeste","https://www.al.es.gov.br/","https://www.al.es.gov.br/",/^\/Noticia\/\d{4}\/\d{2}\/\d+\/[\w-]+\.html$/i),
  unidade("MA","Maranhão","Nordeste","https://www.al.ma.leg.br/sitealema/","https://www.al.ma.leg.br/sitealema/noticias/",/^\/sitealema\/[\w]+(?:-[\w]+){3,}\/?$/i,undefined,false,true),
  unidade("MT","Mato Grosso","Centro-Oeste","https://www.al.mt.gov.br/","https://www.secom.mt.gov.br/noticias",/^\/w\/[\p{L}\d-]+\/?$/iu,undefined,false,false,"Secom — Governo de Mato Grosso (matérias próprias)",1),
  unidade("MS","Mato Grosso do Sul","Centro-Oeste","https://www.al.ms.gov.br/","https://agenciadenoticias.ms.gov.br/noticias/",/^\/[\w]+(?:-[\w]+){3,}\/?$/i,undefined,false,true,"Agência de Notícias — Governo de Mato Grosso do Sul"),
  unidade("PE","Pernambuco","Nordeste","https://www.alepe.pe.gov.br/","https://www.alepe.pe.gov.br/",/^\/\d{4}\/\d{2}\/\d{2}\/[\w-]+\/?$/i),
  unidade("RS","Rio Grande do Sul","Sul","https://www.al.rs.gov.br/","https://www3.estado.rs.gov.br/inicial",/^\/[\w]+(?:-[\w]+){3,}\/?$/i,["www.estado.rs.gov.br","estado.rs.gov.br"],false,true,"Portal de Notícias — Governo do Rio Grande do Sul"),
  unidade("SE","Sergipe","Nordeste","https://al.se.leg.br/","https://al.se.leg.br/categoria/noticias/",/^\/[\w]+(?:-[\w]+){3,}\/?$/i,undefined,false,true),
];
export const FONTES_ESTADUAIS=UNIDADES_FEDERATIVAS.flatMap(u=>u.fonte?[u.fonte]:[]);
export const REGIOES:Regiao[]=["Norte","Nordeste","Centro-Oeste","Sudeste","Sul"];
// URL autorizada por fonte, caminho de matéria e HTTPS. Não seguir redirecionamentos.
export function urlArtigoEstadual(valor:string,fonte:FonteEstadual):string|null {
  if(valor.length>2000)return null;
  try {
    const u=new URL(valor,fonte.url),base=new URL(fonte.url);
    if(u.protocol!=="https:"||u.username||u.password||u.port||![base.hostname,...(fonte.hosts??[])].includes(u.hostname)||!fonte.rota.test(fonte.uf==="MT"?decodeURIComponent(u.pathname):u.pathname))return null;
    if(fonte.uf==="AP"){
      if(u.searchParams.size!==2||u.searchParams.get("pg")!=="exibir_noticia"||!/^\d+$/.test(u.searchParams.get("idnoticia")??""))return null;
      u.searchParams.sort();
    }else if(fonte.query){
      if(!/^\?id=\d+$/.test(u.search)&&!/^\?\d{2}\/\d{2}\/\d{4}\/[\w-]+=?$/.test(decodeURIComponent(u.search)))return null;
    }else u.search="";
    u.hash="";
    if(u.pathname===base.pathname&&u.search===base.search)return null;
    return u.href;
  }catch{return null;}
}

