// A chave de ordenação nunca deve ser exibida ao visitante.
const ISO = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?(?:T\d{2}:\d{2}[^\s]*)?$/;
export function dataParaOrdenacao(texto: string): string {
  const datas = texto.match(/\b\d{4}(?:-\d{2}(?:-\d{2})?)?/g) ?? [];
  return datas.map(item => {
    const [ano, mes = "00", dia = "00"] = item.split("-");
    return [ano, mes, dia].join("-");
  }).sort().at(-1) ?? "0000-00-00";
}
export function rotuloData(texto: string): string {
  const limpo = texto.trim();
  if (!limpo) return "Data não informada";
  const m = ISO.exec(limpo);
  if (!m) return limpo;
  const [, ano, mes, dia] = m;
  if (+ano < 1) return "Data não informada";
  if (!mes || +mes < 1 || +mes > 12) return ano;
  if (!dia || +dia < 1 || +dia > 31) return `${mes}/${ano}`;
  const data = new Date(`${ano}-${mes}-${dia}T00:00:00Z`);
  if (!Number.isFinite(data.getTime()) || data.getUTCDate() !== +dia) return `${mes}/${ano}`;
  return `${dia}/${mes}/${ano}`;
}
