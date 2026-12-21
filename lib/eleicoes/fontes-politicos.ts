export const plataformas = ["Instagram","Facebook","YouTube","TikTok","X","Site oficial","Página institucional"] as const;
export type Plataforma = typeof plataformas[number];
export const classesFonte=["Não definida","Principal","Secundário","Campanha","Institucional","Histórico ou inativo"] as const;
export type ClasseFonte=typeof classesFonte[number];
export const paginaTSE="https://dadosabertos.tse.jus.br/dataset/candidatos-2026/resource/7c480cbf-7415-4237-8db7-8c8167542da9";
export type FontePolitico = {
  classe:ClasseFonte; origem_tse:string|null;
  id:string; plataforma:Plataforma; url:string; estado:"pendente"|"confirmada"|"arquivada";
  evidencia:string|null; nota:string|null; confirmada_em:string|null; preparar:boolean; versao:number;
};

const dominios:Record<string,string>={
  "instagram.com":"Instagram","facebook.com":"Facebook","youtube.com":"YouTube",
  "tiktok.com":"TikTok","x.com":"X","twitter.com":"X"
};

export function endereco(valor:unknown, plataforma?:Plataforma):string|null {
  if(typeof valor!=="string"||valor.length>1800||!/^https:\/\//i.test(valor.trim())||/[\\\s]/.test(valor.trim()))return null;
  let u:URL;
  try { u=new URL(valor.trim()); } catch { return null; }
  const host=u.hostname.replace(/^(?:www|m)\./,"");
  if(u.port||u.username||u.password||!host.includes(".")||!/[.][a-z]{2,}$/i.test(host)||
    /\.(?:local|lan|internal|localhost|test|invalid|home|onion)$/.test(host))return null;
  u.hash="";
  for(const nome of Array.from(u.searchParams.keys())){
    if(/^(utm_|fbclid$|gclid$|igsh$|si$)/i.test(nome))u.searchParams.delete(nome);
  }
  if(!plataforma)return u.href.length<=1800?u.href:null;
  const tipo=dominios[host];
  if(plataforma==="Site oficial"||plataforma==="Página institucional"){
    if(tipo||Object.keys(dominios).some(d=>host.endsWith("."+d))||host==="youtu.be")return null;
    return u.href.length<=1800?u.href:null;
  }
  if(tipo!==plataforma)return null;
  const caminho=u.pathname.replace(/\/$/,"");
  const nome=caminho.slice(1);
  if(plataforma==="Facebook"&&caminho==="/profile.php"){
    const id=u.searchParams.get("id");
    return u.searchParams.getAll("id").length===1&&id&&/^\d{1,24}$/.test(id)?"https://facebook.com/profile.php?id="+id:null;
  }
  // Não descarte parâmetros de uma foto, publicação ou redirecionamento
  // transformando destinos distintos no mesmo suposto perfil.
  if(plataforma==="Facebook"&&(/\.php$/i.test(nome)||/^(?:photo|photos|posts|permalink|video|story|dialog|plugins|help|recover|people|public)$/i.test(nome)))return null;
  if(plataforma==="YouTube"){
    if(!/^\/(?:@[\p{L}\d_.-]+|channel\/[\w-]+|(?:c|user)\/[\w.-]+)$/u.test(caminho))return null;
    return "https://youtube.com"+(nome.startsWith("@")?caminho.toLowerCase():caminho);
  }
  if(plataforma==="TikTok"){
    if(!/^@[\w.]{1,32}$/.test(nome))return null;
  }else{
    if(!/^[\w.]{1,64}$/.test(nome)||/^(?:home|i|share|sharer|explore|search|reel|reels|p|watch|login|settings|profile.php|groups|stories|intent|messages|notifications|hashtag|accounts|pages|events|videos|marketplace)$/i.test(nome))return null;
    if(plataforma==="X"&&!/^\w{1,15}$/.test(nome))return null;
    if(plataforma==="Instagram"&&nome.length>30)return null;
  }
  return "https://"+(plataforma==="X"?"x.com":host)+"/"+nome.toLowerCase();
}

export function validarFonte(d:Record<string,unknown>){
  if(d.acao==="descobrir")return {acao:"descobrir" as const};
  if(d.acao==="cadastrar"){
    const plataforma=plataformas.find(p=>p===d.plataforma);
    if(!plataforma)return null;
    const url=endereco(d.url,plataforma);
    return url?{acao:"cadastrar" as const,plataforma,url,tse:d.tse===true}:null;
  }
  if(typeof d.id!=="string"||!/^\d{1,18}$/.test(d.id)||typeof d.versao!=="number"||!Number.isSafeInteger(d.versao)||d.versao<1)return null;
  const chave={id:d.id,versao:d.versao};
  if(d.acao==="classificar"){
    const classe=classesFonte.find(c=>c===d.classe);
    return classe?{...chave,acao:"classificar" as const,classe}:null;
  }
  if(d.acao==="arquivar"||d.acao==="reabrir")return {...chave,acao:d.acao as "arquivar"|"reabrir"};
  if(d.acao!=="confirmar"||d.conferido!==true||typeof d.preparar!=="boolean")return null;
  const evidencia=endereco(d.evidencia);
  const nota=typeof d.nota==="string"?d.nota.trim():"";
  if(!evidencia||nota.length<10||nota.length>600||nota.includes("\0"))return null;
  return {...chave,acao:"confirmar" as const,evidencia,nota,preparar:d.preparar};
}
