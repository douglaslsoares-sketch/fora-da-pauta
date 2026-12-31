const a=require("node:assert/strict"),{chromium}=require("playwright");
async function main(){
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  let audio=0;const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/api/audio/ler",r=>{audio++;return r.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Narração simulada no teste"})});});
  await page.goto("http://127.0.0.1:3100/politicos/dinheiro-publico/saude/contratos",{waitUntil:"networkidle"});
  await page.getByRole("link",{name:"Prestação de contas e pagamentos de 2026",exact:true}).click();
  await page.getByRole("heading",{name:"Prestação de contas: Santa Casa de Londrina",exact:true}).waitFor();
  const mainText=(await page.locator("#texto-prestacao-contas-saude").innerText()).replace(/\u00a0/g," ");
  a.match(mainText,/5\.900\.013,00/);a.match(mainText,/4\.850\.000,00/);a.match(mainText,/1\.050\.013,00/);a.match(mainText,/16\/09\/2026/);
  a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const root=page.locator("#texto-pagamentos-londrina-2026"),txt=async()=>(await root.innerText()).replace(/\u00a0/g," ");
  a.match(await txt(),/119\.797\.747,85/);a.match(await txt(),/165 registros/);
  await page.getByLabel("Finalidade identificada",{exact:true}).selectOption("11º aditivo — parcela para cirurgias");
  a.match(await txt(),/750\.000,00/);a.match(await txt(),/2 registros/);
  await page.getByLabel("Finalidade identificada",{exact:true}).selectOption("Emendas complementares para cirurgias");
  a.match(await txt(),/300\.013,00/);a.match(await txt(),/2 registros/);
  a.equal(audio,0);await page.evaluate(()=>window.addEventListener("fdp:audio-start",e=>window.__contasAudio=e.detail.rootSelector,true));
  await page.getByRole("button",{name:"Ouvir pagamentos do recorte"}).click();a.equal(await page.evaluate(()=>window.__contasAudio),"#texto-pagamentos-londrina-2026");
  for(let i=0;i<50&&audio<1;i++)await new Promise(r=>setTimeout(r,100));a.ok(audio>=1);
  await page.getByLabel("Buscar número",{exact:true}).fill("001071");a.match(await txt(),/200\.013,00/);a.match(await txt(),/1 registro/);
  const entrega=page.locator("#texto-evidencias-assistenciais");const et=(await entrega.innerText()).replace(/\u00a0/g," ");
  a.match(et,/366\.458,56/);a.match(et,/97\.200,00/);a.match(et,/36\.808,00/);
  await page.getByText("Ver os pagamentos de pediatria",{exact:true}).click();
  a.ok(await entrega.getByText("Pagamento 015210",{exact:false}).isVisible());
  await page.getByRole("button",{name:"Ouvir resultados assistenciais",exact:true}).click();
  a.equal(await page.evaluate(()=>window.__contasAudio),"#texto-evidencias-assistenciais");
  a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  a.deepEqual(errors,[]);console.log("PRESTACAO_SAUDE_MOBILE_OK: cruzamento, filtros, link e áudio sob demanda");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
