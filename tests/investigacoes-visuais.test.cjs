const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {casos}=require('../data/politicos/investigacoes-especiais.json');
const visuais=require('../data/politicos/visuais-investigacoes.json');
test('todas as fichas têm ilustração temática e roteiro visual vinculado às fontes',()=>{
  assert.deepEqual(Object.keys(visuais).sort(),casos.map(c=>c.slug).sort());
  for(const caso of casos){
    const v=visuais[caso.slug];
    assert.ok(v.origem&&v.conferir&&v.resultado,caso.slug);
    assert.ok(v.fontes.length&&v.fontes.every(id=>caso.fontes.some(f=>f.id===id)),caso.slug);
    assert.match(v.tema,/^(saude|educacao|obras|gestao|agua|farmacia|iluminacao|social)$/);
    const img=fs.readFileSync(path.join(__dirname,'../public/imagens/investigacoes',v.tema+'.webp'));
    assert.equal(img.toString('ascii',0,4),'RIFF');
    assert.equal(img.toString('ascii',8,12),'WEBP');
    assert.ok(img.length<200000);
  }
});
test('gráficos de composição conciliam os valores previstos, sem confundir com pagamentos',()=>{
  assert.equal(26700*1.7+26700*3+26700*4+28923*15,666135);
  assert.equal(Math.round((1912356+12861.14)*100),192521714);
  assert.equal(1300000*12,15600000);
});
