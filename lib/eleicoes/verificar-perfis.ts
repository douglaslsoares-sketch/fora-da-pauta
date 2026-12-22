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

export type LeituraFederal={consultadoEm:string;tipo?:"partido"|"rede";id:string;url:string;origem:string;links:string[];falha:boolean;semNome?:boolean};
export const graus=["Três fontes concordantes","Duas fontes concordantes","Divergência","Evidência insuficiente"] as const;
export function conferirGrau(p:{url:string;rede:Fonte["plataforma"];diverge:boolean;institucional:boolean;declarado:boolean},copia:boolean,leituras:LeituraFederal[]){
  // Todos os sites adicionais juntos valem no máximo um voto.
  const contas=[...new Set(leituras.filter(r=>r.tipo!=="rede"&&!r.falha&&!r.semNome).flatMap(r=>r.links.filter(u=>endereco(u,p.rede))))];
  const conflito=contas.some(u=>u!==p.url);
  const n=Number(p.declarado)+Number(p.institucional&&!copia)+Number(contas.includes(p.url));
  const grau=p.diverge||conflito?graus[2]:n===3?graus[0]:n===2?graus[1]:graus[3];
  return {grau,conflito,contas};
}
