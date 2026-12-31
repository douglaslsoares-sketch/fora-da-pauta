const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto");
const manifest=require("../data/politicos/sih-producao.json");
const dir="public/dados/politicos/producao-hospitalar";
const add=(a,b)=>{for(let i=0;i<3;i++){a[i]+=b[i];assert.ok(Number.isSafeInteger(a[i]));}};
test("27 UFs, hashes, esquema agregado, cobertura e reconciliação nacional e mensal",()=>{
 assert.equal(manifest.ano,2025);assert.equal(Object.keys(manifest.arquivos).length,27);
 const national=[0,0,0],months=Array.from({length:12},()=>[0,0,0]),codes=new Set(),locations=new Map();
 let cities=0,providers=0,santa=false;
 for(const [uf,meta] of Object.entries(manifest.arquivos)){
  const b=fs.readFileSync(dir+"/"+uf+".json");assert.equal(b.length,meta.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),meta.sha256);
  const pack=JSON.parse(b);assert.deepEqual(Object.keys(pack).sort(),["ano","municipios","schema","uf"]);assert.equal(pack.schema,1);assert.equal(pack.uf,uf);assert.equal(pack.ano,2025);assert.equal(pack.municipios.length,meta.municipios);
  let np=0;const total=[0,0,0],seen=new Set();
  for(const city of pack.municipios){
   assert.deepEqual(Object.keys(city).sort(),["ibge","nome","prestadores"]);assert.match(city.ibge,/^\d{7}$/);assert.ok(!seen.has(city.ibge)&&city.nome&&city.prestadores.length);seen.add(city.ibge);cities++;
   const cnes=new Set();
   for(const p of city.prestadores){
    assert.deepEqual(Object.keys(p).sort(),["cnes","meses","multiplosLocais","nome","variantes"]);assert.match(p.cnes,/^\d{7}$/);assert.ok(!cnes.has(p.cnes)&&p.nome&&p.meses.length);cnes.add(p.cnes);codes.add(p.cnes);np++;
    if(!locations.has(p.cnes))locations.set(p.cnes,[]);locations.get(p.cnes).push({uf,ibge:city.ibge,multi:p.multiplosLocais});
    const mseen=new Set();
    for(const m of p.meses){assert.equal(m.length,4);assert.ok(m.every(Number.isSafeInteger));assert.ok(m[0]>=1&&m[0]<=12&&!mseen.has(m[0])&&m[3]>0);mseen.add(m[0]);add(total,m.slice(1));add(months[m[0]-1],m.slice(1));}
    if(uf==="PR"&&city.ibge==="4113700"&&p.cnes==="2580055"){santa=true;assert.equal(p.nome,"ISCAL");assert.ok(p.meses.length>0);}
   }
  }
  assert.equal(np,meta.prestadores);providers+=np;assert.deepEqual(total,meta.totais);add(national,total);
 }
 assert.equal(cities,manifest.municipios);assert.equal(providers,manifest.prestadoresLocal);assert.equal(codes.size,manifest.cnesDistintos);assert.ok(santa);
 assert.equal([...locations.values()].filter(v=>v.length>1).length,manifest.cnesMultiplosLocais);
 for(const loc of locations.values())for(const l of loc)assert.equal(l.multi,loc.length>1);
 assert.deepEqual(national,manifest.totaisPublicados);assert.equal(manifest.totaisFonte[2],manifest.totaisPublicados[2]+manifest.totaisExcluidos[2]);add(national,manifest.totaisExcluidos);assert.deepEqual(national,manifest.totaisFonte);
 for(let m=1;m<=12;m++){add(months[m-1],manifest.exclusoesMes[m]);assert.deepEqual(months[m-1],manifest.meses[m]);}
});
