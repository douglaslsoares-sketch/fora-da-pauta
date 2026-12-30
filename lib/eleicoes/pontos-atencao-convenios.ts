// Sinais administrativos publicados; não classificam obras, pessoas ou irregularidades.
type Cadastro = {situacao:string; fim:string};
type Vinculo = {codigo:string; numero:string; conflito?:boolean};

export function dataReferenciaCadastro(lastModified:string):string|null {
  const tempo=Date.parse(lastModified);
  if(!Number.isFinite(tempo))return null;
  const partes=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(tempo);
  const parte=(tipo:string)=>partes.find(x=>x.type===tipo)?.value;
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

function dataValida(iso:string):boolean {
  if(!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(iso))return false;
  const t=Date.parse(iso);
  return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===iso;
}

const criterios = {
  rejeitada:{titulo:"Prestação de contas rejeitada",explicacao:"Consulte a decisão e eventuais recursos para entender os motivos."},
  ressalvas:{titulo:"Prestação de contas aprovada com ressalvas",explicacao:"Consulte as ressalvas registradas na decisão de aprovação."},
  complementacao:{titulo:"Prestação de contas em complementação",explicacao:"Consulte as informações complementares solicitadas e seu andamento."},
  rescindido:{titulo:"Convênio rescindido",explicacao:"Consulte o termo de rescisão e a situação da execução e dos recursos."},
  anulado:{titulo:"Convênio anulado",explicacao:"Consulte o ato de anulação e seus efeitos sobre os recursos."},
  vigencia:{titulo:"Vigência encerrada; situação ainda em execução",explicacao:"A data de fim informada no cadastro antecede a data do arquivo. Consulte prorrogações e o andamento. Vigência do instrumento não é prazo de obra."},
} as const;
type Categoria=keyof typeof criterios;
const situacoes:Record<string,Categoria>={
  "Prestação de Contas Rejeitada":"rejeitada",
  "Prestação de Contas Aprovada com Ressalvas":"ressalvas",
  "Prestação de Contas em Complementação":"complementacao",
  "Convênio Rescindido":"rescindido",
  "Convênio Anulado":"anulado",
};

export function pontoAtencaoConvenio(v:Vinculo, cadastro:Cadastro|undefined, referencia:string|null) {
  if(v.conflito||!/^\d{12}$/.test(v.codigo)||!/^\d{5,12}$/.test(v.numero)||!cadastro||!referencia||!dataValida(referencia))return null;
  let categoria:Categoria|undefined=Object.prototype.hasOwnProperty.call(situacoes,cadastro.situacao)?situacoes[cadastro.situacao]:undefined;
  if(!categoria&&cadastro.situacao==="Em execução"){
    const partes=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(cadastro.fim);
    if(partes){
      const fim=`${partes[3]}-${partes[2]}-${partes[1]}`;
      if(dataValida(fim)&&fim<referencia)categoria="vigencia";
    }
  }
  return categoria?{categoria,...criterios[categoria]}:null;
}
