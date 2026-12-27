import "server-only";
import {createHash} from "node:crypto";
import {sql} from "@/lib/interesses/db";
export const tituloInstitucional="O que é o Fora da Pauta?";
// Apresentação institucional v1.10 — 27/12/2026 (versão consolidada no Google Drive).
export const paragrafosInstitucionaisCompletos=[
  "O Brasil é nosso. De todos nós.",
  "Somos nós, coletivamente, que fazemos a sociedade funcionar. Mas por que as riquezas que possuímos e produzimos nem sempre se traduzem em uma vida melhor para todos?",
  "Para que trabalhamos? Para quem? Para onde estamos indo? De que serve o desenvolvimento se ele não nos proporciona mais liberdade, tempo para viver, dignidade, felicidade e bem-estar?",
  "A vida é a finalidade. A economia, a política, o dinheiro e a tecnologia são instrumentos a seu serviço. E nossa existência é inseparável da natureza.",
  "O Fora da Pauta nasce desses questionamentos e da observação da própria comunicação. Por que, mesmo diante de tanta informação, nem sempre conseguimos compreender e transformar a realidade em que vivemos?",
  "A informação não é uma finalidade em si mesma. Seu valor social está na capacidade de ampliar o conhecimento, desenvolver a compreensão e contribuir para a melhoria da vida humana. Assim como a política, a economia e o desenvolvimento, a comunicação deve servir à vida. A comunicação deve contribuir para a compreensão mútua, a cooperação e o bem-estar da coletividade, e não servir para fabricar antagonismos, alimentar hostilidades ou desagregar a sociedade em benefício de interesses particulares.",
  "O Fora da Pauta é, ele próprio, uma proposta de solução. Queremos fazer da informação um instrumento de transformação positiva da sociedade: conhecer a realidade, entender como ela funciona, reconhecer nossas possibilidades, construir alternativas e agir para melhorar concretamente a vida das pessoas.",
  "Não existimos simplesmente para narrar acontecimentos. Queremos investigar as estruturas, os mecanismos de exploração, as formas de concentração da riqueza e do poder e os interesses que estão por trás dos fatos. Queremos compreender como as coisas funcionam, quem decide, quem se beneficia e quais são os resultados para a sociedade.",
  "Mas não queremos apenas revelar o que está errado.",
  "Queremos revelar o Brasil para os brasileiros: suas riquezas, suas capacidades, suas realizações e o que ele representa para o mundo. Conhecer aquilo que possuímos e somos capazes de realizar é também aprender a valorizar, cuidar, defender e aperfeiçoar nosso patrimônio coletivo.",
  "Há pessoas comuns que fazem coisas extraordinárias e boas iniciativas que acontecem silenciosamente. Queremos dar-lhes visibilidade, reconhecer seus protagonistas e estimular outras pessoas a multiplicar seus exemplos.",
  "Há também muitas vozes espalhadas pelo mundo que precisam ser ouvidas. Queremos fazê-las ecoar, aproximar conhecimentos e experiências e aprender com diferentes povos.",
  "O Brasil é nosso ponto de partida. A humanidade é nosso horizonte.",
  "Não somos meras peças de uma engrenagem. Somos a razão de sua existência. Não somos dependentes de favores. Somos titulares de direitos.",
  "Precisamos assumir nossa condição de protagonistas: tomar posse daquilo que é nosso de direito. Isso significa superar a passividade, tomar a iniciativa, exercer nossos direitos, participar das decisões e combater os mecanismos de exploração e privação de direitos por meios conscientes, coletivos, democráticos e pacíficos.",
  "Não queremos simplesmente denunciar problemas, alimentar a indignação e esperar que alguém faça alguma coisa. Queremos investigar alternativas, impulsionar ações e acompanhar seus resultados, divulgando avanços, dificuldades e insucessos.",
  "Por que Fora da Pauta?",
  "Porque queremos colocar em pauta aquilo que nem sempre encontra espaço nos meios de comunicação. Porque não queremos transformar a informação em espetáculo, a política em novela, as divergências em antagonismos ou a indignação em mercadoria.",
  "O Brasil é como uma casa que todos habitamos. Se a casa começa a pegar fogo, vamos deixá-la queimar porque discordamos uns dos outros? Temos diferenças, mas compartilhamos a responsabilidade pelo lugar em que vivemos. A informação deve nos ajudar a compreender os problemas comuns e a construir soluções, sem ocultar verdades ou impedir a divergência legítima.",
  "O bem-estar da coletividade é o propósito maior que deve orientar os demais interesses e iniciativas. Como um guarda-chuva, ele abriga nossas diferenças sem exigir unanimidade. Todas as nossas pautas e iniciativas devem preservar essa consciência de conjunto. Se perdermos essa consciência de pertencimento, enfraquecemos nossa capacidade de defender a casa que compartilhamos. Respeitar as diferenças, os direitos e a liberdade de pensamento é parte dessa responsabilidade. O Fora da Pauta busca atender aos interesses coletivos e promover o bem comum. É esse propósito maior que norteia o Fora da Pauta.",
  "A audiência é um meio, não nossa finalidade. Não queremos dizer às pessoas o que pensar, nem criar uma audiência dependente de nós. Queremos promover o conhecimento, o entendimento, a cooperação e a autonomia de pensamento e de ação.",
  "Não queremos espectadores permanentes. Queremos cidadãos protagonistas.",
  "Queremos ouvir você. Suas experiências, suas críticas, suas perguntas, seus conhecimentos e suas propostas.",
  "Aquilo que a sociedade construiu pode ser transformado pela própria sociedade. Não queremos apenas esperar pelo futuro. Queremos participar de sua construção.",
  "É por isso que somos o Fora da Pauta.",
  "Conhecer é importante.\nEntender é fundamental.\nAgir é necessário."
];
// Apresentação curta aprovada em 27/12/2026. O texto completo é preservado acima.
export const paragrafosInstitucionais=[
  "O Fora da Pauta é uma iniciativa de comunicação independente a serviço da vida e do bem-estar coletivo.",
  "Investigamos os fatos, os interesses e os mecanismos de poder que influenciam nossas vidas.",
  "Damos publicidade a boas iniciativas para que inspirem outras pessoas a seguir o mesmo caminho. Acompanhamos a atuação de nossos representantes e estimulamos a participação da sociedade na construção de soluções.",
  "Nosso propósito é transformar informação em conhecimento e conhecimento em ação."
];
export const textoInstitucional=[tituloInstitucional,...paragrafosInstitucionais].join("\n\n");
// A Roberta deve narrar a apresentação curta com um ritmo direto e natural.
export const roteiroNarracaoInstitucional=[tituloInstitucional,...paragrafosInstitucionais].map((texto,i)=>{
 if(i===0)return "[clear, direct institutional narration, conversational pace, natural question] "+texto;
 if(i===1)return "[brief pause] [firm and clear] "+texto;
 if(i===paragrafosInstitucionais.length)return "[firm and sincere] "+texto;
 return texto;
}).join("\n\n");
export const hashInstitucional=createHash("sha256").update(roteiroNarracaoInstitucional).digest("hex");
// A gravação provisória só é usada enquanto corresponder ao texto curto atual.
export const audioProvisorioInstitucional=hashInstitucional==="9e00a00f95999d3e8d6695e24cfbed7ad748ba608370cc1b778de0e6c0b0fa92"?"/audio/apresentacao-institucional-curta-provisoria.mp3":null;
export const audioApresentacaoCompleta="/audio/apresentacao-institucional-v1-10-provisoria.mp3";
export async function audioInstitucionalDisponivel(){
 try{const [r]=await sql<{existe:boolean}[]>`SELECT EXISTS(SELECT 1 FROM public.fdp_audio_institucional WHERE texto_hash=${hashInstitucional}) AS existe`;return r?.existe===true;}catch{return false;}
}
