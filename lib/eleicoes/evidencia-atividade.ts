import { FONTES_ESTADUAIS, urlArtigoEstadual } from "./fontes-estaduais";
import { decodificarHtmlEstadual, diagnosticoListaEstadual } from "./coleta-estadual";
import { FONTES_ARTIGOS, FONTE_ACERVO_PARANA, urlPublicacaoDaFonte } from "./rss-piloto";
import { urlReferenciaWebParaPublicacao } from "./referencia-web";

export type AtividadeDetectada = {
  atividade:string;
  evidencia:string;
  sugestao:string|null;
  contexto?:string;
  indireta?:boolean;
};

export type ResultadoAnalise = {
  atividades?:AtividadeDetectada[];
  estado: "possivel-atividade" | "somente-mencao" | "texto-indisponivel";
  atividade: string | null;
  evidencia: string | null;
  sugestao?: string | null;
  diagnostico?: string;
};

const semTexto: ResultadoAnalise = {estado:"texto-indisponivel",atividade:null,evidencia:null};
function normalizar(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/\s+/g," ").trim();
}
function escapar(s: string) { return s.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&"); }
function nomesParaBusca(nomes: readonly string[]) {
  return [...new Set(nomes.map(normalizar).filter(n=>n.split(" ").length>=2 && n.length>=5))].sort((a,b)=>b.length-a.length);
}
function limitarTrecho(s: string, max=25) {
  const texto=s.replace(/\u0000/g,"").trim().replace(/\s+/g," ");
  if(texto.length<=260&&texto.split(" ").length<=max)return texto;
  const partes=texto.split(" ").slice(0,max);
  while(partes.length&&(partes.join(" ").length>254||/^(?:em|do|da|de|dos|das|no|na|para|por|com|e|a|o|ao|à|que|r\$)$/i.test(partes[partes.length-1])))partes.pop();
  return partes.join(" ").replace(/[,;:]+$/,"")+" […]";
}
function trechoDoNome(frase: string, nomes: string[], max=25) {
  // Usa os termos originais (inclusive acentos), preservando o conteúdo atribuído à fonte.
  const palavras=frase.trim().split(/\s+/);
  const normalizadas=palavras.map(x=>normalizar(x).replace(/[^\p{L}\p{N}]/gu,""));
  for(const nome of nomes) {
    const n=nome.split(" ");
    const i=normalizadas.findIndex((_,j)=>n.every((v,k)=>v===normalizadas[j+k]));
    if(i>=0) {
      const inicio=Math.max(0,i-3);
      return (inicio?"[…] ":"")+limitarTrecho(palavras.slice(inicio).join(" "),max);
    }
  }
  return limitarTrecho(frase,max);
}

// Regras de atribuição explícita: indicam possíveis atividades, não fatos
// confirmados. Não inferem voto, culpa, intenção ou qualidade moral.
const regras = [
  {verbos:"e autor(?:a)? (?:da lei|do projeto|da proposta|da emenda)",categoria:"Possível autoria legislativa"},
  {verbos:"entrou com (?:uma )?representacao|protocolou (?:uma )?representacao|apresentou (?:uma )?representacao",categoria:"Possível representação a órgão de controle"},
  {verbos:"fiscalizou|vistoriou|inspecionou|solicitou fiscalizacao",categoria:"Possível ação de fiscalização"},
  {verbos:"(?:tambem )?anunciou",categoria:"Possível anúncio público"},
  {verbos:"propos (?:tambem )?(?:a |o |uma |um )?(?:ampliacao|criacao|implantacao|projeto|alteracao|revogacao)",categoria:"Possível proposta"},
  {verbos:"viabilizou (?:um |o )?investimento de",categoria:"Possível viabilização de investimento"},
  {verbos:"entregou (?:um |uma |o |a )?(?:trator|ambulancia|veiculo|equipamento)",categoria:"Possível entrega de equipamento"},
  {verbos:"sancionou (?:a |uma )?lei",categoria:"Possível sanção de lei"},
  {verbos:"participou|compareceu|esteve|visitou",categoria:"Possível participação em atividade pública"},
  {verbos:"prestou homenagens?|homenageou",categoria:"Possível homenagem pública"},
  {verbos:"(?:apresentou|protocolou|assinou|encaminhou) (?:um |uma |o |a )?(?:projeto|proposta|emenda|requerimento)",categoria:"Possível iniciativa pública"},
  {verbos:"votou (?:a favor|contra)|se absteve (?:na votacao|de votar)",categoria:"Possível posicionamento em votação"},
  {verbos:"pediu|solicitou|requereu|reivindicou|cobrou",categoria:"Possível pedido ou solicitação pública"},
  {verbos:"defendeu|criticou|apoiou|contestou|rejeitou|propos|se manifestou",categoria:"Possível manifestação de posição pública"},
  {verbos:"declarou|afirmou|disse|anunciou|explicou|informou|relatou|argumentou|destacou|ressaltou|negou|respondeu|acrescentou",categoria:"Possível declaração pública"},
  {verbos:"se reuniu|reuniu-se|recebeu (?:representantes|uma delegacao|autoridades)",categoria:"Possível reunião ou encontro público"},
  {verbos:"organizou|promoveu|liderou|coordenou",categoria:"Possível organização de atividade pública"},
];
// Títulos, funções e filiação podem intercalar o nome e o verbo. Só aceitamos
// complementos delimitados por vírgula de funções conhecidas e adjuntos iniciais
// restritos; nunca procuramos um verbo solto nas proximidades do nome.
function sujeitoExplicito(alternativa:string) {
  const cargo="(?:deputad[oa](?: federal| estadual)?|senador(?:a)?|ministr[oa]|prefeit[oa]|governador(?:a)?|vereador(?:a)?|ex-deputad[oa]|ex-ministr[oa]|ex-presidente|ex-vereador(?:a)?|presidente(?: da republica,)?|candidat[oa]|advogad[oa]|ativista)";
  const funcao="(?:relator(?:a)?|autor(?:a)?|presidente|vice-presidente|lider|coordenador(?:a)?|porta-voz)";
  // Contextos editoriais antes do sujeito: votação, datas, espaços de fala,
  // eventos e encontros. Não aceitamos prefixos livres como "segundo X".
  const evento="(?:votacao|sessao(?: plenaria)?|audiencia(?: publica)?|reuniao|debate|evento|cerimonia|entrevista|coletiva(?: de imprensa)?|discussao|visita|manifestacao|ato(?: publico)?|campanha|congresso|encontro|assembleia|seminario|pronunciamento|discurso)";
  const situacao="(?:(?:na|no|em|durante(?: a| o| uma| um)?|ao longo d[ao]) "+evento+"(?: (?:d[ao] (?:projeto|proposta|materia|texto|comissao)|public[ao]|oficial))?)";
  const lugar="(?:na camara(?: dos deputados)?|no senado(?: federal)?|no congresso(?: nacional)?|no plenario|na tribuna|em nota|na ocasiao|naquele dia|naquela noite)";
  const data="(?:(?:nesta|nessa|na ultima|neste|nesse|no ultimo) (?:segunda-feira|terca-feira|quarta-feira|quinta-feira|sexta-feira|sabado|domingo|semana|mes|ano)(?: \\(\\d{1,2}\\))?|em \\d{4}|no dia \\d{1,2}(?: de [a-z]+)?(?: de \\d{4})?)";
  const contexto="(?:(?:durante a legislatura|"+situacao+"|"+lugar+"|"+data+"),\\s*){0,2}";
  const aposto="(?:(?:a|o) "+funcao+"(?: (?:d[aoe]s?|n[ao]s?|pel[ao]s?|em|para) [^,;.!?\"“”«»]{1,105})?,\\s*)?";
  const identificacao="(?:(?:a |o )?"+cargo+" )?";
  const partido="(?:\\s*\\((?:[a-z][a-z0-9]{1,14}|sem partido)(?:\\s*[-/]\\s*[a-z]{2})?\\))?";
  return "^"+contexto+aposto+identificacao+"(?:"+alternativa+")"+partido+"(?:\\s*,\\s*|\\s+)";
}
// Sínteses conservadoras e atribuídas à fonte. Não completam frases truncadas,
// não inferem datas, mandatos, motivações ou a veracidade de declarações.
function nomeNaFrase(frase:string,nomes:string[]):string|null {
  const original=frase.trim().replace(/\s+/g," "), texto=normalizar(original);
  if(original.length!==texto.length) return null;
  const m=new RegExp("(?:^|[^\\p{L}\\p{N}])("+nomes.map(escapar).join("|")+")(?=$|[^\\p{L}\\p{N}])","u").exec(texto);
  if(!m) return null;
  const inicio=m.index+m[0].length-m[1].length;
  return original.slice(inicio,inicio+m[1].length);
}
function sugestaoIndividual(frase:string,nomes:string[],inicioSujeito:string,atividade:string):string|null {
  const original=frase.trim().replace(/\s+/g," "), texto=normalizar(original);
  // A frase precisa terminar no próprio texto. Não copiar uma citação nem
  // transformar um trecho interrompido em afirmação.
  if(original.length!==texto.length||!/\.$/.test(original)||/[“”"«»;]|\[…\]|\.\.\./.test(original)) return null;
  const prefixo=new RegExp(inicioSujeito,"u").exec(texto)?.[0];
  if(!prefixo) return null;
  const nome=nomeNaFrase(original.slice(0,prefixo.length),nomes);
  const predicado=original.slice(prefixo.length).trim();
  // Em ações concretas, preservar qualificações, beneficiário e contrapartida.
  // Se a frase exceder os limites, omitir a sugestão em vez de cortá-la.
  const concreta=/^(?:viabilizou|entregou|apresentou|protocolou|sancionou|destinou|propos|propôs|entrou com|fiscalizou|vistoriou|inspecionou|(?:também )?anunciou)\b/i.test(predicado);
  if(!nome||predicado.split(/\s+/).length>(concreta?48:18)||predicado.length>(concreta?360:180)||
     /\b(?:em|de|da|do|para|com|e|que|um|uma|ao|por|sobre|contra|na|no|a|o)\.$/.test(normalizar(predicado))||
     !/\s/.test(predicado)||
     !/^[\p{L}]/u.test(predicado)||/\b(?:supostamente|alegadamente|teria|talvez|segundo)\b/.test(normalizar(predicado))) return null;
  // Para declarações, conservar o verbo declarativo; nunca atribuir a ação
  // relatada à pessoa que apenas a comunicou.
  if(atividade==="Possível declaração pública"&&!/\b(?:declarou|afirmou|disse|anunciou|explicou|informou|relatou|argumentou|destacou|ressaltou|negou|respondeu|acrescentou)\b/.test(normalizar(predicado))) return null;
  return "Segundo a reportagem, "+nome+" "+predicado;
}
function sugestaoGrupo(frase:string,anterior:string,nomes:string[]):string|null {
  const nome=nomeNaFrase(frase,nomes);
  if(!nome||/[“”"«»]/.test(frase)||/\b(?:nao|ausente|ausencia|exceto|contra|teria)\b/.test(normalizar(frase))) return null;
  const texto=normalizar(frase);
  // Exigir nome no início de um item da enumeração, com função opcional.
  const lista=new RegExp("(?:^entre el[ae]s[,:]\\s*|,\\s*|\\be\\s+)(?:(?:a|o) )?(?:(?:deputad[oa](?: federal| estadual)?|senador(?:a)?|ministr[oa]|prefeit[oa]|governador(?:a)?|vereador(?:a)?|lider|presidente|ativista) )?(?:"+nomes.map(escapar).join("|")+")(?=\\s*\\(|\\s*[,.;]|\\s+e\\s|$)","u");
  if(!lista.test(texto)) return null;
  const alusao=/\b(?:ao|a|aos|as) (?:cacique|lider)\b/.exec(normalizar(anterior));
  return "A reportagem inclui "+nome+" entre as autoridades presentes na homenagem"+(alusao?" "+alusao[0].replace("lider","líder"):"")+".";
}
export function analisarAtividade(paragrafos: readonly string[], nomesOriginais: readonly string[], titulo=""): ResultadoAnalise {
  const nomes=nomesParaBusca(nomesOriginais);
  if(!nomes.length || !paragrafos.length) return semTexto;
  const alternativa=nomes.map(escapar).join("|");
  const mencao=new RegExp("(?:^|[^\\p{L}\\p{N}])(?:"+alternativa+")(?=$|[^\\p{L}\\p{N}])","u");
  const inicioSujeito=sujeitoExplicito(alternativa);
  const inicio=new RegExp(inicioSujeito,"u");
  const atividades:AtividadeDetectada[]=[];
  const vistas=new Set<string>();
  const diretas=new Map<string,AtividadeDetectada>();
  function registrar(item:AtividadeDetectada,frase:string){
    const chave=normalizar(frase).replace(/[.!]+$/,"");
    if(vistas.has(chave)||atividades.length>=12)return;
    vistas.add(chave);
    if(!item.indireta)diretas.set(normalizar(frase),item);
    atividades.push(item);
  }
  const atribuicoes=regras.map(regra=>({...regra,regex:new RegExp(inicioSujeito+"(?:"+regra.verbos+")(?:\\s|[.,;:]|$)","u")}));
  // O nome de urna abreviado pode ser apenas o início do nome de outra pessoa.
  // Só sinalizar se todas as ocorrências da frase forem parciais.
  const completo=normalizar(nomesOriginais[0]??"");
  const ocorrencias=new RegExp("(?<![\\p{L}\\p{N}])("+alternativa+")(?![\\p{L}\\p{N}])","gu");
  let parcial:string|null=null;
  let evidenciaMencao:string|null=null;
  for(const paragrafo of paragrafos.slice(0,150)) {
    const frases=paragrafo.slice(0,12000).split(/(?<=[.!?])\s+(?=[\p{Lu}])/u);
    for(let i=0;i<frases.length;i++) {
      const frase=frases[i], texto=normalizar(frase);
      if(!mencao.test(texto)){
        // Acréscimos da redação podem completar um nome dentro de uma fala.
        // Nunca usar essa recomposição para atribuir ação ou gerar síntese.
        const semColchetes=texto.replace(/\[([\p{L} ]{1,100})\]/gu,"$1").replace(/\s+/g," ");
        if(semColchetes!==texto&&mencao.test(semColchetes))evidenciaMencao??=trechoDoNome(frase,nomes);
        continue;
      }
      const original=frase.trim().replace(/\s+/g," ");
      if(original.length===texto.length&&[...texto.matchAll(ocorrencias)].every(m=>
        m[1]!==completo&&/^\s+(?:(?:d[aeo]s?)\s+)?\p{Lu}\p{Ll}{2,}(?!\p{L})/u.test(original.slice(m.index!+m[1].length)))){
        parcial??=trechoDoNome(frase,nomes);
        continue;
      }
      evidenciaMencao??=trechoDoNome(frase,nomes);
      // Não atribuir perguntas ou frases iniciadas dentro de uma citação.
      // Uma citação completa após o verbo pode ser o conteúdo de uma declaração.
      const anterior=frases.slice(0,i).join(" ");
      const conta=(s:string,c:string)=>s.split(c).length-1;
      if(/[?]/.test(frase)||conta(anterior,'"')%2!==0||conta(anterior,"“")>conta(anterior,"”")||conta(anterior,"«")>conta(anterior,"»")) continue;
      // A participação em lista é inferida somente quando há uma atribuição explícita
      // no período anterior e o próximo período identifica os integrantes da lista.
      if(i>0 && /^entre el[ae]s[,:]/.test(texto) &&
         /^(?:durante o dia,\s*)?autoridades (?:estiveram|compareceram) [^.!?]{1,120} para prestar homenagens?\b/.test(normalizar(frases[i-1]))) {
        registrar({atividade:"Possível participação em homenagem pública",
          evidencia:limitarTrecho(frases[i-1],14)+" […] "+trechoDoNome(frase,nomes,10),sugestao:sugestaoGrupo(frase,frases[i-1],nomes)},frase);
        continue;
      }
      const citacao=/[“”"«»]/.test(frase);
      for(const regra of atribuicoes) {
        if(citacao&&(regra.categoria!=="Possível declaração pública"||!/(?:“[^“”]+”|«[^«»]+»|"[^"]+")/.test(frase))) continue;
        if(!regra.regex.test(texto))continue;
        const item={atividade:regra.categoria,evidencia:trechoDoNome(frase,nomes),sugestao:sugestaoIndividual(frase,nomes,inicioSujeito,regra.categoria)};
        registrar(item,frase);
        break;
      }
    }
  }
  // Segunda leitura para vínculos indiretos. Não transformar uma referência
  // pronominal em síntese nem inferir autoria a partir da sanção de uma lei.
  const perfil=new RegExp("\\bmandato d[eo] (?:"+alternativa+")[.!]?$","u").test(normalizar(titulo));
  const ancora=new RegExp("\\bmandato d[oa] (?:deputad[oa](?: distrital| estadual| federal)?|senador(?:a)?|parlamentar) (?:"+alternativa+")(?=\\s*\\(|[.,]|$)","u");
  const vinculo=new RegExp("^(?:duas leis sancionadas|duas leis aprovadas) marcam a atuacao de (?:"+alternativa+")(?= nessa area\\.|\\.$)","u");
  let foco=false,proxima=false,leis=0,idade=0;
  let iniciativa:AtividadeDetectada|undefined,distancia=0;
  let aspas=false,trechoLeis="";
  for(const paragrafo of paragrafos.slice(0,150)){
    for(const bruto of paragrafo.slice(0,12000).split(/(?<=[.!?])\s+(?=[\p{Lu}])/u)){
      const frase=bruto.trim(),t=normalizar(frase);
      const citada=aspas||/[“”"«»]/.test(frase);
      for(const sinal of frase.match(/[“”"«»]/g)??[])aspas=sinal==='"'?!aspas:sinal==="“"||sinal==="«";
      const anterior:boolean=proxima;
      proxima=false;
      if(citada||/[?]/.test(frase)||/\b(?:teria|supostamente|alegadamente)\b/.test(t)){
        foco=false;leis=0;iniciativa=undefined;continue;
      }
      const direta=diretas.get(t);
      if(direta){
        iniciativa=/iniciativa|proposta|representação|investimento|entrega/.test(direta.atividade)?direta:undefined;
        distancia=0;
        proxima=!/\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+/u.test(frase.slice(inicio.exec(t)?.[0].length??0))&&!/\b(?:deputad[oa]|senador[a]?|parlamentar|governador[a]?|ministr[oa]|prefeit[oa])\b/.test(t.replace(inicio,""));
      }
      if(iniciativa&&++distancia<=5&&frase.endsWith(".")){
        const resultado=/^(?:o projeto|a proposta|a emenda|a medida|o edital|o equipamento|o investimento)\b/.test(t)&&
          /\b(?:vetad[oa]|aprovad[oa]|sancionad[oa]|arquivad[oa]|rejeitad[oa]|adquirid[oa]|sem efeito)\b/.test(t);
        const versao=/^(?:posteriormente,? )?o executivo apresentou (?:uma |outra )?versao\b/.test(t)&&!!iniciativa.contexto;
        if(resultado||versao){
          const trecho=limitarTrecho(frase);
          if(!iniciativa.contexto||versao)iniciativa.contexto=[iniciativa.contexto,trecho].filter(Boolean).join(" / ");
          if(versao)iniciativa=undefined;
        }else if(!direta&&/^(?:o projeto|a proposta|outr[ao] |um novo projeto|a emenda)\b/.test(t))iniciativa=undefined;
      }
      if(/^(?:a|o) (?:deputad[oa]|senador[a]?|parlamentar) \p{Lu}/u.test(frase)&&!direta){
        iniciativa=undefined;foco=false;
      }
      if(perfil&&ancora.test(t)){foco=true;idade=0;continue;}
      if(++idade>16||/\b(?:deputad[oa]|senador[a]?|parlamentar|distrital)\s+(?:[A-ZÀ-Ý][\p{Ll}]+\s+){1,2}[A-ZÀ-Ý]/u.test(frase))foco=false;
      if(vinculo.test(t)){trechoLeis=limitarTrecho(frase);leis=1;continue;}
      if(leis){
        const ordem=leis===1?"primeira":"segunda";
        leis=0;
        if(t.startsWith("a "+ordem+" trata da ")&&frase.endsWith(".")){
          registrar({atividade:"Possível atuação relacionada a lei sancionada",evidencia:limitarTrecho(frase),
            contexto:trechoLeis,indireta:true,sugestao:null},frase);
          if(ordem==="primeira")leis=2;
          continue;
        }
      }
      if(direta||!frase.endsWith(".")||(!foco&&!anterior)||aspas)continue;
      const indireta=(atividade:string,trecho=frase)=>registrar({atividade,evidencia:limitarTrecho(trecho),indireta:true,sugestao:null},trecho);
      if(foco&&/^entre as iniciativas de destaque do mandato\b/.test(t)){
        const lista=frase.match(/\bestão (o Programa .{2,90}?) e (as medidas .+)\.$/u);
        if(lista)for(const parte of lista.slice(1))indireta("Possível iniciativa do mandato",parte);
      }
      if(/^(?:o programa|a lei|o projeto|a proposta|a emenda)\b/.test(t)&&
         /\b(?:de autoria d[oa] (?:parlamentar|deputad[oa])|de sua autoria)\b/.test(t)&&
         !/\b(?:nao|outro|outra|segundo)\b/.test(t)&&!/\b(?:parlamentar|deputad[oa])\s+\p{Lu}/u.test(frase)){
        const anteriorPrograma=atividades.find(a=>a.indireta&&t.startsWith(normalizar(a.evidencia)+","));
        if(anteriorPrograma)anteriorPrograma.contexto=limitarTrecho(frase);
        else indireta("Possível autoria de iniciativa legislativa");
      }
      if(anterior&&/^[oa] (?:deputad[oa]|parlamentar) (?:tambem )?(?:apresentou|protocolou|fiscalizou|vistoriou|inspecionou|questionou|propos|solicitou|requereu|pediu|anunciou)\b/.test(t)){
        indireta("Possível atuação parlamentar");
      }
    }
  }
  // Não exibir cartões idênticos quando o trecho de apoio foi abreviado.
  const distintos=new Set<string>();
  for(let i=0;i<atividades.length;i++){
    const conteudo=JSON.stringify(atividades[i]);
    if(distintos.has(conteudo))atividades.splice(i--,1);
    else distintos.add(conteudo);
  }
  if(atividades.length){
    const {atividade,evidencia,sugestao}=atividades[0];
    return {estado:"possivel-atividade",atividade,evidencia,sugestao,atividades};
  }
  if(!evidenciaMencao&&parcial)return {estado:"somente-mencao",atividade:null,evidencia:parcial,
    diagnostico:"Coincidência parcial de nome. Confira a identidade antes de atribuir qualquer atividade."};
  return evidenciaMencao ? {estado:"somente-mencao",atividade:null,evidencia:evidenciaMencao} : semTexto;
}
function textoHtml(s:string) {
  return s.replace(/<[^>]*>/g," ").replace(/&([aeioucn])(acute|grave|tilde|circ|cedil|uml);/gi,(_,letra:string,acento:string)=>{
    const marcas:Record<string,string>={acute:"\u0301",grave:"\u0300",tilde:"\u0303",circ:"\u0302",cedil:"\u0327",uml:"\u0308"};
    return (letra+marcas[acento.toLowerCase()]).normalize("NFC");
  }).replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi,entidade=>{
    const mapa: Record<string,string>={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'","&nbsp;":" "};
    const e=entidade.toLowerCase();
    if(e in mapa) return mapa[e];
    const n=e.startsWith("&#x")?parseInt(e.slice(3,-1),16):Number(e.slice(2,-1));
    return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):" ";
  }).replace(/\s+/g," ").trim();
}
// A Agência Brasil usa uma DIV de conteúdo editorial, não a tag article.
// Extrair a área exata e respeitar a profundidade de DIVs (banners, fotos e
// outros componentes aninhados não determinam o fim do conteúdo).
function corpoPorAtributo(html:string,elemento:"div"|"article"|"section"|"span",atributo:"class"|"id",valor:string):string|null {
  const tags=new RegExp("<\\/?"+elemento+"\\b(?:[^>\"']|\"[^\"]*\"|'[^']*')*>","gi");
  let inicio=-1,profundidade=0,corpo:string|null=null;
  for(const m of html.matchAll(tags)) {
    const tag=m[0],fechamento=/^<\//.test(tag);
    if(inicio>=0) {
      profundidade+=fechamento?-1:1;
      if(profundidade===0) {
        if(corpo!==null) return null;
        corpo=html.slice(inicio,m.index);inicio=-1;
      }
      continue;
    }
    if(fechamento) continue;
    const mAtributo=tag.match(new RegExp("\\s"+atributo+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))","i"));
    const dados=mAtributo?.[1]??mAtributo?.[2]??mAtributo?.[3]??"";
    if(atributo==="id"?dados===valor:valor.split(" ").every(classe=>dados.split(/\s+/).includes(classe))) {
      inicio=m.index!+tag.length;profundidade=1;
    }
  }
  return inicio<0?corpo:null;
}
function corpoDivPorAtributo(html:string,atributo:"class"|"id",valor:string):string|null {
  return corpoPorAtributo(html,"div",atributo,valor);
}
function corpoDivPorClasse(html:string,classe:string):string|null {return corpoDivPorAtributo(html,"class",classe);}
// A Agência Senado delimita matérias com uma assinatura datada e um crédito
// editorial antes das recomendações. Usar ambos os marcadores, nunca a página
// inteira. Os fragmentos guardam somente posições no HTML, não dados externos.
function corpoEntreMarcadores(html:string,abertura:RegExp,fechamento:RegExp,bloqueios:RegExp):string|null {
  const fragmentos:{inicio:number;fim:number;htmlInicio:number;htmlFim:number}[]=[];
  const partes:string[]=[];
  let pos=0;
  for(const m of html.matchAll(/<(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+/g)) {
    if(m[0].startsWith("<"))continue;
    const t=textoHtml(m[0]);
    if(!t)continue;
    if(partes.length)pos++;
    fragmentos.push({inicio:pos,fim:pos+t.length,htmlInicio:m.index!,htmlFim:m.index!+m[0].length});
    partes.push(t);pos+=t.length;
  }
  const texto=partes.join(" ");
  const assinaturas=[...texto.matchAll(abertura)];
  const creditos=[...texto.matchAll(fechamento)];
  if(assinaturas.length!==1||creditos.length!==1)return null;
  const assinatura=assinaturas[0],credito=creditos[0];
  const finalAssinatura=assinatura.index!+assinatura[0].length;
  if(finalAssinatura>=credito.index!)return null;
  if(bloqueios.test(texto.slice(finalAssinatura,credito.index!)))return null;
  const inicial=fragmentos.find(f=>f.inicio<finalAssinatura&&f.fim>=finalAssinatura);
  const final=fragmentos.find(f=>f.inicio<=credito.index!&&f.fim>credito.index!);
  // Não recuperar texto se marcações distintas estiverem no mesmo fragmento.
  if(!inicial||!final||inicial.htmlFim>=final.htmlInicio)return null;
  return html.slice(inicial.htmlFim,final.htmlInicio);
}
function corpoAgenciaSenado(html:string):string|null {
  return corpoEntreMarcadores(html,/\b(?:Da Agência Senado|Da Redação)\s*\|\s*\d{1,2}\/\d{2}\/\d{4}\s*,\s*\d{1,2}\s*h\s*\d{2}\b/gi,/\bAgência Senado\s*\(\s*Reprodução autorizada mediante citação da Agência Senado\s*\)/gi,/\b(?:Veja também|Mais notícias sobre|Primeira página)\b/i);
}
// A assinatura datada e a licença editorial foram observadas em matérias
// públicas da Câmara; não pressupor classe HTML nem aceitar marcador ausente.
function corpoAgenciaCamara(html:string):string|null {
  return corpoEntreMarcadores(html,/\bDa Agência Câmara\s*[-–—]\s*\d{1,2}\/\d{2}\/\d{4}\s*[-–—]\s*\d{1,2}:\d{2}\b/gi,/\bA reprodução das notícias é autorizada desde que contenha a assinatura\s+(?:[“"']|&ldquo;)?Agência Câmara(?:[”"']|&rdquo;)?\s*\.?/gi,/\b(?:Veja também|Leia tudo sobre|Área de comentários|Comunicar erro)\b/i);
}
// Na ALBA o campo de texto também contém créditos. As matérias usam
// DIVs com SPANs internos, às vezes com linhas vazias entre os parágrafos.
function paragrafosAlba(campo:string):string[] {
  const linhas=campo.replace(/<(?:h[1-6]|button)\b[^>]*>[\s\S]*?<\/(?:h[1-6]|button)\s*>/gi," ")
    .split(/<\/?(?:div|p|br)\b[^>]*>/gi).map(textoHtml).filter(Boolean);
  const fim=linhas.findIndex(x=>/^(?:reportagem|edição|texto|fonte|assessoria)\s*:/i.test(x));
  if(fim<1)return [];
  const corpo=linhas.slice(0,fim);
  if(corpo.some(x=>/^(?:mais notícias|notícias relacionadas|veja também|leia também|últimas notícias)\b/i.test(x)))return [];
  return corpo.filter(x=>!/^fotos?\s*:/i.test(x)).slice(0,150);
}

// Delimitadores visíveis nas páginas de notícia. Exigir um único par,
// sem outras chamadas no intervalo. Nunca buscar no documento inteiro.
function trechoEstadual(html:string,uf:string) {
  const bloqueios=/\b(?:mais not[ií]cias|not[ií]cias relacionadas|veja tamb[eé]m|leia tamb[eé]m|[uú]ltimas not[ií]cias)\b/i;
  switch(uf) {
    case "BA": return corpoEntreMarcadores(html,/Editoria\s*:\s*Not[ií]cia\b/gi,/Reportagem\s*:/gi,bloqueios);
    case "DF": return corpoEntreMarcadores(html,/Publicado em \d{2}\/\d{2}\/\d{4} \d{2}h\d{2}/gi,/Mais not[ií]cias sobre/gi,bloqueios);
    case "TO": return corpoEntreMarcadores(html,/\d{2}\/\d{2}\/\d{4} \d{2}h\d{2}\s*[-–]\s*Publicado h[aá]/gi,/\bGaleria\b/gi,bloqueios);
    case "RN": return corpoEntreMarcadores(html,/\b\d{2}\/\d{2}\/\d{4}\b/g,/Acesso Rápido/gi,bloqueios);
    case "RR": return corpoEntreMarcadores(html,/Postado em \d{2}\/\d{2}\/\d{4}/gi,/\bTexto\s*:/gi,bloqueios);
    default: return null;
  }
}

export function extrairParagrafos(html:string,fonte?:string):string[] {
  // Nunca usar menus, resultados de busca, rodapés ou conteúdo fora do artigo.
  const seguro=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|nav|aside|footer|header|form|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const artigos=[...seguro.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article\s*>/gi)];
  const artigo=artigos.length===1?artigos[0][1]:null;
  // A assinatura da matéria do Senado pode estar dentro do header editorial.
  // Preservá-lo somente para procurar os dois delimitadores; remover figuras.
  const comAssinatura=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|nav|aside|footer|form|noscript|figure|figcaption)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const materiaSenado=fonte==="Agência Senado — Últimas notícias"?corpoDivPorAtributo(seguro,"id","materia"):null;
  const senado=fonte==="Agência Senado — Últimas notícias"
    ?(materiaSenado?corpoDivPorAtributo(materiaSenado,"id","textoMateria"):null)??corpoAgenciaSenado(comAssinatura):null;
  // Estrutura confirmada em uma matéria pública da Câmara: o texto está
  // dentro de article#content-noticia > section.materia__corpo (com DIV
  // intermediária). O rodapé de licença e os articles de links relacionados
  // ficam fora do corpo editorial, portanto não dependemos mais da assinatura.
  const noticiaCamara=fonte==="Agência Câmara — Últimas notícias"?corpoPorAtributo(seguro,"article","id","content-noticia"):null;
  const camara=fonte==="Agência Câmara — Últimas notícias"
    ?(noticiaCamara!==null?corpoPorAtributo(noticiaCamara,"section","class","materia__corpo"):corpoAgenciaCamara(comAssinatura)):null;
  // Na AEN não usar outros artigos nem a página inteira: somente a matéria
  // editorial identificada pelo tipo noticia e pelo campo de texto específico.
  const noticiasAen=[...seguro.matchAll(/<article\b([^>]*?)>([\s\S]*?)<\/article\s*>/gi)]
    .filter(m=>/\bnode--type-noticia\b/.test(m[1]));
  // Seletores verificados nas matérias públicas de cada portal, separados
  // de tópicos relacionados, menu, rodapé e chamadas de outras notícias.
  const uf=FONTES_ESTADUAIS.find(f=>f.nome===fonte)?.uf;
  // A AleRO publica o texto entre o compartilhamento e a assinatura,
  // inclusive em blocos sem P. Não incluir legendas, créditos ou rodapé.
  if(uf==="RO"){
    const trecho=corpoEntreMarcadores(comAssinatura,/\bCompartilhar\s*:/gi,
      /\bTexto(?:\s+e\s+Fotos?)?\s*:/gi,/mapa do site|notícias relacionadas|leia também/i);
    if(trecho!==null){
      return trecho.split(/<\/?(?:div|p|br|h[1-6])\b[^>]*>/gi).map(textoHtml)
        .filter(t=>t&&!/^(?:Fotos?|Imagem|Crédito)\s*:|\(\s*Fotos?\s*:/i.test(t)).slice(0,150);
    }
  }
  const conteudoSP=uf==="SP"?corpoDivPorAtributo(seguro,"id","conteudo"):null;
  const noticiaPR=uf==="PR"?corpoPorAtributo(seguro,"article","id","noticia-impressao"):null;
  const noticiaGO=uf==="GO"?corpoPorAtributo(seguro,"article","class","noticia"):null;
  // AL e PI usam o campo editorial do Portal Modelo (Plone).
  const conteudoPlone=uf==="AL"||uf==="PI"?corpoDivPorAtributo(seguro,"id","content-core"):null;
  if(uf==="BA"&&/\bfe-text-size-span\b/.test(comAssinatura)){
    const campo=corpoPorAtributo(comAssinatura,"span","class","fe-text-size-span");
    return campo?paragrafosAlba(campo):[];
  }
  // A mesma classe lab-single-body pode aparecer na capa e na galeria.
  const noticiaSC=uf==="SC"?(corpoDivPorClasse(seguro,"lab-single-body lab-blog-content")
    ??corpoDivPorClasse(seguro,"lab-single-body")):null;
  const corpoEstadual=(uf==="AL"||uf==="PI")&&conteudoPlone?corpoDivPorAtributo(conteudoPlone,"id","parent-fieldname-text")
    :uf==="SC"&&noticiaSC?corpoDivPorClasse(noticiaSC,"blog-content")
    :uf==="PA"?corpoDivPorAtributo(seguro,"id","htmlNoticia")
    :uf==="PB"?corpoDivPorClasse(seguro,"conteudo")
    :uf==="PR"&&noticiaPR?corpoDivPorClasse(noticiaPR,"prose")
    :uf==="GO"&&noticiaGO?corpoPorAtributo(noticiaGO,"section","class","noticia__texto")
    :uf==="SP"&&conteudoSP&&corpoDivPorClasse(conteudoSP,"data_noticia")!==null?corpoDivPorClasse(conteudoSP,"col-lg-8"):null;
  const corpo=fonte===FONTE_ACERVO_PARANA
    ?(noticiasAen.length===1?corpoDivPorClasse(noticiasAen[0][2],"field--name-field-texto"):null)
    :fonte?.startsWith("Agência Brasil —")?corpoDivPorClasse(seguro,"conteudo-noticia")??artigo
    :uf&&["AL","PI","SC","PA","PB","SP","PR","GO"].includes(uf)?corpoEstadual
    :fonte==="Agência Câmara — Últimas notícias"?camara:senado??artigo;
  const usaMarcadores=uf&&["BA","DF","TO","RN","RR"].includes(uf);
  let editorial=corpo;
  if(usaMarcadores&&uf){
    const trecho=trechoEstadual(comAssinatura,uf);
    if(trecho!==null){
      editorial=trecho.replace(/<(header|h[1-6]|button)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ")
        .replace(/<a\b[^>]*>\s*(?:Álbum de fotos|HD)\s*<\/a>/gi," ");
    }else if(!artigo||/<article\b/i.test(artigo)||/Editoria\s*:|Publicado em \d|Publicado há|Postado em|Acesso Rápido|Notícias relacionadas/i.test(textoHtml(comAssinatura)))return [];
  }
  if(!editorial) return [];
  const semFiguras=editorial.replace(/<(figure|figcaption)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  const paragrafos=[...semFiguras.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)].slice(0,150).map(m=>textoHtml(m[1])).filter(x=>x.length>0&&!/^Agência Senado\s*\(\s*Reprodução autorizada/i.test(x));
  // Ao remover links da CLDF, textoHtml introduz espaços antes da pontuação.
  // Conservá-los pode separar um programa da sua lei e ocultar enumerações.
  if(uf==="DF"){
    for(let i=0;i<paragrafos.length;i++)paragrafos[i]=paragrafos[i].replace(/ +([,.;:!?])/g,"$1");
  }
  if(usaMarcadores){
    return paragrafos.filter(x=>!/^(?:Fotos?\s*:|Agência CLDF$|Álbum de fotos$|Por Supervisão de Comunicação$)/i.test(x));
  }
  return paragrafos;
}
export function urlArtigoPermitida(url:string,fonte:string):string|null {
  const estadual=FONTES_ESTADUAIS.find(f=>f.nome===fonte);
  if(estadual)return /^https:\/\//.test(url)?urlArtigoEstadual(url,estadual):null;
  const f=FONTES_ARTIGOS.find(f=>f.nome===fonte);
  if(!f) return null;
  const segura=urlPublicacaoDaFonte(url,f.url);
  if(!segura) return null;
  const u=new URL(segura);
  // Restrição adicional: somente caminhos de matérias editoriais.
  const rotas:Record<string,RegExp>={
    "agenciabrasil.ebc.com.br": /^\/[\w-]+\/noticia\/\d{4}-\d{2}\/[\w-]+\/?$/,
    "www.camara.leg.br": /^\/noticias\/\d+[-\w]*\/?$/i,
    "www.parana.pr.gov.br": /^\/aen\/Noticia\/[\w-]+\/?$/,
    "www12.senado.leg.br": /^\/noticias\/materias\/\d{4}\/\d{2}\/\d{2}\/[\w-]+\/?$/i,
  };
  const audioSenado=u.hostname==="www12.senado.leg.br"&&/^\/noticias\/audios\/\d{4}\/(?:0[1-9]|1[0-2])\/[\w-]+\/?$/.test(u.pathname);
  if(!audioSenado&&!rotas[u.hostname]?.test(u.pathname)) return null;
  // A Agência Brasil alterou o título e o endereço desta publicação.
  // Só usar o caminho conferido no mesmo portal, sem aceitar redirecionamentos livres.
  if(u.hostname==="agenciabrasil.ebc.com.br"&&u.pathname.replace(/\/$/,"")==="/meio-ambiente/noticia/2026-12/transposicao-do-velho-chico-agiu-como-seguro-durante-seca-diz-estudo"){
    u.pathname="/meio-ambiente/noticia/2026-12/transposicao-do-velho-chico-protegeu-cidades-durante-seca-diz-estudo";
  }
  u.search="";u.hash="";
  return u.href;
}
export type LeituraArtigo={paragrafos:string[];diagnostico:string|null};
// Uma única mudança de rota no mesmo portal, sem trocar de publicação.
function destinoEditorial(origem:string,local:string|null,uf:string):string|null {
  if(!local||local.length>2000)return null;
  const base=new URL(origem);
  let alvo:URL;
  try{alvo=new URL(local,base);}catch{return null;}
  if(alvo.origin!==base.origin||alvo.protocol!=="https:"||alvo.username||alvo.password||alvo.search||alvo.hash)return null;
  if(uf==="DF"){
    const slug=base.pathname.match(/\/-\/([\w-]+)\/?$/)?.[1];
    if(slug&&alvo.pathname.replace(/\/$/,"")==="/w/"+slug)return alvo.href;
  }
  if(uf==="TO"){
    const noticia=base.pathname.match(/^\/noticia\/(\d+\/[\w-]+)\/?$/)?.[1];
    const gabinete=alvo.pathname.match(/^\/noticia\/gabinete\/[\w-]+\/(\d+\/[\w-]+)\/?$/)?.[1];
    if(noticia&&noticia===gabinete)return alvo.href;
  }
  return null;
}
export async function obterConteudoArtigo(url:string,fonte:string,fetcher:typeof fetch=fetch):Promise<LeituraArtigo> {
  const falha=(diagnostico:string):LeituraArtigo=>({paragrafos:[],diagnostico});
  const segura=urlArtigoPermitida(url,fonte);
  if(!segura) return falha(urlReferenciaWebParaPublicacao(url,fonte)?"Referência descoberta por nome: consultar diretamente o documento original.":"Endereço da matéria fora do formato cadastrado.");
  try {
    const estadual=FONTES_ESTADUAIS.find(f=>f.nome===fonte);
    const uf=estadual?.uf;
    const permiteRota=uf==="TO"||uf==="DF";
    const opcoes:RequestInit={redirect:permiteRota?"manual":"error",cache:"no-store",signal:AbortSignal.timeout(7000),headers:{Accept:"text/html"}};
    let r=await fetcher(segura,opcoes);
    if(permiteRota&&[301,302,303,307,308].includes(r.status)){
      const destino=destinoEditorial(segura,r.headers.get("location"),uf);
      await r.body?.cancel();
      if(!destino)return falha("Redirecionamento fora da rota da matéria.");
      r=await fetcher(destino,{...opcoes,redirect:"error"});
    }
    if(!r.ok) return falha("Consulta à fonte retornou HTTP "+r.status+".");
    if(!r.body||!r.headers.get("content-type")?.includes("text/html")) return falha("A fonte não retornou conteúdo HTML.");
    const reader=r.body.getReader(); const decoder=new TextDecoder();
    const partes:Uint8Array[]=[];
    let total=0,html="";
    try {
      while(true) {const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>1500000)return falha("O documento excede o limite de leitura.");if(estadual)partes.push(value);else html+=decoder.decode(value,{stream:true});}
      if(estadual){const bytes=new Uint8Array(total);let pos=0;for(const parte of partes){bytes.set(parte,pos);pos+=parte.byteLength;}
        try{html=decodificarHtmlEstadual(bytes,r.headers.get("content-type")??"",estadual.uf);}catch(e){return falha(diagnosticoListaEstadual(e)+".");}
      }else html+=decoder.decode();
    } finally {await reader.cancel().catch(()=>{});}
    if(fonte==="Agência Senado — Últimas notícias"&&new URL(segura).pathname.startsWith("/noticias/audios/")){
      // Usar apenas o resumo escrito entre a assinatura datada e o download.
      const limpo=html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|nav|aside|footer|noscript|figure|audio|form)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
      const resumo=corpoEntreMarcadores(limpo,/\b\d{2}\/\d{2}\/\d{4},\s*\d{2}h\d{2}\b/g,/Opções\s*:\s*Download/gi,/mais notícias|veja também|leia também/i);
      const texto=resumo?textoHtml(resumo):"";
      if(!texto||texto.length>5000)return falha("Resumo editorial do áudio não identificado.");
      return {paragrafos:[texto],diagnostico:null};
    }
    const paragrafos=extrairParagrafos(html,fonte);
    return {paragrafos,diagnostico:paragrafos.length?null:"A estrutura editorial da página não foi reconhecida."};
  } catch(e) {return falha(e instanceof Error&&e.name==="TimeoutError"?"Tempo máximo de consulta à fonte excedido.":"Não foi possível acessar a fonte diretamente.");}
}
// Mantém o contrato de leitura simples para os testes e consumidores anteriores.
export async function obterParagrafosArtigo(url:string,fonte:string,fetcher:typeof fetch=fetch):Promise<string[]> {
  return (await obterConteudoArtigo(url,fonte,fetcher)).paragrafos;
}



