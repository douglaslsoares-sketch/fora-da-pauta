import dados from "@/data/politicos/prestadores-saude.json";
export const etapas={
  repassado:"Repasse ao prestador informado",
  municipio:"Destinação / depósito municipal informado",
  pactuado:"Valor pactuado",
  anunciado:"Repasse anunciado"
} as const;
export type Etapa=keyof typeof etapas;
type Fonte={url:string;rotulo:string;local:string};
type Registro={cnes:string;centavos:number;componentes?:{rotulo:string;centavos:number}[];documento?:string;proposta?:string;emenda?:string;tipo?:string;indicacao?:string;deposito?:string;repasse?:string;finalidade?:string;ressalva?:string;dataAnuncio?:string};
type Grupo={id:string;titulo:string;ano:number;etapa:Etapa;descricao:string;fonte:Fonte;registros:Registro[];totalQuadroCentavos?:number};
type Base={versao:number;revisadoEm:string;municipio:{nome:string;uf:string;ibge:string};cadastroFonte:Fonte;prestadores:{cnes:string;nome:string}[];grupos:Grupo[]};
export const base=dados as Base;
export const moeda=(v:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(v/100);
export const dataBR=(iso:string)=>iso.split("-").reverse().join("/");
const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
export function buscarPrestadores(busca:string){
  const partes=normalizar(busca).split(/\s+/).filter(Boolean);
  return base.prestadores.filter(p=>partes.every(t=>normalizar(p.nome+" "+p.cnes).includes(t)));
}
export function consultarPrestadores(busca:string,cnes:string,ano:string,etapa:string){
  const ids=new Set(buscarPrestadores(busca).map(p=>p.cnes));
  return base.grupos.filter(g=>(!ano||g.ano===Number(ano))&&(!etapa||g.etapa===etapa))
    .map(g=>({...g,registros:g.registros.filter(r=>ids.has(r.cnes)&&(!cnes||r.cnes===cnes)),completo:g.registros.every(r=>ids.has(r.cnes)&&(!cnes||r.cnes===cnes))}))
    .filter(g=>g.registros.length>0).sort((a,b)=>b.ano-a.ano);
}
