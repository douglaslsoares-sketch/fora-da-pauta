import {ImageResponse} from "next/og";
import {buscarContraponto} from "@/lib/contrapontoPublicacao";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const p=await buscarContraponto(id);
 if(!p)return new Response("Não encontrado",{status:404,headers:{"Cache-Control":"no-store"}});
 const titulo=p.titulo.replace(/\s+/g," ").trim();
 const tamanho=titulo.length<=60?66:titulo.length<=100?52:titulo.length<=150?42:32;
 const texto=titulo.length>220?titulo.slice(0,217).replace(/\s+\S*$/,"")+"…":titulo;
 return new ImageResponse(
 <div style={{display:"flex",width:"100%",height:"100%",background:"#0C192B",color:"#FFFFFF",flexDirection:"column",alignItems:"center",justifyContent:"space-between",padding:"42px 90px",fontFamily:"sans-serif"}}>
  <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
   <div style={{display:"flex",fontSize:64,fontWeight:800,letterSpacing:-2}}>Mentira<span style={{color:"#EF4444"}}>!</span></div>
   <div style={{fontSize:27}}>Aqui a mentira não se cria.</div>
  </div>
  <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",width:"100%",flex:1,borderTop:"1px solid #475569",marginTop:20,padding:"15px 20px",gap:16}}>
   <div style={{display:"flex",fontSize:tamanho,fontWeight:800,textAlign:"center",lineHeight:1.12,maxWidth:980,overflowWrap:"break-word"}}>{texto}</div>
   <div style={{fontSize:28,color:"#F4C64D",textAlign:"center"}}>Conheça os fatos. Consulte as fontes.</div>
  </div>
  <div style={{display:"flex",fontSize:37,fontWeight:800,letterSpacing:-1}}>ForaDaPauta<span style={{color:"#F4C64D"}}>.org</span></div>
 </div>,{width:1200,height:630,headers:{"Cache-Control":"public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600","X-Content-Type-Options":"nosniff"}});
}
