import type { Candidatura } from "./tipos";
import type { BiografiaDossie, DossieCandidato, EventoDossie, FonteDossie } from "./dossies/modelo";

const verificadoEm = "2026-12-28";

function fonte(id: string, titulo: string, instituicao: string, url: string): FonteDossie {
  return { id, titulo, veiculoOuInstituicao: instituicao, url, tipo: "fonte-oficial" };
}
const camara = fonte("camara-204410", "Ficha parlamentar de Luisa Canziani", "Câmara dos Deputados", "https://www.camara.leg.br/deputados/204410");
const senado = fonte("senado-6331", "Ficha parlamentar de Sergio Moro", "Senado Federal", "https://www25.senado.leg.br/pt_BR/web/senadores/senador/-/perfil/6331");
const moroBio = fonte("senado-moro-eleicao-2022", "Eleição de Sergio Moro e trajetória profissional", "Agência Senado", "https://www12.senado.leg.br/noticias/materias/2022/10/02/parana-elege-sergio-moro-para-o-senado-federal");
const lulaBio = fonte("museu-republica-lula", "Registro biográfico de Luiz Inácio Lula da Silva", "Museu da República", "https://atom-museurepublica.museus.gov.br/index.php/luis-inacio-da-silva");
const lulaFormacao = fonte("presidencia-lula-biografia", "Biografia histórica", "Secretaria-Geral da Presidência", "https://www.gov.br/secretariageral/pt-br/centrais-de-conteudo/biblioteca-da-pr/galeria-dos-ex-presidentes/luiz-inacio-lula-da-silva/biografia-completa");
const lulaDiploma = fonte("minc-diplomacao-2026", "Diplomação presidencial de 2026", "Ministério da Cultura", "https://www.gov.br/cultura/pt-br/assuntos/noticias/margareth-menezes-participa-da-diplomacao-do-presidente-lula-e-do-vice-geraldo-alckmin");
const leiIR = fonte("lei-15270", "Lei nº 15.270, de 26 de novembro de 2025", "Presidência da República", "https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15270.htm?trk=public_post_comment-text");

