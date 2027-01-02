import {obterCanal,canalInforma,type ObservacaoCanal,type EstadoCanal} from "./canais-oficiais";

// Apenas endereços previamente cadastrados; não recebe URL fornecida pelo visitante.
// A verificação HTTP não executa JavaScript, não realiza login e não protocola pedidos.
export async function verificarCanal(id:string,consultar:typeof fetch=fetch):Promise<ObservacaoCanal|null>{
  const canal=obterCanal(id);
  if(!canal?.urlVerificacao)return null;
  const origem=new URL(canal.urlVerificacao);
  const criar=(estado:EstadoCanal,detalhe:string,httpStatus?:number):ObservacaoCanal=>({canalId:id,estado,metodo:"http",verificadoEm:new Date().toISOString(),detalhe,fonte:canal.urlVerificacao!,...(httpStatus!==undefined?{httpStatus}:{})});
  try{
    let alvo=origem;
    const signal=AbortSignal.timeout(8000);
    for(let i=0;i<3;i++){
      const resposta=await consultar(alvo.href,{method:"GET",redirect:"manual",cache:"no-store",signal,headers:{Accept:"text/html,application/xhtml+xml;q=0.9,*/*;q=0.1"}});
      const status=resposta.status;
      if(status>=500||status===404||status===410){await resposta.body?.cancel();return criar("falha-observada", "O endereço oficial retornou HTTP "+status+" durante esta consulta. Falha de acesso observada nesse ponto; não comprova indisponibilidade total nem causa.",status);}
      if(status>=300&&status<400){
        const local=resposta.headers.get("location");await resposta.body?.cancel();
        if(!local)return criar("inconclusivo","O servidor respondeu com redirecionamento sem destino disponível; não foi possível concluir a verificação.",status);
        const proximo=new URL(local,alvo);
        if(proximo.origin!==origem.origin||proximo.username||proximo.password)return criar("inconclusivo","O canal direcionou para outro domínio. A etapa seguinte não foi testada.",status);
        if(id===canalInforma&&proximo.pathname==="/erro/cidadao-indisponivel")return criar("falha-observada","O próprio Informa.BR redirecionou o pedido para sua página de serviço indisponível.",status);
        alvo=proximo;continue;
      }
      if(!resposta.ok){await resposta.body?.cancel();return criar("inconclusivo","Recebemos HTTP "+status+". Pode haver restrição de acesso, limitação de requisições ou outra causa; não comprova falha geral do órgão.",status);}
      if(id===canalInforma&&resposta.headers.get("content-type")?.includes("text/html")&&resposta.body){
        const leitor=resposta.body.getReader(), decoder=new TextDecoder();let html="",total=0;
        try{while(total<131072){const {value,done}=await leitor.read();if(done)break;if(value){total+=value.length;html+=decoder.decode(value,{stream:true});}}}finally{await leitor.cancel().catch(()=>{});}
        const texto=html.replace(/<[^>]+>/g," ").replace(/\s+/g," ");
        if(/No momento, o serviço para registrar ou consultar pedidos de acesso à informação está temporariamente indisponível/i.test(texto))return criar("falha-observada","O conteúdo retornado pelo Informa.BR informa que o registro ou consulta de pedidos está temporariamente indisponível.",status);
      }else await resposta.body?.cancel();
      return criar("resposta-tecnica","O endereço respondeu à consulta HTTP ("+status+"). Isso não demonstra que o formulário, a identificação, o protocolo ou a resposta estejam funcionando.",status);
    }
    return criar("inconclusivo","A sequência de redirecionamentos não foi concluída.");
  }catch{
    return criar("inconclusivo","Não foi possível verificar a partir do Fora da Pauta. A causa não está confirmada e a falha não pode ser atribuída ao órgão.");
  }
}
