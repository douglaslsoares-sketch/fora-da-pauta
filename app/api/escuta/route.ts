import {NextResponse} from "next/server";
import {sql} from "@/lib/interesses/db";
import {prepararEscuta,origemEscuta} from "@/lib/escuta";
import {consumeRateLimit} from "@/lib/rateLimit";
import {randomUUID} from "node:crypto";
export const runtime="nodejs";
const json=(data:unknown,status:number)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 try{
  if(request.headers.get("origin")!==new URL(request.url).origin)return json({erro:"Origem não permitida."},403);
  if(Number(request.headers.get("content-length")||0)>12000)return json({erro:"Mensagem muito grande."},413);
  const body=await request.text();if(body.length>12000)return json({erro:"Mensagem muito grande."},413);
  const dados=JSON.parse(body);
  const texto=typeof dados?.texto==="string"?dados.texto.trim():"";
  if(!texto||texto.length>2000||texto.includes("\u0000"))return json({erro:"Escreva uma mensagem de até 2.000 caracteres."},400);
  const limite=await consumeRateLimit({request,scope:"escuta:enviar",limit:5,windowSeconds:3600});
  if(!limite.allowed)return json({erro:"Muitas mensagens. Tente novamente mais tarde."},429);
  await prepararEscuta();
  const id=randomUUID();
  await sql`INSERT INTO public.espaco_escuta(id,texto,origem) VALUES(${id}::uuid,${texto},${origemEscuta(dados.origem)})`;
  return json({ok:true,protocolo:id},201);
 }catch{return json({erro:"Não foi possível enviar. Tente novamente."},503);}
}
