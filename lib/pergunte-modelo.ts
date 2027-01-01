export type RespostaConhecida = { pergunta: string; resposta: string; fonte: string; rotulo: string };
export function normalizarPergunta(texto: string) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[?!.,;:]+/g, " ").replace(/\s+/g, " ").trim();
}
const base: (RespostaConhecida & { variantes: string[] })[] = [
  { pergunta: "O que é o Fora da Pauta?", variantes: ["qual o propósito do fora da pauta", "o que é educação cidadã contínua"],
    resposta: "É uma iniciativa de comunicação e educação cidadã que busca explicar e contextualizar os fatos, investigar os mecanismos por trás deles e oferecer informações para que cada pessoa forme suas próprias conclusões, fiscalize e aja.", fonte: "/por-que-estamos-aqui", rotulo: "Apresentação institucional" },
  { pergunta: "O que é o Políticos?", variantes: ["como acompanhar meus representantes", "para que serve o políticos"],
    resposta: "O Políticos permite conhecer e acompanhar a atuação dos representantes, consultar informações sobre suas decisões e escolher quem acompanhar. O acompanhamento não precisa terminar depois da eleição.", fonte: "/politicos/sobre", rotulo: "Sobre o Políticos" },
  { pergunta: "Como fiscalizar o dinheiro público?", variantes: ["como consultar emendas parlamentares", "onde consultar emendas parlamentares", "como acompanhar o dinheiro público"],
    resposta: "No Rastreamento do dinheiro público, você pode consultar o recorte de emendas parlamentares federais por estado e município e verificar dados da execução orçamentária. Pagamentos registrados não comprovam, sozinhos, a entrega de uma obra ou serviço; consulte também os documentos e as fontes oficiais.", fonte: "/politicos/dinheiro-publico", rotulo: "Rastreamento do dinheiro público" },
  { pergunta: "O que significa empenhado?", variantes: ["o que é empenho", "o que é valor empenhado", "o que significa valor empenhado"],
    resposta: "Empenhado é o compromisso orçamentário registrado para uma despesa. Isso não significa que o recurso já foi pago nem que a obra ou o serviço já foi entregue.", fonte: "/politicos/dinheiro-publico", rotulo: "Do recurso ao resultado" },
  { pergunta: "O que significa liquidado?", variantes: ["o que é liquidação", "o que é valor liquidado"],
    resposta: "Liquidado é o reconhecimento administrativo do direito do credor após a verificação da obrigação. É uma etapa distinta do pagamento.", fonte: "/politicos/dinheiro-publico", rotulo: "Do recurso ao resultado" },
  { pergunta: "O que significa pago?", variantes: ["o que é valor pago", "valor pago significa que a obra foi entregue"],
    resposta: "Pago é o pagamento registrado pelo governo federal. Esse registro, sozinho, não comprova que o serviço, a obra ou o equipamento chegou à população; é preciso verificar documentos de execução e evidências da entrega.", fonte: "/politicos/dinheiro-publico", rotulo: "Do recurso ao resultado" },
];
export function respostaConhecida(pergunta: string): RespostaConhecida | null {
  const chave = normalizarPergunta(pergunta);
  const item = base.find(r => [r.pergunta, ...r.variantes].some(p => normalizarPergunta(p) === chave));
  return item ? { pergunta: item.pergunta, resposta: item.resposta, fonte: item.fonte, rotulo: item.rotulo } : null;
}
export function validarContato(canal: unknown, valor: unknown): { canal: "email" | "whatsapp" | null; contato: string | null } | null {
  if (canal === "nenhum" && (valor === "" || valor == null)) return { canal: null, contato: null };
  if (typeof valor !== "string" || valor.length > 254) return null;
  const contato = valor.trim();
  if (canal === "email" && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(contato)) return { canal, contato };
  if (canal === "whatsapp" && /^\+?[\d ()-]+$/.test(contato)) {
    const digits = contato.replace(/\D/g, "");
    if ((contato.startsWith("+") || /^55\d{10,11}$/.test(digits)) && /^[1-9]\d{9,14}$/.test(digits)) return { canal, contato: digits };
  }
  return null;
}

export function origemPergunte(v: unknown): string {
  if (typeof v !== "string" || v.length > 160) return "/";
  return /^\/(?:editoriais(?:\/[a-z0-9-]+)?|mentira(?:\/[a-z0-9-]+)?|politicos(?:\/[a-z0-9-]+){0,5})?$/i.test(v) ? v : "/";
}
