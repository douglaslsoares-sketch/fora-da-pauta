const assert=require("node:assert/strict");
const {chromium}=require("playwright");
async function run(){
  const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    let audio=0;await page.route("**/api/audio/ler",route=>{audio++;return route.abort();});
    const response=await page.goto("http://127.0.0.1:3100/politicos/dinheiro-publico/brasil",{waitUntil:"networkidle"});
    assert.equal(response.status(),200);
    const radar=page.locator("#radar-fiscalizacao");
    await radar.locator("summary").click();
    assert.ok((await radar.innerText()).includes("27 UFs verificadas"));
    assert.ok(await radar.getByRole("button",{name:"Ouvir critérios do radar"}).isVisible());
    await radar.getByLabel("Motivo para esclarecer",{exact:true}).selectOption("paralisada");
    const row=radar.locator("ol > li").first();await row.waitFor({state:"visible"});
    const city=(await row.locator("p").first().innerText()).trim();
    const button=row.getByRole("button",{name:/Consultar emenda/}).first();
    const code=(await button.innerText()).match(/\d{12}/)[0];
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"Transbordamento no celular");
    await button.click();
    await page.getByRole("heading",{name:city,exact:true}).waitFor({timeout:30000});
    const input=page.getByRole("textbox",{name:"Buscar emenda",exact:true});
    await input.waitFor({timeout:30000});assert.equal(await input.inputValue(),code);
    assert.ok(await page.locator("summary").filter({hasText:code}).first().isVisible());
    assert.equal(audio,0);assert.deepEqual(errors,[]);
    console.log("RADAR_MOBILE_OK",city,code);
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
