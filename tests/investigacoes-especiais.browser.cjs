const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {casos}=require('../data/politicos/investigacoes-especiais.json');
const base='http://localhost:3100';
const route='/politicos/investigacoes';
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true});
    const go=async path=>{const r=await page.goto(base+path,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200,path);};
    const visible=async locator=>{await locator.waitFor({state:'visible'});};
    const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'excesso de largura');
    await go('/politicos');
    await visible(page.getByRole('link',{name:'Investigações especiais',exact:true}).first());
    await page.getByRole('link',{name:'Investigações especiais',exact:true}).first().click();
    await visible(page.getByRole('heading',{name:'Investigações especiais',exact:true}));
    const uf=page.getByLabel('Estado ou DF',{exact:true}),busca=page.getByLabel('Buscar caso',{exact:true});
    await visible(uf);
    await uf.locator('option').last().waitFor({state:'attached'});
    assert.equal(await uf.locator('option').count(),28);
    await page.waitForLoadState('networkidle');
    await noOverflow();
    await uf.selectOption('PR');
    await visible(page.getByText('1 caso encontrado',{exact:true}));
    await page.getByRole('link',{name:/Santa Casa de Londrina/}).click();
    await visible(page.getByRole('heading',{name:'Santa Casa de Londrina',exact:true}));
    await visible(page.getByText(/não confirmado nas fontes examinadas/));
    await visible(page.getByText(/Não há documentação examinada/));
    await visible(page.getByRole('heading',{name:'Documentos e fontes'}));
    await page.getByText('Outros repasses à entidade — trilha independente',{exact:true}).click();
    await visible(page.getByText(/5\.900\.013/).first());
    await noOverflow();
    await go(route);
    await visible(uf);
    await page.waitForLoadState('networkidle');
    await uf.selectOption('AP');
    await visible(page.getByText(/Nenhum caso catalogado/));
    await page.getByRole('button',{name:'Limpar filtros'}).click();
    await busca.fill('aquidaba');
    await visible(page.getByText('1 caso encontrado',{exact:true}));
    await visible(page.getByRole('link',{name:/Contratações de saúde e educação/}));
    await page.getByRole('button',{name:'Limpar filtros'}).click();
    for(const sigla of ['MG','PA']){
      await uf.selectOption(sigla);
      await visible(page.getByRole('link',{name:/Manutenção de rodovias federais/}));
      await visible(page.getByText('1 caso encontrado',{exact:true}));
    }
    for(const c of casos){
      await go(route+'/'+c.slug);
      await visible(page.getByRole('heading',{name:c.titulo,exact:true}));
      await visible(page.getByRole('heading',{name:'O que as autoridades apuram'}));
      await noOverflow();
      for(const f of c.fontes){
        const href=await page.locator('#fonte-'+f.id+' a').getAttribute('href');
        assert.equal(href,f.url);
      }
    }
    assert.equal((await page.goto(base+route+'/caso-inexistente')).status(),404);
    await go('/politicos/dinheiro-publico/brasil');
    await visible(page.getByRole('link',{name:'Investigações especiais',exact:true}).first());
    console.log('Navegação, fontes, filtragem e páginas móveis verificadas.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
