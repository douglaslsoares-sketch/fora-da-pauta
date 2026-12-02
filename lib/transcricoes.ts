export type Trecho={segundos:number;texto:string};
export function identificarVideo(valor:string){
const s=valor.trim();
if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
const u=new URL(s.includes("://")?s:"https://"+s);
if(!["http:","https:"].includes(u.protocol)||u.username||u.password||u.port)throw Error("Link inválido.");
const p=u.pathname.split("/").filter(Boolean);
const id=u.hostname==="youtu.be"?p[0]:["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com"].includes(u.hostname)?p[0]==="watch"?u.searchParams.get("v"):["live","shorts","embed"].includes(p[0])?p[1]:null:null;
if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id))throw Error("Cole um link válido de vídeo do YouTube.");
return id;
}
export function horario(segundos:number){const n=Math.max(0,Math.floor(segundos));return [Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>String(x).padStart(2,"0")).join(":");}
export function limparTexto(s:string){return s.replace(/\s+/g," ").trim();}
export function formatar(trechos:Trecho[]){
return {texto:trechos.map(t=>t.texto).join(" "),comTempos:trechos.map(t=>"["+horario(t.segundos)+"] "+t.texto).join("\n")};
}
export function importarTexto(valor:string){
const trechos:Trecho[]=[];
let atual:Trecho|null=null;
let semTempo="";
for(const linha of valor.split(/\r?\n/)){
const s=linha.trim();if(!s)continue;
const m=s.match(/^\[?(\d{1,3}:\d{2}(?::\d{2})?)\]?\s*(.*)$/);
if(m){const t=m[1].split(":").map(Number).reduce((a,b)=>a*60+b,0);atual={segundos:t,texto:m[2]};trechos.push(atual);}
else if(atual)atual.texto+=(atual.texto?" ":"")+s;
else semTempo+=(semTempo?" ":"")+s;
}
const validos=trechos.filter(t=>t.texto.trim()).map(t=>({...t,texto:limparTexto(t.texto)}));
if(validos.length){const f=formatar(validos);return {texto:[semTempo,f.texto].filter(Boolean).join(" "),comTempos:[semTempo,f.comTempos].filter(Boolean).join("\n")};}
return {texto:limparTexto(valor),comTempos:""};
}
