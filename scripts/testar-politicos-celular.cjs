/* Teste de navegação em Chromium móvel, sem enviar recados nem alterar acompanhamentos.
   Executado em localhost, sem segredos nem acesso a contas de produção. */
const assert = require("node:assert/strict");
const {chromium, devices} = require("playwright");
const fs=require("node:fs");
const zlib=require("node:zlib");
const base=process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const expected=new URL(base).origin;
const root="public/dados/politicos";
const load=(path)=>JSON.parse(fs.readFileSync(path,"utf8"));
const unpack=(uf)=>JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(root+"/rastreamento-nacional/"+uf+".b64","utf8"),"base64")));
const wait=async (l)=>l.waitFor({state:"visible",timeout:45000});
(async()=>{
  const browser=await chromium.launch({headless:true});
  const context=await browser.newContext({...devices["Pixel 7"],locale:"pt-BR"});
  const errors=[]; const writes=[]; let telemetryBlocked=0;
  await context.route("**/*",route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==expected)return route.abort();
    // Contador de audiência preexistente do site: bloqueado explicitamente no teste.
    // Não é mensagem, acompanhamento ou alteração do conteúdo político.
    if(req.method()==="POST" && u.pathname==="/api/audiencia/home-qr"){
      telemetryBlocked++;
      return route.fulfill({status:200,json:{ok:true}});
    }
    if(!["GET","HEAD","OPTIONS"].includes(req.method())){
      writes.push(req.method()+" "+u.pathname);return route.abort();
    }
    // As duas rotas legadas dependem do PostgreSQL e uma delas cria sessão.
    // Respostas vazias isoladas permitem testar a consulta pública sem tocar no banco.
    if(u.pathname==="/api/site/acompanhamentos")return route.fulfill({status:200,json:{ids:[]}});
    if(u.pathname==="/api/editoriais/avisos")return route.fulfill({status:200,json:{avisos:[]}});
    return route.continue();
  });
  const page=await context.newPage();
  page.on("pageerror",e=>errors.push(String(e)));
  const navigate=async path=>{
    const r=await page.goto(base+path,{waitUntil:"domcontentloaded",timeout:90000});
    assert(r && r.ok(),path+" HTTP "+r?.status());
  };
  const mobile=async label=>{
    const result=await page.evaluate(()=>({width:window.innerWidth,scroll:document.documentElement.scrollWidth}));
    assert(result.scroll<=result.width+3,label+" deslocamento horizontal "+JSON.stringify(result));
  };
  try{
    await navigate("/politicos");
    await wait(page.getByRole("heading",{name:"Políticos",exact:true}));
    await wait(page.getByText("Consulta pública em expansão.",{exact:false}));
    await mobile("entrada");
    await page.getByRole("link",{name:/Rastreamento do dinheiro público/}).click();
    await wait(page.getByRole("heading",{name:"Emendas federais por município"}));
    assert(page.url().includes("/politicos/dinheiro-publico/brasil"));
    await wait(page.getByLabel("Selecione o município"));
    await page.getByLabel("Buscar município pelo nome ou código IBGE").fill("Londrina");
    await page.getByLabel("Selecione o município").selectOption("4113700");
    await wait(page.getByRole("heading",{name:"Londrina (PR)",exact:true}));
    await wait(page.getByRole("heading",{name:"Emendas, autoria e caminho do dinheiro"}));
    const pr=unpack("PR"), d=pr.municipios["4113700"];
    const vinculo=d.convenios.find(v=>pr.instrumentos[v.numero]?.pagamentos.registros>0);
    assert(vinculo);
    await page.getByLabel("Autor, código, finalidade ou tipo").fill(vinculo.codigo);
    const detail=page.locator("summary").filter({hasText:vinculo.codigo});
    await wait(detail);await detail.click();
    await wait(page.getByText("Convênio "+vinculo.numero,{exact:true}));
    await wait(page.getByText("Saldo da conta informado",{exact:true}).first());
    const payments=page.getByText(/Movimentos de pagamento publicados/).first();
    await payments.click();
    await wait(page.getByText(/Com documento fiscal/).first());
    await mobile("detalhes da emenda");
    console.log("OK: entrada, filtro de Londrina, emenda "+vinculo.codigo+", convênio "+vinculo.numero+" e movimentos");
    // Segunda UF, pacote compacto verificado no navegador e seleção de município.
    await page.getByLabel("Estado ou DF").selectOption("AM");
    await page.locator("option[value='1302603']").waitFor({state:"attached",timeout:45000});
    await page.getByLabel("Selecione o município").selectOption("1302603");
    await wait(page.getByRole("heading",{name:"Manaus (AM)",exact:true}));
    await wait(page.getByRole("heading",{name:"Emendas, autoria e caminho do dinheiro"}));
    const am=unpack("AM").municipios["1302603"];
    const registro=am.registros[0];
    await page.getByLabel("Autor, código, finalidade ou tipo").fill(registro.codigo);
    await wait(page.locator("summary").filter({hasText:registro.codigo}));
    await mobile("Manaus");
    console.log("OK: troca de UF e pacote AM");
    // Localidade sem linhas válidas deve exibir lacuna, nunca ausência de repasse.
    const index=load(root+"/emendas-territorio/PR.json");
    const vazio=index.municipios.find(x=>x[3]===0);
    assert(vazio);
    await page.getByLabel("Estado ou DF").selectOption("PR");
    await page.locator("option[value='"+vazio[0]+"']").waitFor({state:"attached",timeout:45000});
    await page.getByLabel("Selecione o município").selectOption(vazio[0]);
    await wait(page.getByText(/Isso não comprova ausência de emendas ou repasses/));
    await mobile("município com lacuna");
    console.log("OK: ausência de registros não é ausência de repasse");
    // Fonte e histórico, sem ato de envio.
    await navigate("/politicos/cobertura");
    await wait(page.getByRole("heading",{name:"Cobertura de fiscalização",exact:true}));
    await wait(page.getByText(/Outras transferências federais, orçamentos estaduais e municipais/));
    const api=await context.request.get(base+"/api/site/candidaturas?ids=160002540833");
    assert(api.ok());
    const pessoa=(await api.json()).pessoas;
    assert.equal(pessoa.length,1);assert.equal(pessoa[0].id,"160002540833");
    console.log("OK: API pública de identificação por ID; acompanhamentos e avisos simulados sem banco");
    await navigate("/politicos/historico/160002540833");
    // As seções do histórico são abertas por âncoras CSS (:target).
    await page.getByRole("link",{name:/Ficha Política Quem é essa/}).click();
    await wait(page.locator("#titulo-ficha"));
    await mobile("ficha política");
    await page.getByRole("link",{name:/Cronologia O que essa pessoa/}).click();
    await wait(page.getByRole("heading",{name:"Cobertura de fiscalização desta ficha",exact:true}));
    await mobile("cronologia");
    await navigate("/mandar-recado/politico/160002540833");
    await wait(page.getByRole("heading",{name:"Prepare seu recado"}));
    assert(await page.getByRole("button",{name:"Copiar recado"}).isDisabled());
    const texto="Teste de interface local, sem envio.";
    const campo=page.getByLabel("Seu recado");
    // fill espera o textarea ser editável, agora apenas após a hidratação.
    await campo.fill(texto);
    await wait(page.getByText(texto.length+"/2000",{exact:true}));
    await page.locator("button:enabled").filter({hasText:"Copiar recado"}).waitFor({state:"visible"});
    assert(await page.getByRole("button",{name:"Copiar recado"}).isEnabled());
    assert.deepEqual(writes,[],"Nenhum pedido de alteração deve ser emitido");
    assert.deepEqual(errors,[],"Erros JavaScript inesperados");
    console.log("OK: cobertura, histórico, rascunho local, zero envios e zero erros JavaScript; "+telemetryBlocked+" requisições de audiência simuladas sem gravar métricas");
  }catch(e){
    // Diagnóstico apenas de títulos e visibilidade (sem cookies, credenciais ou dados privados).
    console.error("Etapa interrompida em",page.url());
    console.error("Títulos visíveis",await page.locator("h1:visible,h2:visible,h3:visible").allTextContents().catch(()=>[]));
    throw e;
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
