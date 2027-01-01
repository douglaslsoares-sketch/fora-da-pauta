const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {municipios}=require('../data/politicos/municipais-piloto.json');
const base='http://localhost:3100';
const p=municipios[0].pessoas;
const endpoint=(q)=>base+'/api/candidatos/buscar?'+new URLSearchParams(q);
(async()=>{
  // A mesma API retorna o piloto municipal apenas quando o consumidor pede a integração.
  for(const pessoa of p){
    const busca=await fetch(endpoint({q:pessoa.nome,municipais:'1'})).then(r=>r.json());
    const encontrado=busca.resultados.find(r=>r.id===pessoa.id);
    assert.ok(encontrado,'Resultado municipal ausente: '+pessoa.nome);
    assert.equal(encontrado.municipio,'Londrina');
    assert.equal(encontrado.cargo,pessoa.cargo);
    assert.equal(encontrado.numero,null);
    assert.match(encontrado.situacaoEleitoral,/2026/);
  }
  for(const [cargo,total] of [['prefeito',1],['vice-prefeito',1],['vereador',19]]){
    const r=await fetch(endpoint({cargo,uf:'PR',municipais:'1'})).then(r=>r.json());
    assert.equal(r.total,total); assert.ok(r.resultados.every(x=>x.cargo===cargo&&x.municipio==='Londrina'));
  }
  const legado=await fetch(endpoint({cargo:'vereador',uf:'PR'})).then(r=>r.json());
  assert.equal(legado.total,0);
  const legadoFederal=await fetch(endpoint({q:'Lula'})).then(r=>r.json());
  assert.ok(legadoFederal.resultados.some(x=>/^\d+$/.test(x.id)));
  const misto=await fetch(base+'/api/site/candidaturas?ids=londrina-anne-ada,280002542548,londrina-inexistente').then(r=>r.json());
  assert.ok(misto.pessoas.some(x=>x.id==='londrina-anne-ada'&&x.municipio==='Londrina'));
  assert.ok(misto.pessoas.some(x=>x.id==='280002542548'&&!x.municipio));
  assert.ok(!misto.pessoas.some(x=>x.id==='londrina-inexistente'));
  const browser=await chromium.launch({headless:true});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const page=await context.newPage();
    const visible=async loc=>loc.waitFor({state:'visible',timeout:20000});
    await page.goto(base+'/politicos');
    await page.getByLabel('Nome do político',{exact:true}).fill('Anne Ada');
    await visible(page.getByRole('button',{name:/Anne Ada.*Vereador.*Londrina/}));
    await page.getByRole('button',{name:/Anne Ada.*Vereador.*Londrina/}).click();
    await visible(page.getByRole('heading',{name:'Anne Ada',exact:true}));
    await visible(page.getByRole('link',{name:'Conhecer',exact:true}));
    await visible(page.getByRole('link',{name:'Cobrar',exact:true}));
    assert.equal(await page.getByRole('link',{name:'Conhecer',exact:true}).getAttribute('href'),'/politicos/municipais/londrina-anne-ada');
    await page.getByRole('button',{name:'Seguir',exact:true}).click({timeout:20000});
    await visible(page.getByRole('button',{name:'Seguindo',exact:true}));
    // É o backend real, com SQL isolado, não um mock.
    const ids=await page.evaluate(()=>fetch('/api/site/acompanhamentos').then(r=>r.json()));
    assert.ok(ids.ids.includes('londrina-anne-ada'));
    await page.goto(base+'/politicos/acompanhados');
    await visible(page.getByRole('heading',{name:'Anne Ada',exact:true}));
    await visible(page.getByRole('button',{name:'Seguindo',exact:true}));
    assert.equal(await page.getByRole('link',{name:'Cobrar',exact:true}).getAttribute('href'),'/mandar-recado/politico/londrina-anne-ada');
    await page.getByRole('link',{name:'Conhecer',exact:true}).click();
    await visible(page.getByRole('heading',{name:'Atuação legislativa em 2026'}));
    await visible(page.getByRole('button',{name:'Ouvir ficha municipal'}));
    await page.getByRole('link',{name:'Conhecer, seguir ou cobrar este representante'}).click();
    await visible(page.getByRole('button',{name:'Seguindo',exact:true}));
    await page.getByRole('link',{name:'Cobrar',exact:true}).click();
    await visible(page.getByRole('heading',{name:'Prepare seu recado'}));
    assert.equal(await page.getByRole('link',{name:'Consultar perfil oficial de Anne Ada'}).getAttribute('href'),p.find(x=>x.id==='londrina-anne-ada').perfilOficial);
    await page.getByLabel('Seu recado').fill('Solicito informações sobre as propostas registradas.');
    await visible(page.getByRole('button',{name:'Copiar recado'}));
    await page.getByRole('link',{name:'Fechar',exact:true}).click();
    await visible(page.getByRole('button',{name:'Seguindo',exact:true}));
    await page.getByRole('button',{name:'Seguindo',exact:true}).click();
    await visible(page.getByRole('button',{name:'Seguir',exact:true}));
    assert.ok(!(await page.evaluate(()=>fetch('/api/site/acompanhamentos').then(r=>r.json()))).ids.includes('londrina-anne-ada'));
    const invalido=await page.evaluate(()=>fetch('/api/site/acompanhamentos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:'londrina-inexistente'})}).then(r=>r.status));
    assert.equal(invalido,400);
    await page.goto(base+'/politicos/pesquisar');
    await page.getByLabel('Cargo',{exact:true}).selectOption('prefeito');
    await visible(page.getByRole('link',{name:/Tiago Amaral.*Prefeito.*Londrina/}));
    await page.getByRole('link',{name:/Tiago Amaral.*Prefeito.*Londrina/}).click();
    await visible(page.getByRole('heading',{name:'Tiago Amaral',exact:true}));
    await visible(page.getByRole('link',{name:'Conhecer',exact:true}));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
    console.log('Busca unificada: 21 registros, filtros, perfil, áudio, cobrança, seguimento persistido e exclusão; base eleitoral preservada.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
