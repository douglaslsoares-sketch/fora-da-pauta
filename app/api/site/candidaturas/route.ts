import { NextRequest, NextResponse } from "next/server";
import { candidaturas } from "@/data/eleicoes/candidaturas";
import { formatarCargo } from "@/lib/eleicoes/formatar-cargo";
import { situacaoEleitoral2026 } from "@/lib/eleicoes/acompanhamento-politico";
import { buscarMunicipal, idsMunicipais, resumoMunicipal } from "@/lib/politicos/municipais";
export async function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get("ids") || "").split(",").filter(id => /^\d{8,20}$/.test(id) || idsMunicipais.has(id)).slice(0,100);
  const procurados = new Set(ids);
  const pessoas = candidaturas.filter(p => procurados.has(p.id)).map(p => ({
    id: p.id,
    nomeUrna: p.nomeUrna,
    cargoLabel: formatarCargo(p.cargo),
    siglaPartido: p.siglaPartido,
    uf: p.uf,
    situacaoEleitoral: situacaoEleitoral2026(p),
  }));
  const municipais = [...procurados].flatMap(id=>{const r=buscarMunicipal(id);return r?[resumoMunicipal(r.municipio,r.pessoa)]:[];});
  return NextResponse.json({ pessoas: [...pessoas, ...municipais] }, { headers: { "Cache-Control": "no-store" } });
}