function evento(id: string, inicio: string, titulo: string, resumo: string, fontes: FonteDossie[], tema: "Trajetória" | "Atuação institucional" | "Eleições"): EventoDossie {
  return {
    id, data: { inicio, rotulo: inicio }, titulo, resumo, tema,
    eixos: [tema === "Trajetória" ? "caminho-politica" : tema === "Atuação institucional" ? "exercicio-cargo" : "linha-do-tempo"],
    natureza: ["documentado"], fontes, ultimaVerificacao: verificadoEm
  };
}
type Perfil = {
  nome: string;
  uf: string;
  dossie: DossieCandidato;
  perfilUrl: string;
  perfilTitulo: string;
  descricao: string;
  contatoUrl: string;
  contatoTitulo: string;
  mandatoFonte: string;
};
function dossie(id: string, nome: string, biografia: Omit<BiografiaDossie, "ultimaVerificacao">, eventos: EventoDossie[]): DossieCandidato {
  return { candidaturaId: id, nome, atualizadoEm: verificadoEm, biografia: { ...biografia, ultimaVerificacao: verificadoEm }, eventos };
}
const perfis: Perfil[] = [
  {
    nome: "LUIZ INACIO LULA DA SILVA", uf: "BR",
    dossie: dossie("280002542548", "Luiz Inácio Lula da Silva", {
      atividadeProfissional: "Torneiro mecânico e dirigente sindical",
      formacao: "Curso de torneiro mecânico no SENAI",
      paragrafos: ["Trabalhou na indústria metalúrgica e assumiu a liderança do sindicato da categoria no ABC paulista. Disputou eleições presidenciais antes de vencer em 2002; iniciou seu terceiro mandato em 2023."],
      fontes: [lulaBio, lulaFormacao]
    }, [
      evento("lula-sindicato-1975", "1975", "Presidência do sindicato dos metalúrgicos", "Foi eleito dirigente máximo do sindicato de São Bernardo do Campo e Diadema.", [lulaBio], "Trajetória"),
      evento("lula-eleicao-1989", "1989", "Primeira disputa presidencial", "Concorreu pelo PT e não venceu a eleição.", [lulaBio], "Eleições"),
      evento("lula-eleicao-2002", "2002-10-27", "Eleição para a Presidência da República", "Foi eleito presidente no segundo turno.", [lulaBio], "Eleições"),
      evento("lula-reeleicao-2006", "2006-10-29", "Reeleição presidencial", "Venceu a disputa por um segundo mandato.", [lulaBio], "Eleições"),
      evento("lula-posse-2023", "2023-01-01", "Início do terceiro mandato presidencial", "Assumiu a Presidência da República pela terceira vez.", [lulaBio], "Trajetória"),
      evento("lula-lei-ir-2025", "2025-11-26", "Sanção da Lei nº 15.270/2025", "A lei instituiu redução mensal do imposto de renda, com imposto devido igual a zero na faixa prevista até R$ 5 mil a partir de janeiro de 2026, e tributação mínima de altas rendas. O registro é do ato legal, não de uma avaliação de resultados.", [leiIR], "Atuação institucional"),
      evento("lula-diplomacao-2026", "2026-12-10", "Diplomação para o próximo mandato", "A Justiça Eleitoral realizou a diplomação para o mandato presidencial de 2027 a 2030. A diplomação não é a posse.", [lulaDiploma], "Eleições")
    ]),
    perfilUrl: "https://www.gov.br/planalto/pt-br", perfilTitulo: "Acessar publicações oficiais da Presidência",
    descricao: "Consulte os atos e as publicações do Poder Executivo federal.",
    contatoUrl: "https://falepr.presidencia.gov.br/index.php?idioma=br", contatoTitulo: "Abrir Fale com o Presidente",
    mandatoFonte: "O Ministério da Cultura identificou Lula como presidente em publicação de 10/12/2026. Confira a situação atual na instituição."
  },
  {
    nome: "SERGIO FERNANDO MORO", uf: "PR",
    dossie: dossie("160002540833", "Sergio Fernando Moro", {
      naturalidade: "Maringá (PR)", formacao: "Direito na Universidade Estadual de Maringá; mestrado e doutorado em Direito",
      atividadeProfissional: "Ex-magistrado e professor",
      paragrafos: ["Iniciou a carreira judicial em 1996. Foi ministro da Justiça entre 2019 e 2020. Foi eleito para o Senado pelo Paraná em 2022; a ficha do Senado registra o período de 2023 a 2031."], fontes: [moroBio, senado]
    }, [
      evento("moro-magistratura", "1996", "Início da magistratura", "Iniciou a atuação judicial em Curitiba.", [moroBio], "Trajetória"),
      evento("moro-ministerio", "2019", "Ministro da Justiça", "Assumiu o Ministério da Justiça e deixou a função em 2020.", [moroBio], "Trajetória"),
      evento("moro-senado-2022", "2022-10-02", "Eleição para o Senado pelo Paraná", "Foi eleito para o Senado Federal.", [moroBio], "Eleições"),
      evento("moro-mandato-2023", "2023", "Mandato no Senado Federal", "O cadastro do Senado informa o período parlamentar de 2023 a 2031 e permite consultar o exercício efetivo.", [senado], "Trajetória"),
      evento("moro-comissoes-2025", "2025-02-18", "Ingresso como titular em comissões do Senado", "A ficha oficial registra participação titular em Direitos Humanos e Legislação Participativa, Relações Exteriores e Defesa Nacional e Segurança Pública a partir dessa data.", [senado], "Atuação institucional")
    ]),
    perfilUrl: senado.url, perfilTitulo: "Consultar proposições, votos e pronunciamentos no Senado",
    descricao: "A ficha parlamentar oficial dá acesso a proposições, relatorias, votos, pronunciamentos e prestação de contas.",
    contatoUrl: senado.url, contatoTitulo: "Abrir contato do gabinete no Senado",
    mandatoFonte: "O Senado Federal apresentava a pessoa como titular em exercício na consulta de 28/12/2026. Confira o cadastro atual antes de utilizar o contato."
  },
  {
    nome: "LUISA CANZIANI DOS SANTOS SILVEIRA", uf: "PR",
    dossie: dossie("160002532855", "Luisa Canziani dos Santos Silveira", {
      naturalidade: "Londrina (PR)",
      paragrafos: ["A ficha da Câmara dos Deputados contém registros de atuação parlamentar desde 2019 e informa mandato de 2023 a 2027. Nela também estão disponíveis os registros de votação, proposições, discursos, comissões e emendas."], fontes: [camara]
    }, [
      evento("luisa-atuacao-2019", "2019", "Registros de atuação na Câmara dos Deputados", "O perfil da Câmara oferece consulta à atividade parlamentar a partir de 2019.", [camara], "Trajetória"),
      evento("luisa-mandato-2023", "2023", "Mandato na Câmara dos Deputados", "A ficha oficial indica o período de 2023 a 2027.", [camara], "Trajetória"),
      evento("luisa-comissao-ia-2025", "2025-05-20", "Presidência da comissão especial de inteligência artificial", "A Câmara registra o início da presidência da comissão especial sobre o PL 2338/23 nesta data.", [camara], "Atuação institucional"),
      evento("luisa-comissao-ciencia-2026", "2026-05-13", "Segunda vice-presidência da Comissão de Ciência, Tecnologia e Inovação", "A Câmara registra o início da função nesta data.", [camara], "Atuação institucional")
    ]),
    perfilUrl: camara.url, perfilTitulo: "Consultar votos, proposições, discursos e emendas na Câmara",
    descricao: "A ficha parlamentar oficial reúne registros anuais de atividade, presença, comissões e emendas.",
    contatoUrl: camara.url, contatoTitulo: "Abrir contato do gabinete na Câmara",
    mandatoFonte: "A Câmara dos Deputados apresentava a pessoa como titular em exercício na consulta de 28/12/2026. Confira o cadastro atual antes de utilizar o contato."
  }
];

function normalizar(s: string) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase().replace(/\s+/g, " "); }

// Não vincular pessoa por semelhança de nome, cargo disputado ou partido.
export function fontesOficiaisVerificadas(pessoa: Pick<Candidatura, "id" | "nomeCompleto" | "uf">): Perfil | undefined {
  return perfis.find(p => p.dossie.candidaturaId === pessoa.id &&
    normalizar(pessoa.nomeCompleto) === p.nome && normalizar(pessoa.uf) === p.uf);
}
