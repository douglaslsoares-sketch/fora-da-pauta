import {NextResponse} from "next/server";
import {unstable_cache} from "next/cache";
import {obterCanal,historicoCanal} from "@/lib/canais-oficiais";
import {verificarCanal} from "@/lib/canais-oficiais-verificacao";
import {lerHistoricoCanal} from "@/lib/canais-oficiais-db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=20;
const verificarEmCache=unstable_cache((id:string)=>verificarCanal(id),["canais-atendimento-verificacao-v1"],{revalidate:600});
export async function GET(request:Request){
  const id=new URL(request.url).searchParams.get("id")??"";
  const canal=obterCanal(id);
  if(!canal)return NextResponse.json({erro:"Canal não cadastrado."},{status:404});
  const [tecnica,registros]=await Promise.all([verificarEmCache(canal.id),lerHistoricoCanal(canal.id)]);
  return NextResponse.json({id:canal.id,historico:historicoCanal(canal.id,[...(tecnica?[tecnica]:[]),...registros.observacoes]),historicoTecnicoDisponivel:registros.disponivel},{
    headers:{"Cache-Control":"public, max-age=0, s-maxage=600, stale-while-revalidate=60"}
  });
}
