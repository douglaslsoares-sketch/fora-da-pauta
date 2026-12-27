import {endereco,type FontePolitico} from "./fontes-politicos";

export const niveis=["Divergência","Verificação necessária","Evidência parcial","Evidência forte"] as const;
export type Fonte=Pick<FontePolitico,"id"|"url"|"estado"|"plataforma"|"classe"|"evidencia"|"preparar"|"origem_tse">&{candidatura_id:string};
export type Pessoa={id:string;nomeUrna:string;nomeCompleto:string;uf:string;cargoLabel:string};
export type Perfil={
  id:string; pessoa:Pessoa; url:string; rede:string; estado:string; classe:string;
  declarado:boolean; outros:string[]; origem:string|null; referencias:string[]; invalido:boolean;
};
export type Pagina={id:string;url:string;institucional:boolean;candidatura:string;links:string[];falha:boolean};
export type Relatorio={perfis:Perfil[];paginas:string[];consultadoEm:string;semFicha:number};

export function site(f:Fonte){
  return f.plataforma==="Página institucional"||f.plataforma==="Site oficial";
}
export function podeLer(f:Fonte){
  return site(f)&&f.estado==="confirmada"&&f.preparar&&f.classe!=="Histórico ou inativo"&&!!endereco(f.url,f.plataforma);
}

export function comparar(fontes:Fonte[],donos:Map<string,string[]>,pessoas:Map<string,Pessoa>,consultadoEm:string):Relatorio{
  const perfis:Perfil[]=[];
  const grupos=new Map<string,Fonte[]>();
  for(const f of fontes){
    if(f.estado==="arquivada")continue;
    const lista=grupos.get(f.candidatura_id)??[];
    lista.push(f);
    grupos.set(f.candidatura_id,lista);
  }
  let semFicha=0;
  const paginas:string[]=[];
  for(const [id,lista] of grupos){
    const pessoa=pessoas.get(id);
    const redes=lista.filter(f=>!site(f));
    if(!redes.length)continue;
    if(!pessoa){semFicha+=redes.length;continue;}
    const confirmadas=lista.filter(f=>f.estado==="confirmada"&&f.classe!=="Histórico ou inativo"&&endereco(f.url,f.plataforma));
    paginas.push(...confirmadas.filter(podeLer).map(f=>f.id));
    for(const f of redes){
      const invalido=!endereco(f.url,f.plataforma);
      const declarantes=invalido?[]:donos.get(f.url)??[];
      const numero=id.replace(/^0+(?=\d)/,"");
      // Só referências efetivamente registradas na revisão, em qualquer sentido.
      const referencias=invalido?[]:confirmadas.filter(g=>g.id!==f.id&&(
        endereco(g.evidencia,f.plataforma)===f.url||
        (f.estado==="confirmada"&&endereco(f.evidencia,g.plataforma)===g.url)
      )).map(g=>g.url);
      perfis.push({id:f.id,pessoa,url:f.url,rede:f.plataforma,estado:f.estado,classe:f.classe,
        declarado:declarantes.includes(numero),outros:declarantes.filter(x=>x!==numero).slice(0,5),
        origem:f.origem_tse,referencias,invalido});
    }
  }
  return {perfis,paginas,consultadoEm,semFicha};
}

export function avaliar(p:Perfil,paginas:Pagina[]){
  if(p.invalido)return {nivel:1,motivos:["Endereço sem perfil identificável. Confira a fonte original antes de cadastrar outro endereço."],provas:[]};
  const provas=paginas.filter(g=>!g.falha&&g.candidatura===p.pessoa.id&&g.links.includes(p.url));
  const motivos:string[]=[];
  if(p.outros.length)motivos.push("Endereço declarado também ou exclusivamente por outra candidatura ("+p.outros.join(", ")+").");
  if(p.declarado)motivos.push("Endereço declarado por esta candidatura ao TSE.");
  else motivos.push(p.origem?"Importado do TSE, sem correspondência na consulta atual.":"Sem correspondência nesta candidatura na consulta ao TSE.");
  if(p.classe==="Histórico ou inativo")motivos.push("Classificação histórica ou inativa.");
  const institucional=provas.some(g=>g.institucional);
  const nivel=p.outros.length?0:p.classe==="Histórico ou inativo"?1:
    p.declarado&&institucional?3:p.declarado||provas.length||p.referencias.length?2:1;
  return {nivel,motivos,provas};
}

