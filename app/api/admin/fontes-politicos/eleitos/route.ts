import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { QUESTIONS_ADMIN_COOKIE, verifyQuestionsAdminSessionToken } from "@/lib/questionsAdminAuth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { candidaturasPorId, idsEleitosEm2026 } from "@/lib/eleicoes/acompanhamento-politico";
import { eleitos2026 } from "@/data/eleicoes/eleitos";
import { buscarPessoaPoliticaConfirmadaPorCandidatura } from "@/lib/eleicoes/identidade-politica";
import { descobrir } from "@/lib/eleicoes/redes-tse";

export const maxDuration=60;
export const runtime="nodejs";
const json=(dados:object,status=200)=>Response.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});
type Registro={candidatura_id:string;url:string;estado:string};
type Novo={id:string;pessoa:string|null;plataforma:string;url:string};

export async function POST(req:Request){
  const token=(await cookies()).get(QUESTIONS_ADMIN_COOKIE)?.value;
  if(!await verifyQuestionsAdminSessionToken(token))return json({erro:"Não autorizado."},401);
  if(process.env.VERCEL_ENV!=="production")return json({erro:"Disponível apenas em produção."},403);
  if(req.headers.get("origin")!==new URL(req.url).origin)return json({erro:"Origem inválida."},403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return json({erro:"Formato inválido."},415);
  const texto=await req.text();
  let pedido;
  try{pedido=texto.length<300?JSON.parse(texto):null;}catch{pedido=null;}
  if(pedido?.acao!=="consultar"&&pedido?.acao!=="importar")return json({erro:"Pedido inválido."},400);
  try{
    const limite=await consumeRateLimit({request:req,scope:"admin:redes-eleitos",limit:30,windowSeconds:3600});
    if(!limite.allowed)return json({erro:"Limite de consultas atingido. Tente mais tarde."},429);
    const ids=Array.from(idsEleitosEm2026).sort();
    if(!ids.length)return json({erro:"A lista de eleitos está vazia."},503);
    const eleitos=new Map(eleitos2026.map(e=>[e.id,e] as const));
    const semFicha=ids.filter(id=>!candidaturasPorId.has(id)).length;
    // descobrir compartilha a mesma leitura em memória do arquivo nacional.
    const bases=await Promise.all(ids.map(id=>descobrir(id))).catch(()=>null);
    if(!bases||bases.some(b=>b.consultadoEm!==bases[0].consultadoEm))
      return json({erro:"Não foi possível consultar a base do TSE. Tente novamente."},503);
    const consultadoEm=bases[0].consultadoEm;
    const {sql}=await import("@/lib/interesses/db");
    const registros=await sql<Registro[]>`SELECT candidatura_id,url,estado FROM public.politicos_fontes_oficiais`;
    const cadastrados=new Map<string,Registro[]>();
    for(const f of registros)cadastrados.set(f.url,[...(cadastrados.get(f.url)??[]),f]);
    const freq=new Map<string,number>();
    for(const b of bases)for(const p of b.perfis)freq.set(p.url,(freq.get(p.url)??0)+1);
    const redes=["Instagram","Facebook","YouTube","TikTok","X"].map(plataforma=>({
      plataforma,eleitos:0,novos:0,existentes:0,arquivados:0,conflitos:0,semFicha:0
    }));
    const novos:Novo[]=[];
    const pendencias:{nome:string;id:string;uf:string;motivo:string}[]=[];
    let comPerfil=0;
    bases.forEach(({perfis,outros},i)=>{
      const id=ids[i],ficha=candidaturasPorId.get(id),c=ficha??eleitos.get(id);
      const motivos=new Set<string>(),vistas=new Set<string>();
      if(!ficha)motivos.add("Sem ficha de candidatura · cadastro automático bloqueado");
      if(perfis.length)comPerfil++;
      else motivos.add("Sem perfil reconhecido no TSE");
      if(outros)motivos.add("Endereço sem suporte");
      for(const {url,plataforma} of perfis){
        const rede=redes.find(r=>r.plataforma===plataforma)!;
        if(!vistas.has(plataforma)){rede.eleitos++;vistas.add(plataforma);}
        const lista=cadastrados.get(url)??[];
        const ativa=lista.find(f=>f.estado!=="arquivada");
        if(!ficha){
          // O endereço ainda participa da detecção de conflitos nas demais fichas.
          rede.semFicha++;
        }else if((freq.get(url)??0)>1||(ativa&&ativa.candidatura_id!==id)){
          rede.conflitos++;motivos.add(plataforma+" com endereço compartilhado ou vinculado a outra ficha");
        }else if(ativa)rede.existentes++;
        else if(lista.some(f=>f.candidatura_id===id)){
          rede.arquivados++;motivos.add(plataforma+" arquivado");
        }else{
          rede.novos++;
          novos.push({id,pessoa:buscarPessoaPoliticaConfirmadaPorCandidatura(id),url,plataforma});
        }
      }
      if(motivos.size)pendencias.push({id,nome:c?.nomeUrna??"Eleito sem identificação",uf:c?.uf??"—",motivo:[...motivos].join(" · ")});
    });
    const versao=createHash("sha256").update(JSON.stringify(novos)).digest("hex");
    const relatorio={total:ids.length,semFicha,comPerfil,redes,pendencias,consultadoEm,quantidade:novos.length,versao};
    if(pedido.acao==="consultar")return json(relatorio);
    if(versao!==pedido.versao||!novos.length)return json({erro:"A lista mudou ou está vazia. Consulte novamente antes de importar."},409);
    // Uma única instrução atômica. O índice exclusivo protege contra gravações simultâneas.
    const salvos=await sql`INSERT INTO public.politicos_fontes_oficiais
      (candidatura_id,pessoa_id,plataforma,url,origem_tse,estado,preparar)
      SELECT n.id,n.pessoa,n.plataforma,n.url,${consultadoEm}::timestamptz,'pendente',false
      FROM jsonb_to_recordset(${JSON.stringify(novos)}::text::jsonb) AS n(id text,pessoa text,plataforma text,url text)
      WHERE NOT EXISTS (SELECT 1 FROM public.politicos_fontes_oficiais f
        WHERE f.url=n.url AND (f.candidatura_id=n.id OR f.estado<>'arquivada'))
      ON CONFLICT DO NOTHING RETURNING id`;
    return json({...relatorio,salvos:salvos.length});
  }catch{return json({erro:"Não foi possível concluir a operação. Consulte novamente para conferir os cadastros."},503);}
}
