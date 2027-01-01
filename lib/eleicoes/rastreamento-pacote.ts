import resumo from "@/data/eleicoes/gerado/resumo-emendas-territorio.json";
import rastreamento from "@/data/eleicoes/gerado/resumo-rastreamento-nacional.json";

export type Valor = number | null;
export type Linha = {codigo:string;ano:number;tipo:string;autor:string;funcao:string;subfuncao:string;acao:string;programa:string;plano:string;apoiamento:string;valores:Valor[]};
export type Vinculo = {codigo:string;numero:string;objeto:string;valor:Valor;conflito?:boolean};
type Recebimento = {codigo:string;favorecido:string;competencia:string;natureza:string;valor:Valor};
type Parceria = Vinculo & {recebedor:string;situacao:string};
export type GrupoPagamento = {registros:number;valor:Valor};
type Instrumento = {situacao:string;fim:string;repasse:Valor;desembolsado:Valor;saldo:Valor;contrapartidaIngressada:Valor;rendimentos:Valor;global:Valor;pagamentos:{registros:number;conflitos:number;semMovimento:number;fiscais:GrupoPagamento;intermediarios:GrupoPagamento;outros:GrupoPagamento}};
export type Detalhe = {registros:Linha[];convenios:Vinculo[];recebimentos:Recebimento[];parcerias:Parceria[]};
export type Pacote = {uf:string;fonteCGU:string;municipios:Record<string,Detalhe>;instrumentos:Record<string,Instrumento>};
export const manifest = rastreamento.arquivos as Record<string,{sha256:string;bytes:number;municipios:number;linhas:number}>;
export async function carregarPacote(uf:string,signal:AbortSignal):Promise<Pacote>{
  const meta=manifest[uf];
  if(!meta || !globalThis.DecompressionStream || !globalThis.crypto?.subtle)throw Error("Navegador sem suporte à validação");
  const resp=await fetch(`/dados/politicos/rastreamento-nacional/${uf}.b64?v=${meta.sha256}`,{signal});
  if(!resp.ok)throw Error("HTTP");
  const encoded=(await resp.text()).trim();
  if(encoded.length!==meta.bytes)throw Error("Arquivo incompleto");
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",raw))).map(x=>x.toString(16).padStart(2,"0")).join("");
  if(sha!==meta.sha256)throw Error("Integridade divergente");
  const pack=JSON.parse(new TextDecoder().decode(raw)) as Pacote;
  if(pack.uf!==uf || pack.fonteCGU!==resumo.fonteCGU.sha256 || Object.keys(pack.municipios).length!==meta.municipios || Object.values(pack.municipios).reduce((a,x)=>a+x.registros.length,0)!==meta.linhas)throw Error("Versão divergente");
  return pack;
}
