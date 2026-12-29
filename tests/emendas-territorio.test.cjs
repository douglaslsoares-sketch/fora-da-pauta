const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'../public/dados/politicos/emendas-territorio');
const resumo=require('../data/eleicoes/gerado/resumo-emendas-territorio.json');
const londrina=require('../data/eleicoes/gerado/emendas-londrina.json');
const ler=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const ufs={RO:'11',AC:'12',AM:'13',RR:'14',PA:'15',AP:'16',TO:'17',MA:'21',PI:'22',CE:'23',RN:'24',PB:'25',PE:'26',AL:'27',SE:'28',BA:'29',MG:'31',ES:'32',RJ:'33',SP:'35',PR:'41',SC:'42',RS:'43',MS:'50',MT:'51',GO:'52',DF:'53'};

test('27 UFs, códigos IBGE únicos, contagens imutáveis e lacunas explícitas',()=>{
  assert.equal(resumo.estados.length,27);
  const municipios=new Set();
  let linhas=0,com=0;
  for(const e of resumo.estados){
    const s=ler(e.uf+'.json');
    assert.equal(s.uf,e.uf);
    assert.equal(s.fonteCGU,resumo.fonteCGU.sha256);
    assert.equal(s.municipios.length,e.municipios);
    let parcial=0,comParcial=0;
    for(const c of s.municipios){
      const [id,nome,emendas,q,sem,primeiro,ultimo,emp,liq,pago,restos,conflitos]=c;
      assert(/^\d{7}$/.test(id)&&id.startsWith(ufs[e.uf])&&nome);
      assert(!municipios.has(id)); municipios.add(id);
      assert(Number.isInteger(emendas)&&emendas>=0&&emendas<=q);
      assert(Number.isInteger(sem)&&sem>=0&&Number.isInteger(conflitos)&&conflitos>=0);
      assert([emp,liq,pago,restos].every(x=>x===null||Number.isSafeInteger(x)));
      if(q===0){assert.equal(emendas,0);assert.deepEqual(c.slice(5,11),Array(6).fill(null));}
      else{assert(Number.isInteger(primeiro)&&Number.isInteger(ultimo)&&primeiro<=ultimo);comParcial++;}
      parcial+=q;
    }
    assert.equal(parcial,e.linhas);assert.equal(comParcial,e.comRegistros);
    linhas+=parcial;com+=comParcial;
  }
  assert.equal(municipios.size,resumo.municipios);
  assert.equal(linhas,resumo.linhasValidas);
  assert.equal(com,resumo.municipiosComRegistros);
  const {totalLidas,...descontos}=resumo.exclusoes;
  assert.equal(linhas+Object.values(descontos).reduce((a,b)=>a+b,0),totalLidas);
});
test('cada piloto reproduz os valores e códigos do índice de seu município',()=>{
  assert.equal(resumo.pilotos.length,6);
  for(const p of resumo.pilotos){
    const d=ler('detalhes/'+p.ibge+'.json');
    const c=ler(p.uf+'.json').municipios.find(c=>c[0]===p.ibge);
    assert(c&&d.ibge===p.ibge&&d.uf===p.uf);
    assert.equal(d.fonteCGU,resumo.fonteCGU.sha256);
    assert.equal(d.registros.length,c[3]);
    assert.equal(new Set(d.registros.map(r=>r.codigo)).size,c[2]);
    assert(d.registros.every(r=>/^\d{12}$/.test(r.codigo)&&String(r.ano)===r.codigo.slice(0,4)&&r.valores.length===4&&r.valores.every(x=>x===null||Number.isSafeInteger(x))));
    const somas=[0,1,2,3].map(i=>!d.registros.length||d.registros.some(r=>r.valores[i]===null)?null:d.registros.reduce((a,r)=>a+r.valores[i],0));
    assert.deepEqual(somas,c.slice(7,11));
  }
});
test('Londrina coincide com o piloto detalhado quando a versão CGU coincide',()=>{
  if(resumo.fonteCGU.sha256!==londrina.fonte.sha256)return;
  const c=ler('PR.json').municipios.find(x=>x[0]===londrina.ibge);
  assert.equal(c[3],londrina.registros.length);
  assert.equal(c[2],new Set(londrina.registros.map(x=>x.codigo)).size);
  assert.equal(c[4],londrina.linhasSemCodigoValido);
  for(const [i,k] of ['empenhado','liquidado','pago','restosPagos'].entries()){
    const valores=londrina.registros.map(r=>r[k]);
    const v=valores.includes(null)?null:valores.reduce((a,b)=>a+b,0);
    assert.equal(c[7+i],v);
  }
});
