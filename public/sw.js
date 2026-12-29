self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    fetch(event.request),
  );
});

// Confirma ao aplicativo que o worker atualizado entende os avisos de publicação.
self.addEventListener("message",event=>{
 if(event.data==="fdp-versao-avisos"&&event.ports[0])event.ports[0].postMessage("fdp-avisos-v1");
});
self.addEventListener("push", event => {
 event.waitUntil((async()=>{
  if(event.data){
   let a;
   try{a=event.data.json()}catch{return;}
   const idOk=typeof a?.id==="string"&&/^(editorial|mentira)-[0-9a-f-]{36}$/i.test(a.id);
   const urlOk=typeof a?.url==="string"&&/^\/(editoriais|mentira)\/[0-9a-f-]{36}$/i.test(a.url);
   const valido=a?.tipo==="publicacao"&&idOk&&urlOk&&typeof a.titulo==="string";
   const teste=a?.tipo==="teste"&&a.id==="teste"&&a.url==="/#menu";
   if(!valido&&!teste)return;
   await self.registration.showNotification("Fora da Pauta",{
    body:teste?"Os avisos do Fora da Pauta estão funcionando neste aparelho.":String(a.titulo).slice(0,180),
    icon:"/marca/fp-20261126?size=192",tag:"fdp-"+a.id,data:{url:a.url}
   });
   return;
  }
  let avisos=[];
  try {
   const r=await fetch("/api/editoriais/avisos",{credentials:"same-origin",cache:"no-store"});
   if(r.ok){const d=await r.json();avisos=Array.isArray(d.avisos)?d.avisos:[];}
  }catch{}
  const a=avisos[0];
  const valido=a&&/^[0-9a-f-]{36}$/i.test(a.editorial_slug)&&/^[0-9a-f-]{36}$/i.test(a.id);
  await self.registration.showNotification("Fora da Pauta",{
   body:valido?"Novo comentário em: "+String(a.titulo).slice(0,140):"Confira os avisos de comentários no aplicativo.",
   icon:"/marca/fp-20261126?size=192",
   tag:valido?"editorial-"+a.editorial_slug:"editoriais",
   data:{url:valido?"/editoriais/"+a.editorial_slug+"#comentario-"+a.id:"/editoriais"}
  });
 })());
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||"/editoriais",self.location.origin);
 if(target.origin!==self.location.origin)return;
 event.waitUntil((async()=>{
  const clients=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const client=clients.find(c=>c.url===target.href);
  if(client){await client.focus();return;}
  await self.clients.openWindow(target.href);
 })());
});
