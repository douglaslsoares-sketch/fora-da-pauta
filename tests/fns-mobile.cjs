const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,".."),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),"utf8"));
const pr=read("public/dados/politicos/saude-fns/PR.json"),sp=read("public/dados/politicos/saude-fns/SP.json");
const real=v=>(v/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}).replace(/\u00a0/g," ");
async function main(){
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let audio=0;await page.route("**/api/audio/ler",r=>{audio++;return r.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"Narração simulada no teste"})});});
  await page.route("**/dados/politicos/saude-fns/AC.json?*",r=>r.fulfill({status:200,contentType:"application/json",body:"{}"}));
  const response=await page.goto("http://127.0.0.1:3100/politicos/dinheiro-publico/brasil",{waitUntil:"networkidle"});
  assert.equal(response.status(),200);
  await page.getByRole("link",{name:"Consultar repasses federais para a saúde"}).click();
  await page.getByRole("heading",{name:"Londrina · PR"}).waitFor({timeout:20000});
  const text=()=>page.locator("#texto-fns-municipio").innerText().then(t=>t.replace(/\u00a0/g," "));
  assert.ok((await text()).includes(real(pr.municipios.find(c=>c.ibge==="4113700").periodos["2026"].liquido)));
  assert.ok(await page.getByRole("button",{name:"Ouvir consulta de saúde"}).isVisible());
  assert.equal(audio,0);
  // Observar o gatilho real e interceptar a requisição no navegador (sem chamada remota).
  await page.evaluate(()=>{window.addEventListener("fdp:audio-start",e=>{window.__fnsAudio=e.detail.rootSelector;},true)});
  await page.getByRole("button",{name:"Ouvir consulta de saúde"}).click();
  assert.equal(await page.evaluate(()=>window.__fnsAudio),"#texto-fns-municipio");
  await page.waitForFunction(()=>window.__fnsAudio==="#texto-fns-municipio");
  for(let i=0;i<30&&audio===0;i++)await new Promise(r=>setTimeout(r,100));
  assert.equal(audio,1,"Uma requisição de áudio somente após o clique");
  await page.getByLabel("Período",{exact:true}).selectOption("2025");
  assert.ok((await text()).includes(real(pr.municipios.find(c=>c.ibge==="4113700").periodos["2025"].liquido)));
  await page.getByLabel("Estado",{exact:true}).selectOption("SP");
  await page.getByLabel("Buscar município",{exact:true}).fill("3550308");
  await page.getByLabel("Município",{exact:true}).locator("option[value='3550308']").waitFor({state:"attached",timeout:20000});
  await page.getByLabel("Município",{exact:true}).selectOption("3550308");
  await page.getByRole("heading",{name:"São Paulo · SP"}).waitFor();
  assert.ok((await text()).includes(real(sp.municipios.find(c=>c.ibge==="3550308").periodos["2025"].liquido)));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.getByLabel("Estado",{exact:true}).selectOption("AC");
  await page.getByText("Não foi possível verificar este arquivo.",{exact:false}).waitFor({timeout:20000});
  assert.equal(await page.getByRole("heading",{name:"São Paulo · SP"}).count(),0);
  assert.equal(audio,1,"Trocar filtros não inicia nova narração");assert.deepEqual(errors,[]);
  console.log("FNS_MOBILE_OK: Londrina 2025 e 2026; SP; proteção contra pacote corrompido; áudio simulado.");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
