const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {casos}=require('../data/politicos/investigacoes-especiais.json');
const base='http://localhost:3100';
const route='/politicos/investigacoes';
function wavSilencioso(){
 const n=16000*12*2, b=Buffer.alloc(44+n);
 b.write('RIFF',0);b.writeUInt32LE(36+n,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n,40);
 return b;
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true});
    const pedidos=[];
    await page.route('**/api/audio/ler',async r=>{
      pedidos.push(r.request().postDataJSON());
      await r.fulfill({status:200,contentType:'audio/wav',body:wavSilencioso()});
    });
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
    const verificarTotalUF=async sigla=>{
      const total=casos.filter(c=>c.ufs.includes(sigla)).length;
      await visible(page.getByText(total+' '+(total===1?'caso encontrado':'casos encontrados'),{exact:true}));
    };
    await verificarTotalUF('PR');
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
    await verificarTotalUF('AP');
    await busca.fill('teste-sem-correspondencia-qzxw987');
    await visible(page.getByText('0 casos encontrados',{exact:true}));
    await visible(page.getByText(/Nenhum caso catalogado/));
    await page.getByRole('button',{name:'Limpar filtros'}).click();
    await busca.fill('aquidaba');
    await visible(page.getByText('1 caso encontrado',{exact:true}));
    await visible(page.getByRole('link',{name:/Contratações de saúde e educação/}));
    await page.getByRole('button',{name:'Limpar filtros'}).click();
    for(const sigla of ['MG','PA']){
      await uf.selectOption(sigla);
      await visible(page.getByRole('link',{name:/Manutenção de rodovias federais/}));
      await verificarTotalUF(sigla);
    }
    for(const c of casos){
      await go(route+'/'+c.slug);
      await visible(page.getByRole('heading',{name:c.titulo,exact:true}));
      await visible(page.getByRole('heading',{name:'O que as autoridades apuram'}));
      await visible(page.getByRole('button',{name:'Ouvir publicação',exact:true}));
      const imagem=page.getByRole('img',{name:/Ilustração temática:/});
      await visible(imagem);
      await imagem.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>{const img=document.querySelector('img[alt^="Ilustração temática:"]');return img&&img.complete&&img.naturalWidth>0;});
      await visible(page.getByText('O caminho a verificar',{exact:true}));
      await noOverflow();
      for(const f of c.fontes){
        const href=await page.locator('#fonte-'+f.id+' a').getAttribute('href');
        assert.equal(href,f.url);
      }
    }
    await go(route+'/santa-casa-londrina');
    await page.waitForLoadState('networkidle');
    assert.equal(pedidos.length,0,'não gerar narração ao abrir publicação');
    const ouvir=page.getByRole('button',{name:'Ouvir publicação',exact:true});
    await ouvir.click();
    await visible(page.getByRole('button',{name:'Pausar leitura'}));
    await page.waitForFunction(()=>document.querySelectorAll('.fdp-audio-active').length>0);
    // Aguarda criação do HTMLAudioElement e início da reprodução simulada.
    await page.waitForFunction(()=>!document.getElementById('fdp-audio-preparando'));
    assert.ok(pedidos.length>0);
    assert.ok(pedidos.some(p=>p.texto.includes('Santa Casa de Londrina')));
    assert.ok(pedidos.every(p=>!p.texto.includes('Compartilhar')&&!p.texto.includes('Ouvir publicação')));
    assert.ok(await page.locator('details[data-leitura-expandir]').first().evaluate(e=>e.open));
    // Clicar em pausa depois de o áudio ter sido decodificado, e confirmar controles.
    await page.waitForTimeout(700);
    await page.getByRole('button',{name:'Pausar leitura'}).click();
    await visible(page.getByRole('button',{name:'Continuar leitura'}));
    await page.getByRole('button',{name:'Continuar leitura'}).click();
    await visible(page.getByRole('button',{name:'Pausar leitura'}));
    await page.getByRole('button',{name:'Alterar velocidade da leitura'}).click();
    await visible(page.getByRole('button',{name:'Alterar velocidade da leitura'}));
    await page.getByRole('button',{name:'Próximo trecho'}).click();
    await page.getByRole('button',{name:'Encerrar leitura'}).click();
    await page.getByRole('button',{name:'Encerrar leitura'}).waitFor({state:'hidden'});
    assert.equal(await page.locator('.fdp-audio-active').count(),0);
    const pedidosAntesRastreamento=pedidos.length;
    await go('/politicos/dinheiro-publico');
    await page.waitForLoadState('networkidle');
    assert.equal(pedidos.length,pedidosAntesRastreamento,'não gerar narração ao abrir o rastreamento');
    await visible(page.getByRole('heading',{name:'Rastreamento do dinheiro público',exact:true}));
    await visible(page.getByRole('button',{name:'Ouvir publicação',exact:true}));
    await visible(page.getByRole('img',{name:/Ilustração de documentos orçamentários/}));
    await noOverflow();
    pedidos.length=0;
    await page.getByRole('button',{name:'Ouvir publicação',exact:true}).click();
    await visible(page.getByRole('button',{name:'Pausar leitura'}));
    await page.waitForFunction(()=>document.querySelectorAll('.fdp-audio-active').length>0);
    await page.waitForFunction(()=>!document.getElementById('fdp-audio-preparando'));
    assert.ok(pedidos.some(p=>p.texto.includes('Rastreamento do dinheiro público')));
    assert.ok(pedidos.every(p=>!p.texto.includes('Recorte piloto')&&!p.texto.includes('Autor, código, instituição ou finalidade')&&!p.texto.includes('Ouvir publicação')));
    await page.getByRole('button',{name:'Encerrar leitura'}).click();
    await page.getByRole('button',{name:'Encerrar leitura'}).waitFor({state:'hidden'});
    await go('/politicos/historico/160002536522');
    await page.locator('a[href="#ficha-politica"]').click();
    await visible(page.getByRole('button',{name:'Ouvir ficha política'}));
    await page.locator('a[href="#cronologia-titulo"]').click();
    await visible(page.getByRole('button',{name:'Ouvir cronologia'}));
    await go('/politicos/sobre');
    await visible(page.getByRole('button',{name:'Ouvir texto',exact:true}));
    console.log('Leitura sob demanda, destaque e controles de áudio verificados com áudio simulado, sem chamar serviço externo.');
    assert.equal((await page.goto(base+route+'/caso-inexistente')).status(),404);
    await go('/politicos/dinheiro-publico/brasil');
    await visible(page.getByRole('link',{name:'Investigações especiais',exact:true}).first());
    await page.getByLabel('Estado ou DF',{exact:true}).selectOption('PR');
    await page.getByLabel('Buscar município',{exact:true}).fill('Londrina');
    await page.getByLabel('Município',{exact:true}).selectOption('4113700');
    await visible(page.getByRole('heading',{name:'Etapas da execução orçamentária',exact:true}));
    await visible(page.getByRole('button',{name:'Ouvir resumo do município',exact:true}));
    await noOverflow();
    await go('/politicos/municipais');
    await visible(page.getByText('21 registros encontrados',{exact:true}));
    await visible(page.getByText('Em exercício segundo a Câmara em 31/12/2026.',{exact:true}).first());
    await visible(page.getByRole('button',{name:'Ouvir resumo da consulta'}));
    await page.getByLabel('Cargo',{exact:true}).selectOption('vereador');
    await visible(page.getByText('19 registros encontrados',{exact:true}));
    await page.getByLabel('Buscar por nome ou partido').fill('chavao');
    await visible(page.getByRole('heading',{name:'Chavão',exact:true}));
    await visible(page.getByText('1 registro encontrado',{exact:true}));
    await noOverflow();
    const municipais=require('../data/politicos/municipais-piloto.json').municipios[0];
    await page.getByRole('link',{name:'Ver ficha e atuação'}).click();
    await visible(page.getByRole('button',{name:'Ouvir ficha municipal'}));
    await visible(page.getByRole('heading',{name:'Atuação legislativa em 2026'}));
    for(const p of municipais.pessoas){
      await go('/politicos/municipais/'+p.id);
      await visible(page.getByRole('heading',{name:p.nome,exact:true}));
      await visible(page.getByRole('button',{name:'Ouvir ficha municipal'}));
      assert.equal(await page.getByRole('link',{name:'Perfil oficial',exact:true}).getAttribute('href'),p.perfilOficial);
      if(p.atividade){
        for(const i of p.atividade.indicadores.slice(0,4))assert.equal((await page.locator('[data-indicador="'+i.id+'"]').textContent()).trim(),i.quantidade===null?'Não exibido':i.quantidade.toLocaleString('pt-BR'));
        for(const f of p.atividade.documentos)assert.equal(await page.getByRole('link',{name:f.rotulo+' de 2026',exact:true}).getAttribute('href'),f.url);
      }else await visible(page.getByRole('heading',{name:'Atuação no Executivo'}));
      await noOverflow();
    }
    await go('/politicos/municipais/despesas');
    await visible(page.getByText('R$ 39.022,10',{exact:true}));
    await visible(page.getByRole('button',{name:'Ouvir publicação'}));
    await noOverflow();
    assert.equal((await page.goto(base+'/politicos/municipais/registro-inexistente')).status(),404);
    console.log('Navegação, fontes, imagens, gráficos, fichas municipais, filtragem e páginas móveis verificadas.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
