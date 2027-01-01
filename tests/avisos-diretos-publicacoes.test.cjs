const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");

test("rodapé de publicação direciona ao aplicativo principal, não ao canal do WhatsApp",()=>{
 const assinatura=read("components/AssinaturaInstitucional.tsx");
 assert.match(assinatura,/Receba nossas publicações/);
 assert.match(assinatura,/escolha receber nossos avisos diretamente/);
 assert.match(assinatura,/href="\/\?acao=instalar#menu"[^>]*>Instalar o Fora da Pauta/);
 assert.doesNotMatch(assinatura,/Entrar no canal do WhatsApp|Siga nosso canal oficial|Ative o sino de notificações/);
 for(const path of ["app/editoriais/[slug]/page.tsx","app/mentira/[id]/page.tsx"])assert.match(read(path),/<AssinaturaInstitucional/);
 assert.doesNotMatch(read("app/editoriais/layout.tsx"),/ConviteCanalWhatsApp/);
});

test("a instalação principal preserva adesão voluntária e compartilhamento dentro do AJA",()=>{
 assert.match(read("components/MenuPrincipal.tsx"),/<CanalAvisos modo="instalacao" previa=\{process.env.VERCEL_ENV !== "production"\}/);
 const rodape=read("components/RodapeEcossistema.tsx");
 assert.match(rodape,/<InstalarAplicativo compacto comAvisos\s*\/>/);
 assert.match(rodape,/<BotaoCompartilharWhatsApp mensagem=\{url\}/);
 assert.match(rodape,/window\.location\.assign\("\/\?acao=instalar#menu"\)/);
 assert.doesNotMatch(read("app/mentira/[id]/page.tsx"),/wa\.me|Compartilhar no WhatsApp/);
 const avisos=read("components/CanalAvisos.tsx");
 assert.equal((avisos.match(/Notification\.requestPermission\(/g)||[]).length,1);
 assert.match(avisos,/addEventListener\("appinstalled",aposInstalar\)/);
 assert.match(avisos,/Desativar avisos/);
});

test("a publicação editorial confirma aviso próprio, sem solicitar uma postagem no WhatsApp",()=>{
 const admin=read("components/AdminArticleDrafts.tsx");
 assert.match(admin,/O aviso do canal próprio entrou na fila/);
 assert.match(admin,/Ver editorial publicado/);
 assert.doesNotMatch(admin,/Publicar no canal do WhatsApp|WhatsApp permanece manual/);
 assert.doesNotMatch(read("app/admin/notificacoes/page.tsx"),/AdminWhatsappAvisoManual|WhatsApp — aviso manual/);
});

test("apoio fica somente nas ações do AJA, sem duplicação na assinatura",()=>{
 const assinatura=read("components/AssinaturaInstitucional.tsx");
 assert.doesNotMatch(assinatura,/Quero apoiar|href="\/loja"/);
 const rodape=read("components/RodapeEcossistema.tsx");
 const acoes=rodape.slice(rodape.indexOf("<nav id="),rodape.indexOf("</nav>"));
 assert.match(acoes,/Apoiar/);
 assert.match(acoes,/base\+"\/loja":"\/loja"/);
});
