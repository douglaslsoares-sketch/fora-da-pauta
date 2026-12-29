const assert = require("node:assert/strict");
const test = require("node:test");
const { rotuloData, dataParaOrdenacao } = require("../lib/eleicoes/data-cronologia.ts");
const { fontesOficiaisVerificadas } = require("../data/eleicoes/fontes-oficiais-verificadas.ts");
const fs = require("node:fs");
const path = require("node:path");

test("datas parciais e ISO: não inventa dia ou mês", () => {
  for (const [entrada, esperado] of [
    ["2022", "2022"], ["2022-00-00", "2022"], ["2026-05-00", "05/2026"], ["2026-05", "05/2026"],
    ["2026-05-13T12:34:56Z", "13/05/2026"], ["2024-02-29", "29/02/2024"],
    ["2023-02-29", "02/2023"], ["0000-00-00", "Data não informada"], ["", "Data não informada"],
    ["2019 a 2022", "2019 a 2022"]
  ]) assert.equal(rotuloData(entrada), esperado);
  assert.equal(dataParaOrdenacao("2026-05-13T12:34:56Z"), "2026-05-13");
  assert.equal(dataParaOrdenacao("2022"), "2022-00-00");
  assert.equal(dataParaOrdenacao("2019 a 2022"), "2022-00-00");
});

test("fontes individuais exigem ID, nome completo e UF correspondentes", () => {
  const pessoas = [
    { id: "280002542548", nomeCompleto: "Luiz Inácio Lula da Silva", uf: "BR" },
    { id: "160002540833", nomeCompleto: "Sergio Fernando Moro", uf: "PR" },
    { id: "160002532855", nomeCompleto: "Luisa Canziani dos Santos Silveira", uf: "PR" }
  ];
  for (const p of pessoas) {
    const perfil = fontesOficiaisVerificadas(p);
    assert.ok(perfil);
    assert.ok(perfil.dossie.eventos.length >= 4);
    assert.ok(perfil.dossie.eventos.every(e => e.fontes.length && e.fontes.every(f => f.url.startsWith("https://"))));
    assert.match(perfil.contatoUrl, /^https:\/\//);
    assert.equal(fontesOficiaisVerificadas({...p, id: "000"}), undefined);
    assert.equal(fontesOficiaisVerificadas({...p, nomeCompleto: "Homônimo"}), undefined);
    assert.equal(fontesOficiaisVerificadas({...p, uf: "SC"}), undefined);
  }
});
test("rascunho não usa rede e a API de recados continua rejeitando destino político", () => {
  const read = name => fs.readFileSync(path.join(__dirname,"..",name),"utf8");
  const rascunho = read("components/RecadoPoliticoRascunho.tsx");
  assert.match(rascunho, /navigator\.clipboard\.writeText/);
  assert.doesNotMatch(rascunho, /\bfetch\s*\(|localStorage|sessionStorage/);
  assert.match(read("app/api/recados/route.ts"), /destino !== "projeto" && destino !== "comunidade"/);
  assert.match(read("components/CandidateFollowLiveSearch.tsx"), /Candidatura a \{politico\.cargoLabel\}/);
  assert.match(read("app/politicos/historico/[id]/page.tsx"), /\{m\.rotulo\}/);
});
