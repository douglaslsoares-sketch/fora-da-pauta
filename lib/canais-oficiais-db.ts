import type {ObservacaoCanal} from "./canais-oficiais";

export async function registrarVerificacoes(observacoes:ObservacaoCanal[]){
  const {sql}=await import("./interesses/db");
  await sql`CREATE TABLE IF NOT EXISTS public.canais_atendimento_verificacoes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    canal_id text NOT NULL,
    estado text NOT NULL CHECK (estado IN ('falha-observada','resposta-tecnica','inconclusivo')),
    detalhe text NOT NULL,
    fonte text NOT NULL,
    http_status int,
    verificado_em timestamptz NOT NULL
  )`;
  await sql`CREATE INDEX IF NOT EXISTS canais_atendimento_verificacoes_canal_data ON public.canais_atendimento_verificacoes (canal_id, verificado_em DESC)`;
  await sql.begin(async tx=>{
    for(const o of observacoes){
      await tx`INSERT INTO public.canais_atendimento_verificacoes (canal_id,estado,detalhe,fonte,http_status,verificado_em)
        VALUES (${o.canalId},${o.estado},${o.detalhe},${o.fonte},${o.httpStatus??null},${o.verificadoEm}::timestamptz)`;
    }
  });
}
export async function lerHistoricoCanal(id:string):Promise<{observacoes:ObservacaoCanal[];disponivel:boolean}>{
  if(!process.env.DATABASE_URL)return {observacoes:[],disponivel:false};
  try{
    const {sql}=await import("./interesses/db");
    const rows=await sql<{canal_id:string;estado:ObservacaoCanal["estado"];detalhe:string;fonte:string;http_status:number|null;verificado_em:Date|string}[]>`SELECT canal_id,estado,detalhe,fonte,http_status,verificado_em FROM public.canais_atendimento_verificacoes WHERE canal_id=${id} ORDER BY verificado_em DESC LIMIT 30`;
    return {disponivel:true,observacoes:rows.map(r=>({canalId:r.canal_id,estado:r.estado,metodo:"http",detalhe:r.detalhe,fonte:r.fonte,verificadoEm:(r.verificado_em instanceof Date?r.verificado_em:new Date(r.verificado_em)).toISOString(),...(r.http_status!==null?{httpStatus:r.http_status}:{})}))};
  }catch{return {observacoes:[],disponivel:false};}
}
