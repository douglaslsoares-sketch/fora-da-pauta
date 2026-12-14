// CSV interno: formato estável para troca de registros, não formatos nativos das redes.
export const colunas = ["data_coleta","inicio","fim","rede","publicacao","visualizacoes","impressoes","interacoes","seguidores","cliques","tempo_medio","conclusao","observacao"] as const;

export function lerCsv(texto:string): string[][] {
  const t=texto.replace(/^\uFEFF/,"");
  const cab=t.split(/\r?\n/,1)[0];
  const sep=cab.includes(";")?";":",";
  const linhas:string[][]=[];
  let linha:string[]=[], campo="", aspas=false, fechado=false;
  function campoFim(){linha.push(campo);campo="";fechado=false;}
  function linhaFim(){campoFim();if(linha.some(v=>v.trim()!==""))linhas.push(linha);linha=[];}
  for(let i=0;i<t.length;i++){
    const c=t[i];
    if(aspas){
      if(c==='"'){if(t[i+1]==='"'){campo+='"';i++;}else{aspas=false;fechado=true;}}
      else campo+=c;
    }else if(c===sep){campoFim();}
    else if(c==="\r"||c==="\n"){if(c==="\r"&&t[i+1]==="\n")i++;linhaFim();}
    else if(c==='"'&&!campo&&!fechado){aspas=true;}
    else if(fechado||c==='"'){throw new Error("Aspas inválidas no CSV.");}
    else campo+=c;
  }
  if(aspas)throw new Error("Campo entre aspas não terminado.");
  linhaFim();
  if(!linhas.length||linhas[0].length!==colunas.length||!colunas.every((c,i)=>linhas[0][i].trim()===c))throw new Error("Cabeçalho diferente do modelo. Baixe o modelo CSV.");
  const dados=linhas.slice(1);
  if(!dados.length||dados.length>200)throw new Error("Use de 1 a 200 registros por arquivo.");
  if(dados.some(l=>l.length!==colunas.length))throw new Error("Número de colunas inválido.");
  return dados;
}
export function gerarCsv(rows:Record<string,unknown>[]):string {
  const escapar=(v:unknown,c:string)=>{
    let s=String(v??"");
    // Evita execução de fórmulas ao abrir textos em planilhas.
    if((c==="publicacao"||c==="observacao")&&/^[\s]*[=+\-@]|^[\t\r\n]/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  };
  return "\uFEFF"+colunas.join(";")+"\r\n"+rows.map(r=>colunas.map(c=>escapar(r[c],c)).join(";")).join("\r\n")+"\r\n";
}
