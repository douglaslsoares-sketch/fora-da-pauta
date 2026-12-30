// Dados declarados, não auditoria de obra ou de pagamentos.
export type SituacaoObra="Cadastrada"|"Cancelada"|"Concluída"|"Em execução"|"Inacabada"|"Paralisada";
type Natureza="Obra"|"Projeto"|"Estudo"|"Projeto de Investimento em Infraestrutura"|"Outros";
type Medicao={id:number;percentual:number;atualizacao:string;instrumento:string|null};
type VinculoObra={convenio:string;contrato:string;licitacao:string;origem:string;municipios:string[]};
export type ProjetoObrasgov={
  cipi:string;nome:string;natureza:Natureza;situacao:SituacaoObra;
  fimPrevisto:string|null;fimEfetivo:string|null;prazoPrevistoUltrapassado:boolean;
  medicao:Medicao|null;quantidadeRegistrosExecucao:number;
  historico:{data:string;situacao:"Paralisada"|"Cancelada"}[];vinculos:VinculoObra[];
};
export type RegistroObra={projeto:ProjetoObrasgov;vinculo:VinculoObra};
export type ContextoObra={ibge:string;codigo:string;numero:string;fonteCGU:string;fonteConvenios:string;shaPacote?:string;conflito?:boolean};
export type VersaoBase={fonteCGU:string;fonteConvenios:string;arquivos:Record<string,{sha256:string}>};
export type CoberturaObras={candidatos:number;validados:number;convenios:number;municipios:number;medicaoUnicaValida:number;prazoPrevistoUltrapassado:number;situacoesObras:Record<string,number>;outrasNaturezas:Record<string,number>;resultados:Record<string,number>};
export type IndiceObras={porVinculo:Map<string,RegistroObra[]>;versao:VersaoBase;atualizacao:string;cobertura:CoberturaObras};
const situacoes:SituacaoObra[]=["Cadastrada","Cancelada","Concluída","Em execução","Inacabada","Paralisada"];
const naturezas:Natureza[]=["Obra","Projeto","Estudo","Projeto de Investimento em Infraestrutura","Outros"];
const isObj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const inteiro=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0;
const digits=(x:unknown,len?:number):x is string=>typeof x==="string"&&/^\d+$/.test(x)&&(!len||x.length===len);
const hash=(s:unknown)=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
export function dataISO(s:unknown):s is string {
  if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
  const t=Date.parse(s+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;
}
const dataOuNulo=(x:unknown)=>x===null||dataISO(x);
const key=(ibge:string,numero:string)=>ibge+":"+numero;
function projetoValido(p:unknown,referencia:string):p is ProjetoObrasgov {
  if(!isObj(p)||typeof p.cipi!=="string"||!/^\d+\.\d{2}-\d{2}$/.test(p.cipi)||
     typeof p.nome!=="string"||p.nome.length>300||!naturezas.includes(p.natureza as Natureza)||
     !situacoes.includes(p.situacao as SituacaoObra)||!dataOuNulo(p.fimPrevisto)||!dataOuNulo(p.fimEfetivo)||
     (typeof p.fimEfetivo==="string"&&p.fimEfetivo>referencia)||typeof p.prazoPrevistoUltrapassado!=="boolean"||
     !inteiro(p.quantidadeRegistrosExecucao)||!Array.isArray(p.historico)||!Array.isArray(p.vinculos)||!p.vinculos.length)return false;
  const prazo=p.natureza==="Obra"&&["Em execução","Paralisada","Inacabada"].includes(p.situacao as string)&&typeof p.fimPrevisto==="string"&&p.fimPrevisto<referencia&&p.fimEfetivo===null;
  if(p.prazoPrevistoUltrapassado!==prazo)return false;
  if(p.medicao!==null){
    const m=p.medicao;
    if(!isObj(m)||p.quantidadeRegistrosExecucao!==1||!inteiro(m.id)||typeof m.percentual!=="number"||!Number.isFinite(m.percentual)||m.percentual<0||m.percentual>100||!dataISO(m.atualizacao)||m.atualizacao>referencia||!(m.instrumento===null||typeof m.instrumento==="string"))return false;
  }
  if(!p.historico.every(h=>isObj(h)&&dataISO(h.data)&&h.data<=referencia&&(h.situacao==="Paralisada"||h.situacao==="Cancelada")))return false;
  return p.vinculos.every(v=>isObj(v)&&digits(v.convenio)&&digits(v.contrato)&&digits(v.licitacao)&&v.origem==="PMBDISCRICIONARIAS"&&Array.isArray(v.municipios)&&v.municipios.length>0&&v.municipios.every(m=>digits(m,7))&&new Set(v.municipios).size===v.municipios.length);
}
export function criarIndiceObrasgov(d:unknown,versao:VersaoBase):IndiceObras {
  if(!isObj(d)||d.schema!==1||!hash(versao.fonteCGU)||!hash(versao.fonteConvenios)||d.fonteCGU!==versao.fonteCGU||d.cadastroBase!==versao.fonteConvenios||
    !isObj(d.fonteObrasgov)||d.fonteObrasgov.api!=="https://api-publica.obrasgov.gestao.gov.br/obras"||d.fonteObrasgov.licenca!=="ODbL"||
    typeof d.fonteObrasgov.atualizacao!=="string"||!Array.isArray(d.projetos)||!isObj(d.estatisticas))throw Error("Versão de obras incompatível");
  const referencia=d.fonteObrasgov.atualizacao.slice(0,10);
  if(!dataISO(referencia))throw Error("Data de referência inválida");
  const cobertura=d.estatisticas;
  if(!inteiro(cobertura.candidatos)||!inteiro(cobertura.validados)||cobertura.validados!==d.projetos.length||cobertura.candidatos<cobertura.validados||
    !inteiro(cobertura.convenios)||!inteiro(cobertura.municipios)||!inteiro(cobertura.medicaoUnicaValida)||!inteiro(cobertura.prazoPrevistoUltrapassado)||
    !isObj(cobertura.situacoesObras)||!isObj(cobertura.outrasNaturezas)||!isObj(cobertura.resultados))throw Error("Cobertura de obras inválida");
  const porVinculo=new Map<string,RegistroObra[]>(),ids=new Set<string>(),municipios=new Set<string>(),convenios=new Set<string>();
  const byStatus:Record<string,number>={},byNature:Record<string,number>={};
  let medicoes=0,prazos=0;
  for(const p of d.projetos){
    if(!projetoValido(p,referencia)||ids.has(p.cipi))throw Error("Registro de obra inválido ou repetido");
    ids.add(p.cipi);
    const counts=p.natureza==="Obra"?byStatus:byNature, label=p.natureza==="Obra"?p.situacao:p.natureza;
    counts[label]=(counts[label]??0)+1;
    if(p.medicao!==null)medicoes++;
    if(p.prazoPrevistoUltrapassado)prazos++;
    const seen=new Set<string>();
    for(const v of p.vinculos) {
      convenios.add(v.convenio);
      for(const ibge of v.municipios){
        municipios.add(ibge);
        const k=key(ibge,v.convenio),recordKey=k+":"+v.contrato+":"+v.licitacao;
        if(seen.has(recordKey))throw Error("Vínculo de obra repetido");
        seen.add(recordKey);
        const list=porVinculo.get(k)??[];list.push({projeto:p,vinculo:v});porVinculo.set(k,list);
      }
    }
  }
  const iguais=(a:Record<string,number>,b:Record<string,unknown>)=>Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>b[k]===v);
  if(convenios.size!==cobertura.convenios||municipios.size!==cobertura.municipios||medicoes!==cobertura.medicaoUnicaValida||
    prazos!==cobertura.prazoPrevistoUltrapassado||!iguais(byStatus,cobertura.situacoesObras)||!iguais(byNature,cobertura.outrasNaturezas)||
    cobertura.resultados.validado!==ids.size||Object.values(cobertura.resultados).some(v=>!inteiro(v))||
    Object.values(cobertura.resultados).reduce<number>((s,v)=>s+Number(v),0)!==cobertura.candidatos)throw Error("Totais de obras divergentes");
  return {porVinculo,versao,atualizacao:referencia,cobertura:cobertura as CoberturaObras};
}
/** Só a associação município+convênio é importada. O código de emenda vem do pacote local previamente verificado. */
export function obrasDoVinculo(indice:IndiceObras|null,c:ContextoObra,uf:string):RegistroObra[]{
  if(!indice||c.conflito||!digits(c.ibge,7)||!digits(c.codigo,12)||!digits(c.numero)||
    c.fonteCGU!==indice.versao.fonteCGU||c.fonteConvenios!==indice.versao.fonteConvenios||
    !hash(c.shaPacote)||c.shaPacote!==indice.versao.arquivos[uf]?.sha256)return [];
  return indice.porVinculo.get(key(c.ibge,c.numero))??[];
}
export function dadosNaoConvergentes(p:ProjetoObrasgov):boolean {
  return p.natureza==="Obra"&&p.medicao!==null&&(
    (p.situacao==="Concluída"&&p.medicao.percentual<100)||
    (p.situacao!=="Concluída"&&p.medicao.percentual===100)
  );
}
export type FiltroObras="todas"|SituacaoObra|"prazo"|"dados";
export function correspondeFiltro(p:ProjetoObrasgov,filtro:FiltroObras):boolean{
  if(filtro==="todas")return true;
  if(p.natureza!=="Obra")return false;
  if(filtro==="prazo")return p.prazoPrevistoUltrapassado;
  if(filtro==="dados")return dadosNaoConvergentes(p);
  return p.situacao===filtro;
}
