const a=require("node:assert/strict"),{chromium}=require("playwright");
async function main(){
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];let audio=0;page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/api/audio/ler",r=>{audio++;return r.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Narração simulada no teste"})});});
  await page.goto("http://127.0.0.1:3100/politicos/dinheiro-publico/saude",{waitUntil:"networkidle"});
  await page.getByRole("link",{name:/Contratos e pagamentos/}).click();
  await page.getByRole("heading",{name:"Contratos e pagamentos da saúde",exact:true}).waitFor();
  const root=page.locator("#texto-pagamentos-londrina"),txt=async()=>(await root.innerText()).replace(/\u00a0/g," ");
  a.match(await txt(),/190\.002\.235,64/);a.match(await txt(),/147 registros/);
  a.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.getByLabel("Finalidade identificada",{exact:true}).selectOption("piso da enfermagem");
  a.match(await txt(),/16 registros/);a.match(await txt(),/15\.634\.791,25/);
  await page.getByRole("button",{name:"Próxima",exact:true}).click();a.match(await txt(),/Página 2 de 2/);
  await page.getByLabel("Finalidade identificada",{exact:true}).selectOption("14º aditivo");
  await page.getByLabel("Mês do pagamento",{exact:true}).selectOption("12");
  a.match(await txt(),/6 registros/);a.match(await txt(),/4\.100\.000,00/);
  await page.getByLabel("Buscar número",{exact:true}).fill("014877");a.match(await txt(),/1 registro/);
  a.equal(audio,0);
  await page.evaluate(()=>window.addEventListener("fdp:audio-start",e=>window.__pagAudio=e.detail.rootSelector,true));
  await page.getByRole("button",{name:"Ouvir pagamentos do recorte",exact:true}).click();
  a.equal(await page.evaluate(()=>window.__pagAudio),"#texto-pagamentos-londrina");
  for(let i=0;i<50&&audio<1;i++)await new Promise(r=>setTimeout(r,100));
  a.ok(audio>=1);
  await page.getByLabel("Buscar número",{exact:true}).fill("999999");a.match(await txt(),/Nenhum registro/);
  a.deepEqual(errors,[]);
  console.log("EXECUCAO_SAUDE_MOBILE_OK: totais, filtros, paginação, ausência de resultados, áudio sob demanda");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