export type LeituraFederal={
  consultadoEm:string;tipo?:"partido"|"rede";id:string;url:string;origem:string;links:string[];
  criterio?:string;falha:boolean;semNome?:boolean;motivo?:string;final?:string;saltos?:number;notaCanal?:string;
  equivalentes?:string[];
};
export const categorias=["A conferir","Pessoal","Institucional","Projeto relacionado"] as const;
export type Rotulos=Record<string,string>;
export const chaveLeitura=(r:{id:string;url:string})=>JSON.stringify([r.id,r.url]);
export const inconclusiva=(r:LeituraFederal)=>!!(r.falha||r.semNome);
export function atualizarLeituras(antes:LeituraFederal[],novas:LeituraFederal[]){
  const mapa=new Map(antes.map(r=>[chaveLeitura(r),r]));
  for(const r of novas)mapa.set(chaveLeitura(r),r);
  return [...mapa.values()];
}
export function desempenho(leituras:LeituraFederal[]){
  return [...new Set(leituras.map(r=>r.origem))].map(origem=>{
    const lista=leituras.filter(r=>r.origem===origem);
    const motivos=new Map<string,number>();
    for(const r of lista.filter(inconclusiva)){
      const m=r.motivo||"Sem diagnóstico";
      motivos.set(m,(motivos.get(m)??0)+1);
    }
    return {origem,total:lista.length,comLinks:lista.filter(r=>!inconclusiva(r)&&r.links.length).length,
      semLinks:lista.filter(r=>!inconclusiva(r)&&!r.links.length).length,indisponiveis:lista.filter(r=>r.falha).length,
      identidade:lista.filter(r=>!r.falha&&r.semNome).length,motivos:Object.fromEntries(motivos)};
  });
}

/** Equivalências técnicas já verificadas nas páginas públicas do próprio
 * YouTube. A fonte é informativa: não cria terceiro voto nem autoriza
 * importação/confirmacão, e permanece válida só enquanto as duas fontes
 * federais/TSE atuais exibirem exatamente o mesmo par, sem conflitos. */
export type EquivalenciaPublica={id:string;canonico:string;alias:string;consultadoEm:string;titulo:string};
export function preEquivalenciasValidas(
  pre:EquivalenciaPublica[],cruzamento:{id:string;resultados:Base[]}[],
  leituras:LeituraFederal[],alvos:{id:string;url:string;tipo?:string}[],
  consulta:string,protegidos:Set<string>,copias:Set<string>
):LeituraFederal[]{
  const agora=Date.parse(consulta);
  if(!Number.isFinite(agora))return [];
  const alvosPermitidos=new Set(alvos.filter(a=>a.tipo==="rede").map(chaveLeitura));
  const resultados:LeituraFederal[]=[];
  for(const r of pre){
    const idade=agora-Date.parse(r.consultadoEm);
    if(!(idade>=0&&idade<=7*86400000)||copias.has(r.id)||
      !/^https:\/\/youtube\.com\/channel\/UC[\w-]{22}$/.test(r.canonico)||
      !r.alias.startsWith("https://youtube.com/@")||endereco(r.alias,"YouTube")!==r.alias)continue;
    const chaves=[r.canonico,r.alias].map(url=>chaveLeitura({id:r.id,url}));
    if(chaves.some(k=>protegidos.has(k))||!chaves.some(k=>alvosPermitidos.has(k)))continue;
    if(leituras.some(l=>l.id===r.id&&(chaves.includes(chaveLeitura(l))||
      l.equivalentes?.some(url=>[r.canonico,r.alias].includes(url)))))continue;
    const base=cruzamento.find(c=>c.id===r.id)?.resultados.filter(b=>b.rede==="YouTube");
    if(!base||base.length!==2||base.some(b=>b.historico||b.estado==="arquivada"||b.classe==="Histórico ou inativo"||
      !b.diverge||b.causas?.length!==1||b.causas[0]!=="Endereços diferentes na mesma rede"))continue;
    const c=base.find(b=>b.url===r.canonico),a=base.find(b=>b.url===r.alias);
    if(!c||!a||!c.institucional||c.declarado||!a.declarado||a.institucional)continue;
    if(cruzamento.some(o=>o.id!==r.id&&o.resultados.some(b=>b.url===r.canonico||b.url===r.alias)))continue;
    resultados.push({id:r.id,url:r.canonico,tipo:"rede",origem:"YouTube · pré-verificação pública de ambos os endereços",
      consultadoEm:r.consultadoEm,links:[],falha:false,equivalentes:[r.canonico,r.alias],
      motivo:"Mesmo canal segundo metadados públicos; não é terceira fonte independente"});
  }
  return resultados;
}

