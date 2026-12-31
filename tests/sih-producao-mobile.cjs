const assert=require("node:assert/strict"),{chromium}=require("playwright");
const data=require("../public/dados/politicos/producao-hospitalar/PR.json");
const p=data.municipios.find(c=>c.ibge==="4113700").prestadores.find(p=>p.cnes==="2580055");
const moeda=v=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}).replace(/\u00a0/g," ");
async function main(){
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  let audio=0;const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/api/audio/ler",r=>{audio++;return r.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Narração simulada no teste"})});});
  await page.goto("http://127.0.0.1:3100/politicos/dinheiro-publico/saude",{waitUntil:"networkidle"});
  await page.getByRole("link",{name:/Produção hospitalar aprovada pelo SUS — consulta nacional/}).click();
  await page.getByRole("heading",{name:"Produção hospitalar aprovada pelo SUS",exact:true}).waitFor();
  const root=page.locator("#texto-producao-hospitalar");
  await page.getByRole("heading",{name:"Santa Casa de Londrina (ISCAL)",exact:true}).waitFor();
  const txt=async()=> (await root.innerText()).replace(/\u00a0/g," ");
  assert.ok((await txt()).includes(moeda(p.meses.reduce((a,m)=>a+m[2],0))));
  assert.match(await txt(),/não é comprovante de depósito/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(audio,0);
  const m=p.meses[0];await page.getByLabel("Mês de processamento",{exact:true}).selectOption(String(m[0]));assert.ok((await txt()).includes(moeda(m[2])));
  await page.evaluate(()=>{window.addEventListener("fdp:audio-start",e=>{window.__sihAudio=e.detail.rootSelector;},true)});
  await page.getByRole("button",{name:"Ouvir consulta de produção hospitalar"}).click();
  assert.equal(await page.evaluate(()=>window.__sihAudio),"#texto-producao-hospitalar");
  for(let i=0;i<50&&audio<1;i++)await new Promise(r=>setTimeout(r,100));
  await page.waitForLoadState("networkidle");assert.ok(audio>=1&&audio<=2,"Narração iniciada sob demanda");
  const chamadas=audio;const alerta=page.getByRole("status").filter({hasText:"Narração simulada no teste"});
  if(await alerta.isVisible())await alerta.getByRole("button",{name:"Fechar",exact:true}).click();
  await page.getByLabel("Estado",{exact:true}).selectOption("DF");await page.waitForFunction(()=>document.querySelector('[aria-label="Município"]')?.options.length>1);
  const df=require("../public/dados/politicos/producao-hospitalar/DF.json").municipios[0];
  await page.getByLabel("Município",{exact:true}).selectOption(df.ibge);
  await page.getByLabel("Mês de processamento",{exact:true}).selectOption("");
  assert.ok((await txt()).includes(df.nome));assert.ok((await txt()).includes(moeda(df.prestadores.flatMap(p=>p.meses).reduce((a,m)=>a+m[2],0))));
  await page.getByLabel("Buscar hospital",{exact:true}).fill("nome-que-nao-existe-999999");assert.match(await txt(),/Nenhum registro neste recorte/);
  await page.route("**/dados/politicos/producao-hospitalar/AC.json*",r=>r.fulfill({status:200,contentType:"application/json",body:"{}"}));
  await page.getByLabel("Estado",{exact:true}).selectOption("AC");await page.getByText("Não foi possível verificar o arquivo. Nenhum valor estimado foi exibido.").waitFor();
  assert.ok(!(await txt()).includes("R$"));assert.equal(audio,chamadas);assert.deepEqual(errors,[]);
  console.log("SIH_MOBILE_OK: Londrina, DF, filtros, valores, integridade, narração sob demanda.");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
