import { NextRequest, NextResponse } from "next/server";

import { candidaturas } from "@/data/eleicoes/candidaturas";
import { situacaoEleitoral2026 } from "@/lib/eleicoes/acompanhamento-politico";
import { formatarCargo } from "@/lib/eleicoes/formatar-cargo";
import { buscarPessoaPoliticaConfirmadaPorCandidatura } from "@/lib/eleicoes/identidade-politica";

import { municipios, resumoMunicipal } from "@/lib/politicos/municipais";
import { interpretarConsultaRepresentantes } from "@/lib/politicos/consulta-representantes";

const TAMANHO_PAGINA = 40;

function normalizar(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function somenteDigitos(valor: string) {
  return valor.replace(/\D/g, "");
}

function nomeCorresponde(
  nome: string,
  termo: string,
) {
  const palavrasNome =
    normalizar(nome)
      .replace(/[^a-z0-9]+/g," ")
      .split(/\s+/)
      .filter(Boolean);

  const termosBusca =
    normalizar(termo)
      .replace(/[^a-z0-9]+/g," ")
      .split(/\s+/)
      .filter(Boolean);

  return (
    termosBusca.length > 0 &&
    termosBusca.every((termoBusca) =>
      palavrasNome.some((palavra) =>
        palavra.startsWith(termoBusca),
      ),
    )
  );
}

export async function GET(
  request: NextRequest,
) {
  let { searchParams } =
    new URL(request.url);
  let avisoConsulta:string|undefined;
  const frase=searchParams.get("frase");
  // Somente a busca natural usa a interpretação; os demais clientes da API
  // continuam utilizando os parâmetros explícitos existentes.
  if(frase!==null){
    const numeroPagina=Number.parseInt(searchParams.get("pagina")??"1",10);
    const consulta=interpretarConsultaRepresentantes(frase,Number.isFinite(numeroPagina)&&numeroPagina>0?numeroPagina:1,municipios);
    searchParams=consulta.parametros;
    avisoConsulta=consulta.aviso;
    if(avisoConsulta&&!searchParams.has("q")&&!searchParams.has("cargos")&&!searchParams.has("municipio")){
      return NextResponse.json({resultados:[],total:0,pagina:1,totalPaginas:0,aviso:avisoConsulta});
    }
  }

  const termo =
    normalizar(
      searchParams.get("q") ?? "",
    );

  const nome =
    normalizar(
      searchParams.get("nome") ?? "",
    );

  const partido =
    normalizar(
      searchParams.get("partido") ?? "",
    );

  const numero =
    somenteDigitos(
      searchParams.get("numero") ?? "",
    );

  const cargo =
    searchParams.get("cargo") ?? "";

  // Um conjunto de cargos é útil para buscas administrativas: filtrar antes
  // de paginar impede que resultados de outros cargos ocupem a primeira página.
  const cargosSolicitados = (searchParams.get("cargos") ?? "")
    .split(",")
    .map(valor => valor.trim())
    .filter(Boolean);
  const incluirMunicipais = searchParams.get("municipais") === "1";
  const municipio = incluirMunicipais ? normalizar(searchParams.get("municipio") ?? "") : "";
  const cargosPermitidos = new Set(["presidente", "governador", "senador", "deputado-federal", "deputado-estadual", "deputado-distrital", ...(incluirMunicipais ? ["prefeito", "vice-prefeito", "vereador"] : [])]);
  const cargosSelecionados = new Set(cargosSolicitados.filter(valor => cargosPermitidos.has(valor)));

  const uf =
    (
      searchParams.get("uf") ?? ""
    ).toUpperCase();

  const paginaInformada =
    Number.parseInt(
      searchParams.get("pagina") ?? "1",
      10,
    );

  const paginaSolicitada =
    Number.isFinite(paginaInformada) &&
    paginaInformada > 0
      ? paginaInformada
      : 1;

  if (
    nome.length < 2 &&
    partido.length < 2 &&
    !numero &&
    termo.length < 2 &&
    !cargo &&
    !uf &&
    cargosSelecionados.size === 0 &&
    !municipio
  ) {
    return NextResponse.json({
      resultados: [],
      total: 0,
      pagina: 1,
      totalPaginas: 0,
    });
  }

  const base =
    searchParams.get("escopo") === "eleitos"
      ? candidaturas
      : candidaturas;

  const encontradosEleitorais =
    municipio ? [] : base
      .filter((candidate) => {
        if (
          (cargo && candidate.cargo !== cargo) ||
          (cargosSolicitados.length > 0 &&
            !cargosSelecionados.has(candidate.cargo))
        ) {
          return false;
        }

        if (
          uf &&
          candidate.uf !== uf
        ) {
          return false;
        }

        if (
          nome &&
          !nomeCorresponde(
            `${candidate.nomeUrna} ${candidate.nomeCompleto}`,
            nome,
          )
        ) {
          return false;
        }

        if (partido) {
          const siglaPartido =
            normalizar(
              candidate.siglaPartido,
            );

          const nomePartido =
            normalizar(
              candidate.partido,
            );

          if (
            siglaPartido !== partido &&
            !nomePartido.includes(partido)
          ) {
            return false;
          }
        }

        if (
          numero &&
          String(candidate.numero) !== numero
        ) {
          return false;
        }

        if (!termo) {
          return true;
        }

        const correspondeAoNome =
          nomeCorresponde(
            `${candidate.nomeUrna} ${candidate.nomeCompleto}`,
            termo,
          );

        const correspondeASigla =
          normalizar(
            candidate.siglaPartido,
          ) === termo;

        const correspondeAoNumero =
          String(
            candidate.numero,
          ) === termo;

        return (
          correspondeAoNome ||
          correspondeASigla ||
          correspondeAoNumero
        );
      })

  const encontradosMunicipais = incluirMunicipais ? municipios.filter(m=>!municipio || normalizar(m.nome)===municipio).flatMap(m=>m.pessoas
    .filter(p=>{
      if ((cargo && p.cargo !== cargo) || (cargosSolicitados.length > 0 && !cargosSelecionados.has(p.cargo))) return false;
      if (uf && m.uf !== uf) return false;
      // Número eleitoral municipal não consta da base verificada.
      if (numero) return false;
      const nomes = [p.nome,p.nomeEleitoral,p.nomeCompleto??""].join(" ");
      const partidos = [p.partidoAtual,p.partidoEleicao].filter(Boolean).map(v=>normalizar(v!));
      if (nome && !nomeCorresponde(nomes,nome)) return false;
      if (partido && !partidos.includes(partido)) return false;
      return !termo || nomeCorresponde(nomes,termo) || partidos.includes(termo);
    }).map(p=>resumoMunicipal(m,p))) : [];
  // Paginar depois da união, sem atribuir situação eleitoral de 2026 a mandatos municipais.
  const encontrados = [
    ...encontradosEleitorais.map(p=>({tipo:"eleitoral" as const,nome:p.nomeUrna,id:p.id,p})),
    ...encontradosMunicipais.map(p=>({tipo:"municipal" as const,nome:p.nomeUrna,id:p.id,p})),
  ].sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR") || (a.tipo===b.tipo ? a.id.localeCompare(b.id) : a.tipo==="municipal" ? -1 : 1));

  const total =
    encontrados.length;

  const totalPaginas =
    total === 0
      ? 0
      : Math.ceil(
          total / TAMANHO_PAGINA,
        );

  const pagina =
    totalPaginas === 0
      ? 1
      : Math.min(
          paginaSolicitada,
          totalPaginas,
        );

  const inicio =
    (pagina - 1) * TAMANHO_PAGINA;

  const resultados =
    encontrados
      .slice(
        inicio,
        inicio + TAMANHO_PAGINA,
      )
      .map((item) => item.tipo === "municipal" ? item.p : ((candidate)=>({
        id: candidate.id,
        nomeUrna: candidate.nomeUrna,
        nomeCompleto:
          candidate.nomeCompleto,
        numero: candidate.numero,
        cargo: candidate.cargo,
        cargoLabel:
          formatarCargo(
            candidate.cargo,
          ),
        uf: candidate.uf,
        siglaPartido:
          candidate.siglaPartido,
        situacaoEleitoral: situacaoEleitoral2026(candidate),
        pessoaPoliticaId: buscarPessoaPoliticaConfirmadaPorCandidatura(candidate.id),
      }))(item.p));

  return NextResponse.json({
    resultados,
    total,
    pagina,
    totalPaginas,
    ...(avisoConsulta?{aviso:avisoConsulta}:{}),
  });
}