export const graus=["Três fontes concordantes","Duas fontes concordantes","Divergência","Evidência insuficiente"] as const;
type Base={url:string;rede:Fonte["plataforma"];diverge:boolean;institucional:boolean;declarado:boolean;causas?:string[];historico?:boolean;classe?:string;estado?:string};
export function conferirGrau(p:Base,copia:boolean,leituras:LeituraFederal[],rotulos:Rotulos={},base:Base[]=[]){
  const validas=leituras.filter(r=>!inconclusiva(r));
  const pares=validas.flatMap(r=>r.equivalentes?.length===2?[r.equivalentes]:[]);
  const igual=(u:string)=>u===p.url||p.rede==="YouTube"&&pares.some(par=>par.includes(u)&&par.includes(p.url)&&
    !pares.some(outro=>outro.some(x=>par.includes(x))&&outro.some(x=>!par.includes(x))));
  const rotulo=(u:string)=>rotulos[chaveLeitura({id:leituras[0]?.id??"",url:u})];
  const relacionadas=(u:string)=>["Projeto relacionado","Institucional"].includes(rotulo(u));
  const contas=[...new Set(validas.filter(r=>r.tipo!=="rede").flatMap(r=>r.links.filter(u=>endereco(u,p.rede)&&!relacionadas(u))))];
  const outras=contas.filter(u=>!igual(u));
  const ambigua=outras.length>0&&contas.length>1&&outras.some(u=>rotulo(u)!=="Pessoal");
  const conflito=outras.length>0&&!ambigua;
  const equivalentes=base.filter(b=>b.rede===p.rede&&igual(b.url));
  const unificado=equivalentes.length>1&&base.filter(b=>b.rede===p.rede&&(b.declarado||b.institucional)).every(b=>igual(b.url))&&
    equivalentes.every(b=>!b.historico&&b.estado!=="arquivada"&&b.classe!=="Histórico ou inativo"&&!relacionadas(b.url)&&
      (!b.diverge||!!b.causas?.length&&b.causas.every(c=>c==="Endereços diferentes na mesma rede")));
  const declarado=p.declarado||unificado&&equivalentes.some(b=>b.declarado);
  const institucional=p.institucional||unificado&&equivalentes.some(b=>b.institucional);
  const n=Number(declarado)+Number(institucional&&!copia)+Number(!ambigua&&contas.some(igual));
  const revisar=ambigua||relacionadas(p.url);
  const grau=(p.diverge&&!unificado)||conflito?graus[2]:revisar?graus[3]:n===3?graus[0]:n===2?graus[1]:graus[3];
  return {grau,conflito,contas,revisar,unificado};
}

// Repetição iniciada pelo editor. Falhas permanentes e identidades duvidosas ficam fora.
export function temporaria(r:LeituraFederal){
  return r.falha&&/^(HTTP (408|425|429|500|502|503|504)\b|Tempo de leitura excedido|Falha de conexão|Falha de DNS \((EAI_AGAIN|ESERVFAIL)\))/.test(r.motivo??"");
}


/** Importa apenas classificações editoriais de links efetivamente lidos nesta consulta.
 * Não confirma vínculos, não altera o banco e preserva decisões já tomadas nesta sessão.
 */
export function prepararImportacaoRotulos(documento:unknown,leituras:LeituraFederal[],atuais:Rotulos){
  const obj=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
  if(!obj(documento)||!Array.isArray(documento.evidencias))throw new Error("JSON de evidências inválido: falta a lista evidencias.");
  const elegiveis=new Set(leituras.filter(r=>r.tipo!=="rede"&&!inconclusiva(r)).flatMap(r=>r.links.map(url=>chaveLeitura({id:r.id,url}))));
  const encontrados=new Map<string,Set<string>>();
  let ignorados=0;
  for(const e of documento.evidencias){
    if(!obj(e)||typeof e.id!=="string"||!Array.isArray(e.tipos))continue;
    for(const t of e.tipos){
      if(!obj(t)||typeof t.url!=="string"||typeof t.tipo!=="string"||!categorias.some(c=>c!=="A conferir"&&c===t.tipo))continue;
      const chave=chaveLeitura({id:e.id,url:t.url});
      if(!elegiveis.has(chave)){ignorados++;continue;}
      const tipos=encontrados.get(chave)??new Set<string>();
      tipos.add(t.tipo);encontrados.set(chave,tipos);
    }
  }
  const rotulos:Rotulos={};let conflitos=0,preservados=0;
  for(const [chave,tipos] of encontrados){
    if(tipos.size!==1){conflitos++;continue;}
    if(Object.prototype.hasOwnProperty.call(atuais,chave)){preservados++;continue;}
    rotulos[chave]=[...tipos][0];
  }
  return {rotulos,ignorados,conflitos,preservados};
}

