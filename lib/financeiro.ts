import {sql} from "@/lib/interesses/db";
export const categorias=["Doações","Camisetas","Aporte próprio","Serviços e ferramentas","Domínio","Taxas e impostos","Outras"] as const;
export type Lancamento={id:string;data:string;tipo:"receita"|"despesa";categoria:string;descricao:string;centavos:number;referencia:string;publicado:boolean;anulado:boolean};
export const moeda=(centavos:number)=>(centavos/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export async function prepararFinanceiro(){
 await sql`CREATE TABLE IF NOT EXISTS public.fdp_financeiro (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), data date NOT NULL,
 tipo text NOT NULL CHECK(tipo IN ('receita','despesa')), categoria text NOT NULL,
 descricao text NOT NULL CHECK(length(descricao) BETWEEN 1 AND 160),
 centavos integer NOT NULL CHECK(centavos>0), referencia text NOT NULL DEFAULT '',
 publicado boolean NOT NULL DEFAULT false, anulado boolean NOT NULL DEFAULT false,
 criado_em timestamptz NOT NULL DEFAULT now()
 )`;
}
export async function listarFinanceiro(){
 await prepararFinanceiro();
 return sql<Lancamento[]>`SELECT id::text,data::text,tipo,categoria,descricao,centavos,referencia,publicado,anulado FROM public.fdp_financeiro ORDER BY data DESC,criado_em DESC`;
}
export function centavosValor(valor:string){
 const s=valor.trim().replace(",",".");
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))return null;
 const [inteiro,decimal=""]=s.split(".");
 const n=Number(inteiro)*100+Number(decimal.padEnd(2,"0"));
 return Number.isSafeInteger(n)&&n>0?n:null;
}

export function elegivelPrestacao(r:Pick<Lancamento,"tipo"|"categoria">){
 return r.tipo==="receita"?r.categoria==="Doações":["Serviços e ferramentas","Domínio","Taxas e impostos","Outras"].includes(r.categoria);
}
export type PrestacaoDoacao={id:string;data:string;natureza:"entrada"|"taxa"|"uso";descricao:string;centavos:number};
export async function prepararPrestacaoDoacoes(){
 await prepararFinanceiro();
 await sql`CREATE TABLE IF NOT EXISTS public.fdp_prestacao_doacoes (
 lancamento_id uuid PRIMARY KEY REFERENCES public.fdp_financeiro(id),
 centavos integer NOT NULL CHECK(centavos>0),
 natureza text NOT NULL CHECK(natureza IN ('entrada','taxa','uso')),
 descricao text NOT NULL CHECK(length(descricao) BETWEEN 1 AND 160),
 ativo boolean NOT NULL DEFAULT true,
 atualizado_em timestamptz NOT NULL DEFAULT now()
 )`;
}
async function consultarDoacoesAprovadas(){
 return sql<PrestacaoDoacao[]>`SELECT l.id::text,l.data::text,p.natureza,p.descricao,p.centavos FROM public.fdp_prestacao_doacoes p JOIN public.fdp_financeiro l ON l.id=p.lancamento_id WHERE p.ativo AND NOT l.anulado AND p.centavos<=l.centavos AND ((l.tipo='receita' AND l.categoria='Doações' AND p.natureza='entrada' AND p.centavos=l.centavos) OR (l.tipo='despesa' AND l.categoria IN ('Serviços e ferramentas','Domínio','Taxas e impostos','Outras') AND p.natureza='uso') OR (l.tipo='despesa' AND l.categoria='Taxas e impostos' AND p.natureza='taxa')) ORDER BY l.data DESC,l.id`;
}
export async function financeiroPublico(){
 try{return await consultarDoacoesAprovadas();}
 catch(e){
  if((e as {code?:string})?.code!=="42P01")throw e;
  await prepararPrestacaoDoacoes();
  return consultarDoacoesAprovadas();
 }
}
export function resumoDoacoes(rows:PrestacaoDoacao[]){
 const entrada=rows.filter(r=>r.natureza==="entrada").reduce((s,r)=>s+r.centavos,0);
 const taxas=rows.filter(r=>r.natureza==="taxa").reduce((s,r)=>s+r.centavos,0);
 const uso=rows.filter(r=>r.natureza==="uso").reduce((s,r)=>s+r.centavos,0);
 return {entrada,taxas,liquido:entrada-taxas,uso,saldo:entrada-taxas-uso};
}
export async function previsaoPublica(){
 return sql<{anual:string;pendente:boolean}[]>`SELECT COALESCE(SUM(centavos::bigint * CASE WHEN periodicidade='mensal' THEN 12 ELSE 1 END),0)::text AS anual,COALESCE(bool_or(NOT confirmado),false) AS pendente FROM public.fdp_financeiro_recorrentes WHERE ativo`;
}
