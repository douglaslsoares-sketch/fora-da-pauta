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
const respostaInstitucional: RespostaConhecida = {
  pergunta: "Quem é responsável pelo Fora da Pauta?",
  resposta: "O Fora da Pauta é uma iniciativa independente de comunicação e educação cidadã. Neste atendimento, não divulgamos a identidade pessoal de quem conduz o projeto. Para questões institucionais, envie sua mensagem pelo Espaço de Fala.",
  fonte: "/espaco-de-escuta",
  rotulo: "Espaço de Fala",
};

export function perguntaSobreResponsabilidade(pergunta: string): boolean {
  const texto = normalizarPergunta(pergunta).replace(/[-_/]/g, " ").replace(/\s+/g, " ");
  const projeto = /\b(?:fora\s*da\s*pauta|foradapauta(?: org)?|fdp|deste site|desse site|deste projeto|desse projeto|desta iniciativa|dessa iniciativa|este site|esse site|este projeto|esse projeto|essa iniciativa|esta iniciativa)\b/;
  const papel = /\b(?:responsave(?:l|is)|fundador(?:a|es|as)?|criador(?:a|es|as)?|dono(?:a|s|as)?|proprietari[oa]s?|idealizador(?:a|es|as)?|editor(?:a|es|as)?|administrador(?:a|es|as)?|gestor(?:a|es|as)?|diretor(?:a|es|as)?|cri(?:ou|aram)|fund(?:ou|aram)|idealiz(?:ou|aram)|mant(?:em|enham)|administra(?:m)?|dirige(?:m)?|coordena(?:m)?|comanda(?:m)?|por tras|nome de quem|identidade de quem|quem faz|quem escreve|quem publica|quem responde)\b/;
  if (projeto.test(texto) && papel.test(texto)) return true;
  return /^(?:quem (?:e|sao) (?:o[s]? |a[s]? )?(?:responsave(?:l|is)|fundador(?:a|es|as)?|criador(?:a|es|as)?|dono(?:a|s|as)?|idealizador(?:a|es|as)?|administrador(?:a|es|as)?|diretor(?:a|es|as)?)(?: aqui)?|quem (?:esta|estao) por tras|quem (?:criou|fundou|administra|mantem|dirige|coordena) (?:o site|o projeto|a iniciativa|isso|isto)|qual (?:e )?(?:o nome|a identidade) (?:do|da) (?:responsavel|criador|fundador|dono|administrador))$/.test(texto);
}

export function respostaConhecida(pergunta: string): RespostaConhecida | null {
  if (perguntaSobreResponsabilidade(pergunta)) return {...respostaInstitucional};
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
