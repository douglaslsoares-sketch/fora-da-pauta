const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {gunzipSync}=require("node:zlib");
const {chromium}=require("playwright");
const data=JSON.parse(readFileSync(join(__dirname,"../public/dados/politicos/obrasgov-nacional.json")));
function fixture(ibge,uf,status){
  const p=data.projetos.find(p=>(!status||p.situacao===status)&&p.vinculos.some(v=>v.municipios.includes(ibge)));
  assert.ok(p);
  const link=p.vinculos.find(v=>v.municipios.includes(ibge));
  const pack=JSON.parse(gunzipSync(Buffer.from(readFileSync(join(__dirname,"../public/dados/politicos/rastreamento-nacional",uf+".b64"),"utf8"),"base64")));
  const emenda=pack.municipios[ibge].convenios.find(v=>v.numero===link.convenio&&!v.conflito);
  assert.ok(emenda);return {pid:p.cipi,emenda:emenda.codigo,ibge,uf,status:p.situacao};
}
async function run(){
  const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const pageErrors=[];page.on("pageerror",e=>pageErrors.push(e.message));
    const response=await page.goto("http://127.0.0.1:3100/politicos/dinheiro-publico/brasil",{waitUntil:"networkidle"});
    console.log("PAGINA_TESTE="+JSON.stringify({url:page.url(),status:response?.status(),title:await page.title(),texto:(await page.locator("body").innerText()).slice(0,350),controles:await page.locator("select").count()}));
    assert.equal(response?.status(),200);
    for(const f of [fixture("4113700","PR"),fixture("1100205","RO","Paralisada")]){
      await page.getByLabel("Estado ou DF",{exact:true}).selectOption(f.uf);
      await page.getByLabel("Buscar município",{exact:true}).fill(f.ibge);
      const select=page.getByLabel("Município",{exact:true});
      await select.locator("option[value='"+f.ibge+"']").waitFor({state:"attached",timeout:20000});
      await select.selectOption(f.ibge);
      const check=page.getByRole("checkbox",{name:/Emendas com projetos ou obras vinculados/});
      await check.waitFor({timeout:20000});await check.check();
      if(f.status==="Paralisada")await page.getByLabel("Situação da obra",{exact:true}).selectOption("Paralisada");
      const emenda=page.locator("summary").filter({hasText:f.emenda}).first();
      await emenda.waitFor({timeout:20000});await emenda.click();
      const obras=page.locator("summary").filter({hasText:/Projetos e obras vinculados/}).first();
      await obras.waitFor({timeout:20000});await obras.click();
      const card=page.locator("article").filter({hasText:"CIPI "+f.pid});
      await card.waitFor({timeout:20000});
      assert.ok((await card.innerText()).includes("Situação declarada: "+f.status));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"Conteúdo transborda em tela móvel");
      console.log("INTERFACE_OK "+JSON.stringify(f));
    }
    assert.deepEqual(pageErrors,[]);
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