/** Reaproveita apenas pré-leituras documentais recentes de alvos ainda autorizados
 * nesta consulta. Qualquer leitura ao vivo do mesmo alvo, inclusive uma falha,
 * substitui a anterior. Não inserir estas leituras na prova de grau ou no lote
 * de confirmação: são insumos para sugestão provisória de tipo. */
export function preLeiturasValidas(pre:LeituraFederal[],atuais:LeituraFederal[],alvos:{id:string;url:string;tipo?:string}[],consulta:string){
  const agora=Date.parse(consulta);
  if(!Number.isFinite(agora))return [];
  const permitidos=new Set(alvos.filter(a=>a.tipo==="partido").map(chaveLeitura));
  const lidos=new Set(atuais.map(chaveLeitura));
  return pre.filter(r=>{
    const tempo=agora-Date.parse(r.consultadoEm);
    const chave=chaveLeitura(r);
    return r.tipo==="partido"&&!inconclusiva(r)&&tempo>=0&&tempo<=7*86400000&&permitidos.has(chave)&&!lidos.has(chave);
  });
}

/** Sugestão de tipo individual pelo diretório nominal do MDB, PDT, PSOL, PP ou PCdoB, TSE e fonte federal.
 * Nunca grava vínculos. Protege inclusive os endereços editoriais A conferir. */
type CandidatoDocumental={id:string;resultados:(Base&{historico?:boolean;classe?:string;estado?:string})[]};
export function sugestoesDocumentais(cruzamento:CandidatoDocumental[],leituras:LeituraFederal[],protegidos:Set<string>,copias:Set<string>){
  const rotulos:Rotulos={},fontes:Record<string,string[]>={};
  const validas=leituras.filter(r=>r.tipo!=="rede"&&!inconclusiva(r));
  const donos=new Map<string,Set<string>>();
  for(const c of cruzamento)for(const p of c.resultados){
    const ids=donos.get(p.url)??new Set<string>();ids.add(c.id);donos.set(p.url,ids);
  }
  for(const r of validas)for(const url of r.links){
    const ids=donos.get(url)??new Set<string>();ids.add(r.id);donos.set(url,ids);
  }
  for(const c of cruzamento){
    if(copias.has(c.id))continue;
    const leiturasPessoa=validas.filter(r=>r.id===c.id);
    for(const p of c.resultados){
      const chave=chaveLeitura({id:c.id,url:p.url});
      if(protegidos.has(chave)||p.diverge||p.historico||p.estado==="arquivada"||(p.classe&&p.classe!=="Não definida")||
        !p.declarado||!p.institucional||donos.get(p.url)?.size!==1)continue;
      if(c.resultados.some(q=>q.rede===p.rede&&q.url!==p.url)||
        leiturasPessoa.some(r=>r.links.some(url=>url!==p.url&&endereco(url,p.rede))))continue;
      const diretorios=leiturasPessoa.filter(r=>r.tipo==="partido"&&r.links.includes(p.url)&&(
        r.criterio==="Contatos individuais MDB · nome, cargo e UF"&&/^https:\/\/(?:www\.)?mdb\.org\.br\/parlamentares\/[a-z0-9-]+\/$/.test(r.url)||
        r.criterio==="Contatos individuais PDT · nome, Casa e UF"&&/^https:\/\/pdt\.org\.br\/index\.php\/o-pdt\/quem-e-quem\/(?:deputados-federais|senadores)\/$/.test(r.url)||
        r.criterio==="Contatos individuais PSOL · nome, Casa e UF"&&r.url==="https://psol50.org.br/parlamentares/"||
        r.criterio==="Contatos individuais PCdoB · nome, Casa e UF"&&r.url==="https://pcdobnacamara.org.br/deputados-federais/"||
        r.criterio==="Contatos individuais PP · nome, Casa e UF"&&/^https:\/\/progressistas\.org\.br\/cargo\/(?:deputado-federal|senador)\/$/.test(r.url)));
      if(!diretorios.length)continue;
      rotulos[chave]="Pessoal";
      fontes[chave]=[...new Set(diretorios.map(r=>r.url))];
    }
  }
  return {rotulos,fontes};
}
