import { NextResponse } from "next/server";
import { consultarGdelt,FalhaGdelt } from "@/lib/eleicoes/gdelt-politicos-modelo";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=25;
export async function GET(){
  if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="politicos-varredura-gratuita-gdelt")return NextResponse.json({erro:"Indisponível."},{status:404});
  try{
    const artigos=await consultarGdelt([{id:"teste",nomePublico:"Adriana Ventura",nomeCompleto:"Adriana Miguel Ventura"}]);
    return NextResponse.json({estado:"consultada",artigos:artigos.length,amostra:artigos.slice(0,3)});
  }catch(erro){return NextResponse.json({estado:erro instanceof FalhaGdelt?erro.motivo:"erro"},{status:502});}
}
