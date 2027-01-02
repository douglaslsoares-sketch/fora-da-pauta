const remetente = "Fora da Pauta <recados@foradapauta.org>";
const destino = "contato@foradapauta.org";

type Resultado =
  | {situacao:"aceito"; mensagem:string; id:string; assunto:string}
  | {situacao:"recusado"|"inconclusivo"; mensagem:string; assunto:string};

export async function enviarTesteInstitucional(chave:string, agora=new Date(), consultar:typeof fetch=fetch):Promise<Resultado> {
  const data = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(agora);
  const assunto = "Fora da Pauta — teste de e-mail institucional ("+data+")";
  try {
    const resposta = await consultar("https://api.resend.com/emails",{
      method:"POST",
      headers:{Authorization:"Bearer "+chave,"Content-Type":"application/json","Idempotency-Key":"fdp-teste-institucional-"+data},
      body:JSON.stringify({
        from:remetente,
        to:[destino],
        reply_to:destino,
        subject:assunto,
        text:"Esta é uma mensagem de teste do ForaDaPauta.org. Se ela chegou à sua caixa de entrada, o encaminhamento do endereço institucional está funcionando. Nenhuma solicitação foi enviada à CGU ou a outro órgão."
      }),
      cache:"no-store",
      redirect:"error",
      signal:AbortSignal.timeout(10000)
    });
    if (!resposta.ok) {
      const mensagem = resposta.status === 401 || resposta.status === 403
        ? "O Resend não autorizou a operação. Confira o domínio ou a permissão da chave."
        : resposta.status === 429
          ? "O Resend limitou o envio. Aguarde antes de repetir."
          : "O Resend respondeu com erro ao enviar o teste (HTTP "+resposta.status+").";
      return {situacao:resposta.status >= 500 ? "inconclusivo":"recusado",mensagem,assunto};
    }
    const dados:unknown=await resposta.json();
    if (dados && typeof dados==="object" && "id" in dados && typeof dados.id==="string" && /^[a-zA-Z0-9-]{1,100}$/.test(dados.id)) {
      return {situacao:"aceito",mensagem:"O Resend aceitou o teste. A entrega à caixa postal só será confirmada quando você localizar a mensagem no Gmail.",id:dados.id,assunto};
    }
    return {situacao:"inconclusivo",mensagem:"A resposta do Resend não permitiu confirmar o aceite. Confira o Gmail antes de tentar de novo.",assunto};
  } catch {
    return {situacao:"inconclusivo",mensagem:"Não foi possível confirmar o resultado do envio. Confira o Gmail antes de repetir.",assunto};
  }
}
