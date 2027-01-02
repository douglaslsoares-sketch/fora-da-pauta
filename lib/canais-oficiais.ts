export type EstadoCanal="falha-observada"|"acesso-observado"|"resposta-tecnica"|"inconclusivo";
export type MetodoCanal="navegacao"|"teste-celular"|"http";
export type ObservacaoCanal={canalId:string;estado:EstadoCanal;metodo:MetodoCanal;verificadoEm:string;detalhe:string;fonte:string;httpStatus?:number};
export type CanalOficial={id:string;nome:string;responsavel:string;esfera:string;url:string;fonte:string;urlVerificacao?:string};
export const canalInforma="informa-br";
export const canalEsicLondrina="esic-londrina";
export const canalWhatsLondrina="whatsapp-ouvidoria-londrina";
const fonteLondrina="https://portal.londrina.pr.gov.br/faq-ouvidoria/135/2413-8-como-posso-fazer-minha-manifestacao";
export const canaisOficiais:CanalOficial[]=[
  {id:canalInforma,nome:"Informa.BR",responsavel:"Controladoria-Geral da União (CGU)",esfera:"Federal",url:"https://informabr.cgu.gov.br/cidadao/pedidos/novo",urlVerificacao:"https://informabr.cgu.gov.br/cidadao/pedidos/novo",fonte:"https://www.gov.br/pt-br/servicos/acessar-informacoes-de-orgaos-publicos"},
  {id:canalEsicLondrina,nome:"e-SIC de Londrina",responsavel:"Ouvidoria-Geral do Município de Londrina (PR)",esfera:"Municipal",url:"https://sei.londrina.pr.gov.br/sei/controlador_externo.php?acao=ouvidoria&id_orgao_acesso_externo=0",urlVerificacao:"https://sei.londrina.pr.gov.br/sei/controlador_externo.php?acao=ouvidoria&id_orgao_acesso_externo=0",fonte:fonteLondrina},
  {id:canalWhatsLondrina,nome:"WhatsApp da Ouvidoria de Londrina",responsavel:"Ouvidoria-Geral do Município de Londrina (PR)",esfera:"Municipal",url:"https://wa.me/554333724530",fonte:fonteLondrina}
];
// Observações de navegação efetivamente realizadas, sem enviar pedidos.
export const observacoesConferidas:ObservacaoCanal[]=[
  {canalId:canalInforma,estado:"falha-observada",metodo:"navegacao",verificadoEm:"2027-01-01T21:23:02-03:00",detalhe:"Ao abrir o registro de pedido de acesso à informação, o Informa.BR informou que o serviço estava temporariamente indisponível. A falha foi observada no serviço externo; não é uma falha do formulário do Fora da Pauta. Não foi possível testar a protocolação.",fonte:"https://informabr.cgu.gov.br/cidadao/pedidos/novo"},
  {canalId:canalEsicLondrina,estado:"acesso-observado",metodo:"navegacao",verificadoEm:"2027-01-01T21:23:02-03:00",detalhe:"O formulário oficial da Prefeitura abriu e ofereceu a opção de Pedido de Acesso à Informação. Nenhum pedido foi enviado; emissão de protocolo e resposta ainda não verificadas.",fonte:"https://sei.londrina.pr.gov.br/sei/controlador_externo.php?acao=ouvidoria&id_orgao_acesso_externo=0"},
  {canalId:canalWhatsLondrina,estado:"acesso-observado",metodo:"teste-celular",verificadoEm:"2027-01-01T20:54:00-03:00",detalhe:"O teste no celular abriu a conversa da Ouvidoria com a mensagem de solicitação já preenchida. Não foi enviado pedido real; atendimento, protocolo e resposta não foram verificados.",fonte:fonteLondrina}
];
export function obterCanal(id:string){return canaisOficiais.find(c=>c.id===id);}
export function historicoCanal(id:string,adicionais:ObservacaoCanal[]=[]){
  return [...observacoesConferidas,...adicionais].filter(o=>o.canalId===id).sort((a,b)=>Date.parse(b.verificadoEm)-Date.parse(a.verificadoEm));
}
export function descricaoEstado(estado:EstadoCanal){
  return estado==="falha-observada"?"Falha de acesso observada":estado==="acesso-observado"?"Acesso inicial verificado":estado==="resposta-tecnica"?"Resposta técnica recebida":"Verificação inconclusiva";
}
export function dataObservacao(iso:string){
  const data=new Date(iso);
  return Number.isFinite(data.getTime())?new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(data):"Data não informada";
}
