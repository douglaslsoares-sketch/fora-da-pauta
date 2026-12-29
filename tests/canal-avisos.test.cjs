const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const ts=require("typescript");
const crypto=require("node:crypto");
const webPush=require("web-push");
function carregar(path, substitutes={}) {
 const {outputText}=ts.transpileModule(fs.readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 const m={exports:{}};
 vm.runInNewContext(outputText,{exports:m.exports,module:m,require:n=>n in substitutes?substitutes[n]:require(n),URL,Buffer,process,fetch:(...args)=>substitutes.fetch(...args),AbortSignal,Uint8Array,Date,console});
 return m.exports;
}
const modelo=carregar("lib/avisos/modelo.ts");
const id="20261229-0000-4000-8000-000000000001";
const ecdh=crypto.createECDH("prime256v1");ecdh.generateKeys();
const inscricao={endpoint:"https://fcm.googleapis.com/fcm/send/teste-local",keys:{p256dh:ecdh.getPublicKey().toString("base64url"),auth:crypto.randomBytes(16).toString("base64url")}};
test("inscrição valida chaves e limita destino a provedores conhecidos",()=>{
 assert.equal(modelo.validarInscricao(inscricao).endpoint,inscricao.endpoint);
 for(const endpoint of ["http://fcm.googleapis.com/fcm/send/a","https://example.com/fcm/send/a","https://fcm.googleapis.com@evil.com/fcm/send/a","https://127.0.0.1/x","https://fcm.googleapis.com:8443/fcm/send/a"]) assert.equal(modelo.validarInscricao({...inscricao,endpoint}),null);
 assert.equal(modelo.validarInscricao({...inscricao,keys:{...inscricao.keys,auth:"x"}}),null);
});
test("avisos abrem o conteúdo correto, inclusive editorial pelo ID",()=>{
 assert.equal(modelo.avisoPublicacao("editorial",id,"Um título").url,"/editoriais/"+id);
 assert.equal(modelo.avisoPublicacao("mentira",id,"Um título").url,"/mentira/"+id);
 assert.throws(()=>modelo.avisoPublicacao("editorial","../../x","x"));
 assert.match(fs.readFileSync("app/editoriais/acervo.tsx","utf8"),/a\.id::text =/);
});
test("envio usa payload Web Push cifrado e recusa redirecionamentos, sem rede externa",async()=>{
 const keys=webPush.generateVAPIDKeys();
 const publicBytes=Buffer.from(keys.publicKey,"base64url");
 const privateKey=crypto.createPrivateKey({format:"jwk",key:{kty:"EC",crv:"P-256",x:publicBytes.subarray(1,33).toString("base64url"),y:publicBytes.subarray(33).toString("base64url"),d:keys.privateKey}});
 const chave={publica:keys.publicKey,privada:privateKey.export({type:"pkcs8",format:"pem"}).toString()};
 let chamada;
 const mod=carregar("lib/avisos/publicacoes.ts",{"server-only":{},"@/lib/interesses/db":{},"@/lib/editoriais/push":{},"./modelo":modelo,fetch:async(...args)=>{chamada=args;return {ok:true,status:201}}});
 const antes=process.env.VERCEL_ENV;process.env.VERCEL_ENV="production";
 try {
  assert.equal(await mod.enviarAviso(inscricao,modelo.avisoTeste,chave),"aceito");
  assert.equal(chamada[0],inscricao.endpoint);
  assert.equal(chamada[1].redirect,"error");
  assert.equal(chamada[1].headers["Content-Encoding"],"aes128gcm");
  assert.ok(chamada[1].body.length>0);
  assert.ok(!Buffer.from(chamada[1].body).includes(Buffer.from(modelo.avisoTeste.titulo)));
 } finally {if(antes===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=antes;}
});
test("worker mostra aviso, abre a publicação e preserva comentários; rejeita URL externa",async()=>{
 const handlers={},notificacoes=[],abertas=[];
 const self={location:{origin:"https://www.foradapauta.org"},addEventListener:(n,cb)=>handlers[n]=cb,registration:{showNotification:async(...args)=>notificacoes.push(args)},clients:{matchAll:async()=>[],openWindow:async url=>abertas.push(url)}};
 vm.runInNewContext(fs.readFileSync("public/sw.js","utf8"),{self,URL,fetch:async()=>({ok:true,json:async()=>({avisos:[]})})});
 const emitir=async (nome,campos)=>{let p;handlers[nome]({...campos,waitUntil:v=>p=v});await p;};
 await emitir("push",{data:{json:()=>modelo.avisoPublicacao("editorial",id,"Entenda o dinheiro público")}});
 assert.equal(notificacoes[0][1].body,"Entenda o dinheiro público");
 await emitir("notificationclick",{notification:{close(){},data:notificacoes[0][1].data}});
 assert.equal(abertas[0],"https://www.foradapauta.org/editoriais/"+id);
 await emitir("push",{data:{json:()=>({...modelo.avisoTeste,url:"https://evil.com/"})}});
 assert.equal(notificacoes.length,1);
 await emitir("push",{data:null});
 assert.match(notificacoes[1][1].body,/comentários/);
 await emitir("push",{data:{json:()=>modelo.avisoTeste}});
 assert.equal(notificacoes[2][1].data.url,"/#menu");
});
test("permissão só no clique e fila só na publicação confirmada",()=>{
 const ui=fs.readFileSync("components/CanalAvisos.tsx","utf8");
 assert.equal(ui.match(/Notification\.requestPermission\(/g).length,1);
 assert.match(ui,/async function ativar\(\)[\s\S]*Notification\.requestPermission/);
 for(const caminho of ["app/api/admin/artigos/publicacao/route.ts","app/admin/contraponto/page.tsx"]){
  const fonte=fs.readFileSync(caminho,"utf8");
  assert.match(fonte,/sql\.begin\([\s\S]*registrarPublicacao\(tx,avisoPublicacao/);
  assert.match(fonte,/after\(async\(\)=>\{try\{await processarAvisos/);
 }
});
