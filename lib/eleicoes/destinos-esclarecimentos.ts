import type {Detalhe} from "./rastreamento-pacote";
import type {MunicipioTerritorio} from "./indice-territorio";

export type Etapa="repasse"|"aplicacao";
export type Destino={nome:string;nota:string;url:string;botao:string;passos:string;recebedores?:string[];whatsapp?:{numero:string;exibicao:string;fonte:string}};
export const portal="https://portaldatransparencia.gov.br/emendas";
// Link oficial “Faça um pedido de acesso à informação”, divulgado no próprio Informa.BR.
const informa="https://informabr.cgu.gov.br/cidadao/pedidos/novo";
const londrina="https://ouvidoria.londrina.pr.gov.br/index.php/lai-como-protocolar-um-pedido-de-acesso-a-informacao.html";
// Canal oficial de atendimento e registro pela Ouvidoria-Geral de Londrina.
const whatsappLondrina={numero:"554333724530",exibicao:"(43) 3372-4530",fonte:"https://portal.londrina.pr.gov.br/faq-ouvidoria/135/2413-8-como-posso-fazer-minha-manifestacao"};
const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9 ]/g," ").replace(/\s+/g," ").trim().toUpperCase();
// Ações descritas na regulamentação de emendas do Ministério da Saúde.
// Referência: https://bvsms.saude.gov.br/bvs/saudelegis/gm/2025/prt6870_16_04_2025.html
const acoesSaude=new Set([
  "FORTALECIMENTO DO SISTEMA NACIONAL DE VIGILANCIA EM SAUDE E AMBIENTE",
  "ESTRUTURACAO DA REDE DE SERVICOS DE ATENCAO PRIMARIA A SAUDE",
  "ESTRUTURACAO DE UNIDADES DE ATENCAO ESPECIALIZADA EM SAUDE",
  "PROMOCAO PROTECAO E RECUPERACAO DA SAUDE INDIGENA",
  "SANEAMENTO BASICO EM ALDEIAS INDIGENAS PARA PREVENCAO DE DOENCAS E AGRAVOS",
  "IMPLANTACAO DESENVOLVIMENTO E MANUTENCAO DE SAUDE DIGITAL TELESSAUDE E INOVACAO NO SUS"
]);
export function destinosEsclarecimentos(municipio:MunicipioTerritorio,codigo:string,det:Detalhe):Record<Etapa,Destino>|null{
  const linhas=det.registros.filter(r=>r.codigo===codigo);
  if(!linhas.length)return null;
  const rec=det.recebimentos.filter(r=>r.codigo===codigo);
  const par=det.parcerias.filter(r=>r.codigo===codigo);
  const recebedores=Array.from(new Map([...rec.map(r=>r.favorecido),...par.map(r=>r.recebedor)].filter(Boolean).map(nome=>[normalizar(nome),nome])).values());
  const saude=linhas.every(r=>normalizar(r.funcao)==="SAUDE"&&acoesSaude.has(normalizar(r.acao)));
  const repasse:Destino=saude?{
    nome:"Ministério da Saúde",
    nota:"Destinatário sugerido pela ação orçamentária. Confirme o órgão concedente na fonte oficial.",
    url:informa,botao:"Abrir Informa.BR",
    passos:"No formulário oficial, identifique-se com gov.br, confirme o órgão concedente, cole o texto e conclua. Guarde o protocolo."
  }:{
    nome:"Órgão federal concedente",
    nota:"O órgão não está confirmado neste recorte. Identifique-o na fonte oficial antes de enviar.",
    url:informa,botao:"Abrir Informa.BR",
    passos:"No formulário oficial, identifique-se com gov.br, selecione o órgão que você identificou na fonte oficial, cole o texto e conclua. Guarde o protocolo."
  };
  const fundos=recebedores.length>0&&recebedores.every(n=>normalizar(n)==="FUNDO MUNICIPAL DE SAUDE");
  const municipal=rec.length>0&&rec.every(r=>normalizar(r.natureza).includes("ADMINISTRACAO DIRETA MUNICIPAL"))&&recebedores.every(n=>["FUNDO MUNICIPAL DE SAUDE","MUNICIPIO DE LONDRINA","PREFEITURA MUNICIPAL DE LONDRINA","PREFEITURA DE LONDRINA"].includes(normalizar(n)));
  const canalLondrina=municipio.ibge==="4113700"&&municipal;
  const aplicacao:Destino=canalLondrina?{
    nome:fundos?"Prefeitura de Londrina — Secretaria Municipal de Saúde":"Prefeitura de Londrina — SIC",
    nota:fundos?"O Fundo Municipal de Saúde consta como recebedor. O SIC municipal encaminha o pedido ao setor competente.":"Os recebedores identificados pertencem à administração municipal. O SIC encaminha o pedido ao setor competente.",
    recebedores,url:londrina,botao:"Abrir e-SIC de Londrina",whatsapp:whatsappLondrina,
    passos:"Acesse o formulário eletrônico de Pedido de Acesso à Informação, cole a solicitação e protocole. Guarde o número de protocolo."
  }:{
    nome:"Órgão responsável pela aplicação",
    nota:recebedores.length?"Estes são os recebedores registrados, não necessariamente os executores finais. O canal de acesso à informação ainda não está confirmado.":"O recebedor e o canal de acesso à informação ainda não estão identificados neste recorte.",
    recebedores,url:portal,botao:"Consultar fonte oficial",
    passos:"Verifique quem executa o recurso na fonte oficial. Procure o Serviço de Informação ao Cidadão (SIC) do órgão público responsável. Cole a solicitação nesse canal e guarde o protocolo. Não envie a uma prefeitura sem confirmar a responsabilidade."
  };
  return {repasse,aplicacao};
}
export function textoEsclarecimento(m:MunicipioTerritorio,codigo:string,etapa:Etapa){
  const local=m.nome+" ("+m.uf+")";
  if(etapa==="repasse")return `Solicito informações sobre o repasse da emenda federal ${codigo}, referente a ${local}.

1. Qual é o órgão concedente e qual é a finalidade prevista?
2. Quais são os valores autorizados, empenhados, liquidados e pagos, com os restos a pagar pagos identificados separadamente?
3. Em quais datas, a quais instituições e por quais instrumentos os recursos foram repassados?
4. Onde posso consultar os planos de trabalho, os instrumentos de repasse e a situação da prestação de contas?

Solicito a indicação dos documentos oficiais correspondentes e, se necessário, do órgão competente.`;
  return `Solicito informações sobre a aplicação dos recursos da emenda federal ${codigo}, referente a ${local}.

1. Qual órgão recebeu os recursos, em quais datas e valores?
2. Em que finalidade foram ou serão aplicados? Qual valor foi utilizado e qual saldo permanece?
3. Quais despesas, contratos, fornecedores e comprovantes estão vinculados à utilização desses recursos?
4. Quais serviços, bens ou obras foram entregues à população? Onde posso acompanhar a execução e a prestação de contas?

Solicito a indicação dos documentos oficiais correspondentes e, se necessário, do setor competente. Peço o registro como Pedido de Acesso à Informação e o número do protocolo.`;
}

export function linkWhatsAppPedido(destino:Destino,texto:string):string|null{
  if(!destino.whatsapp||!texto.trim()||!/^\d{10,15}$/.test(destino.whatsapp.numero))return null;
  return "https://wa.me/"+destino.whatsapp.numero+"?text="+encodeURIComponent(texto.trim());
}
