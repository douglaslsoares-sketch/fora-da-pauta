const assert=require("node:assert/strict"),{chromium}=require("playwright");
async function main(){
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  let audio=0;const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/api/audio/ler",r=>{audio++;return r.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Narração simulada no teste"})});});
  const response=await page.goto("http://127.0.0.1:3100/politicos/dinheiro-publico/saude",{waitUntil:"networkidle"});
  assert.equal(response.status(),200);
  await page.getByRole("link",{name:/Do município ao prestador/}).click();
  await page.getByRole("heading",{name:"Do município ao prestador",exact:true}).waitFor({timeout:20000});
  const root=page.locator("#texto-prestadores-saude");
  const texto=async()=> (await root.innerText()).replace(/\u00a0/g," ");
  assert.ok((await texto()).includes("15.634.791,25"));
  assert.ok((await texto()).includes("06/02/2025"));
  assert.ok((await texto()).includes("16/09/2026"));
  assert.ok((await texto()).includes("Data impressa fora do exercício"));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(audio,0);
  await page.evaluate(()=>{window.addEventListener("fdp:audio-start",e=>{window.__prestadorAudio=e.detail.rootSelector;},true)});
  await page.getByRole("button",{name:"Ouvir consulta de prestadores"}).click();
  assert.equal(await page.evaluate(()=>window.__prestadorAudio),"#texto-prestadores-saude");
  // O leitor prepara também o trecho seguinte quando há mais de um.
  for(let i=0;i<50&&audio<2;i++)await new Promise(r=>setTimeout(r,100));
  await page.waitForLoadState("networkidle");
  assert.equal(audio,2,"Consulta longa: trecho atual e um trecho em pré-carga somente depois do clique");
  const chamadasAposClique=audio;
  const alerta=page.getByRole("status").filter({hasText:"Narração simulada no teste"});
  if(await alerta.isVisible())await alerta.getByRole("button",{name:"Fechar",exact:true}).click();
  await page.getByLabel("Buscar prestador",{exact:true}).fill("evangelico");
  await page.getByLabel("Prestador",{exact:true}).selectOption("2550792");
  await page.getByLabel("Ano do documento / recorte",{exact:true}).selectOption("2025");
  await page.getByLabel("Etapa documentada",{exact:true}).selectOption("repassado");
  assert.ok((await texto()).includes("13.421.417,46"));assert.ok(!(await texto()).includes("15.634.791,25"));assert.ok(!(await texto()).includes("4.300.000,00"));
  await page.getByLabel("Ano do documento / recorte",{exact:true}).selectOption("2026");
  assert.ok((await texto()).includes("Nenhum registro neste recorte piloto"));
  await page.getByLabel("Buscar prestador",{exact:true}).fill("2580055");
  await page.getByLabel("Etapa documentada",{exact:true}).selectOption("anunciado");
  assert.ok((await texto()).includes("1.500.000,00"));assert.ok((await texto()).includes("Repasse anunciado"));
  assert.equal(audio,chamadasAposClique,"Filtros não iniciam nova narração");assert.deepEqual(errors,[]);
  const l=page.getByRole("link",{name:/Investigação especial: Santa Casa de Londrina/});await l.click();
  await page.getByRole("heading",{name:"Santa Casa de Londrina",exact:true}).waitFor();
  await page.getByRole("link",{name:/Consultar repasses aos prestadores de Londrina/}).waitFor();
  console.log("PRESTADORES_MOBILE_OK: valores, filtros, ausência de resultados, links, narração sob demanda.");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
