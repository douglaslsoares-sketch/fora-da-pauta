// Radar de fiscalização: triagem documental, sem índice de risco, valores suspeitos ou imputação de culpa.
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {dataReferenciaCadastro,pontoAtencaoConvenio} from "./pontos-atencao-convenios";
import {criarIndiceObrasgov,obrasDoVinculo,dadosNaoConvergentes,type IndiceObras} from "./obrasgov-vinculos";

type Meta={sha256:string;bytes:number;municipios:number;linhas:number};
type ResumoRastreio={fonteCGU:{sha256:string};fonteConvenios:{sha256:string;lastModified:string};arquivos:Record<string,Meta>};
type ResumoTerritorio={fonteCGU:{sha256:string};estados:{uf:string;municipios:number}[]};
type Vinculo={codigo:string;numero:string;conflito?:boolean};
type Cadastro={situacao:string;fim:string};
type Pacote={uf:string;fonteCGU:string;municipios:Record<string,{registros:{codigo:string}[];convenios:Vinculo[]}>;instrumentos:Record<string,Cadastro>};
export type MotivoRadar={id:string;titulo:string};
export type ItemRadar={uf:string;ibge:string;municipio:string;tipo:"convenio"|"obra";identificador:string;nome:string;emendas:string[];motivos:MotivoRadar[]};
export type Radar={itens:ItemRadar[];ufsVerificadas:string[];ufsIndisponiveis:string[];referenciaConvenios:string|null;referenciaObras:string|null};
const hash=(x:Buffer)=>createHash("sha256").update(x).digest("hex");

export function extrairRadarUF(pack:Pacote,nomes:Map<string,string>,ref:string|null,fonteConvenios:string,shaPacote:string,obras:IndiceObras|null):ItemRadar[]{
  const itens=new Map<string,ItemRadar>();
  function adicionar(ibge:string,tipo:ItemRadar["tipo"],id:string,nome:string,codigo:string,motivos:MotivoRadar[]){
    // Agrupar por instrumento/obra e território, não por emenda ou por número de motivos.
    const key=[ibge,tipo,id].join(":");
    const registro=itens.get(key)??{uf:pack.uf,ibge,municipio:nomes.get(ibge)!,tipo,identificador:id,nome,emendas:[],motivos:[]};
    if(!registro.emendas.includes(codigo))registro.emendas.push(codigo);
    for(const m of motivos)if(!registro.motivos.some(x=>x.id===m.id))registro.motivos.push(m);
    itens.set(key,registro);
  }
  for(const [ibge,det] of Object.entries(pack.municipios)){
    if(!/^\d{7}$/.test(ibge)||!nomes.has(ibge))throw Error("Município sem correspondência");
    const codigos=new Set(det.registros.map(r=>r.codigo));
    for(const v of det.convenios){
      if(v.conflito||!/^\d{12}$/.test(v.codigo)||!/^\d{5,12}$/.test(v.numero)||!codigos.has(v.codigo))continue;
      const inst=pack.instrumentos[v.numero];
      if(!inst)continue;
      const p=pontoAtencaoConvenio(v,inst,ref);
      if(p)adicionar(ibge,"convenio",v.numero,"",v.codigo,[{id:p.categoria,titulo:p.titulo}]);
      const contexto={ibge,codigo:v.codigo,numero:v.numero,fonteCGU:pack.fonteCGU,fonteConvenios,shaPacote,conflito:v.conflito};
      for(const {projeto:o} of obrasDoVinculo(obras,contexto,pack.uf)){
        if(o.natureza!=="Obra")continue;
        const motivos:MotivoRadar[]=[];
        if(o.situacao==="Paralisada")motivos.push({id:"paralisada",titulo:"Obra declarada paralisada"});
        if(o.situacao==="Inacabada")motivos.push({id:"inacabada",titulo:"Obra declarada inacabada"});
        if(o.situacao==="Cancelada")motivos.push({id:"cancelada",titulo:"Obra declarada cancelada"});
        if(o.prazoPrevistoUltrapassado)motivos.push({id:"prazo",titulo:"Prazo previsto ultrapassado"});
        if(dadosNaoConvergentes(o))motivos.push({id:"dados",titulo:"Situação e medição a esclarecer"});
        if(motivos.length)adicionar(ibge,"obra",o.cipi,o.nome,v.codigo,motivos);
      }
    }
  }
  return [...itens.values()].map(i=>({...i,emendas:i.emendas.sort(),motivos:i.motivos.sort((a,b)=>a.id.localeCompare(b.id))}));
}

export function montarRadar(root:string=process.cwd()):Radar{
  const ler=(p:string)=>JSON.parse(readFileSync(join(root,p),"utf8"));
  const rastreio:ResumoRastreio=ler("data/eleicoes/gerado/resumo-rastreamento-nacional.json");
  const territorio:ResumoTerritorio=ler("data/eleicoes/gerado/resumo-emendas-territorio.json");
  const referenciaConvenios=dataReferenciaCadastro(rastreio.fonteConvenios.lastModified);
  const versao={fonteCGU:rastreio.fonteCGU.sha256,fonteConvenios:rastreio.fonteConvenios.sha256,arquivos:rastreio.arquivos};
  let obras:IndiceObras|null=null;
  try{obras=criarIndiceObrasgov(ler("public/dados/politicos/obrasgov-nacional.json"),versao);}catch{/* Base de obras desatualizada/incompatível: não gerar alertas de obra. */}
  const radar:Radar={itens:[],ufsVerificadas:[],ufsIndisponiveis:[],referenciaConvenios,referenciaObras:obras?.atualizacao??null};
  for(const {uf,municipios} of territorio.estados){
    try{
      const meta=rastreio.arquivos[uf];
      if(!meta||!referenciaConvenios||rastreio.fonteCGU.sha256!==territorio.fonteCGU.sha256)throw Error("Versão incompatível");
      const encoded=readFileSync(join(root,"public/dados/politicos/rastreamento-nacional",uf+".b64"),"utf8").trim();
      if(encoded.length!==meta.bytes)throw Error("Tamanho divergente");
      const raw=gunzipSync(Buffer.from(encoded,"base64"));
      if(hash(raw)!==meta.sha256)throw Error("Integridade divergente");
      const pack:Pacote=JSON.parse(raw.toString("utf8"));
      const indice=ler("public/dados/politicos/emendas-territorio/"+uf+".json");
      if(pack.uf!==uf||pack.fonteCGU!==versao.fonteCGU||Object.keys(pack.municipios).length!==meta.municipios||
        Object.values(pack.municipios).reduce((a,x)=>a+x.registros.length,0)!==meta.linhas||
        indice.uf!==uf||indice.fonteCGU!==versao.fonteCGU||!Array.isArray(indice.municipios)||indice.municipios.length!==municipios)throw Error("Cobertura divergente");
      const nomes=new Map<string,string>();
      for(const c of indice.municipios){
        if(!Array.isArray(c)||typeof c[0]!=="string"||typeof c[1]!=="string"||nomes.has(c[0]))throw Error("Índice inválido");
        nomes.set(c[0],c[1]);
      }
      radar.itens.push(...extrairRadarUF(pack,nomes,referenciaConvenios,versao.fonteConvenios,meta.sha256,obras));
      radar.ufsVerificadas.push(uf);
    }catch{radar.ufsIndisponiveis.push(uf);}
  }
  radar.itens.sort((a,b)=>a.uf.localeCompare(b.uf)||a.municipio.localeCompare(b.municipio,"pt-BR")||a.tipo.localeCompare(b.tipo)||a.identificador.localeCompare(b.identificador));
  return radar;
}
