import "server-only";
import {createHash} from "node:crypto";
import {sql} from "@/lib/interesses/db";
export const tituloInstitucional="O que nos levou a criar o Fora da Pauta?";
export const paragrafosInstitucionais=[
  "Algumas inquietações.",
  "Será que conhecemos verdadeiramente o país em que vivemos?",
  "Conhecemos nossas riquezas, nossa história, nossas capacidades e nossas potencialidades?",
  "Compreendemos o que o Brasil representa para o mundo e os interesses econômicos que existem sobre nossas riquezas?",
  "Como podemos desenvolver nossa autoestima se não conhecemos nosso próprio valor?",
  "Como podemos conquistar nossa autonomia se não compreendemos os interesses que influenciam os destinos do nosso país?",
  "Precisamos conhecer a terra em que pisamos.",
  "Precisamos questionar a maneira como as informações chegam até nós, compreender os interesses presentes nos grandes meios de comunicação e perceber também aquilo que deixa de ser noticiado.",
  "Desde o período colonial, as riquezas brasileiras despertam interesses econômicos dentro e fora do país. Conhecer essa história e compreender como esses interesses se manifestam no presente é fundamental para avaliarmos as decisões que afetam nossas vidas.",
  "Não queremos alimentar um sentimento de superioridade em relação a outros povos. Queremos superar o sentimento de inferioridade em relação a eles.",
  "Não queremos ficar esperando por um salvador da pátria. Queremos assumir nossa responsabilidade na construção do nosso futuro.",
  "Ou assumimos as rédeas do nosso país, ou deixamos que outros decidam por nós.",
  "Acreditamos em uma sociedade consciente de seu valor, de sua força e de sua capacidade de transformação.",
  "Foi dessa inquietação que nasceu o Fora da Pauta.",
  "Um projeto de comunicação popular e independente, comprometido com o combate à desinformação, a conscientização crítica e a participação da sociedade.",
  "Nosso país é nossa casa. E é assim que deve permanecer."
];
export const textoInstitucional=[tituloInstitucional,...paragrafosInstitucionais].join("\n\n");
// Instruções de interpretação exclusivas desta gravação (Eleven v4).
export const roteiroNarracaoInstitucional=[tituloInstitucional,...paragrafosInstitucionais].map((texto,i)=>{
 if(i===0)return "[clear, firm documentary narration, natural question, measured pace] "+texto;
 if(i===1)return "[short pause] [matter-of-fact narrative delivery] "+texto;
 if(i===2)return "[thoughtful documentary narration, clear and steady, not breathy] "+texto;
 if(i===paragrafosInstitucionais.length)return "[long pause] [firm and sincere] "+texto.replace("Nosso país é nossa casa. ","Nosso país é nossa casa. [pause] ");
 return "[pause] "+texto;
}).join("\n\n");
export const hashInstitucional=createHash("sha256").update(roteiroNarracaoInstitucional).digest("hex");
export async function audioInstitucionalDisponivel(){
 try{const [r]=await sql<{existe:boolean}[]>`SELECT EXISTS(SELECT 1 FROM public.fdp_audio_institucional WHERE texto_hash=${hashInstitucional}) AS existe`;return r?.existe===true;}catch{return false;}
}
