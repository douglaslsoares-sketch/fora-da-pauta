const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");

test("publicações não exibem o cartão institucional concorrendo com o conteúdo",()=>{
 const editorial=read("app/editoriais/[slug]/page.tsx");
 const mentira=read("app/mentira/[id]/page.tsx");
 for(const fonte of [editorial,mentira])assert.doesNotMatch(fonte,/AssinaturaInstitucional|Receba nossas publicações|Quero apoiar/);
 assert.match(editorial,/<EditorialComentarios/);
 assert.match(mentira,/<Comentarios/);
 assert.doesNotMatch(read("app/editoriais/layout.tsx"),/ConviteCanalWhatsApp/);
 const rodape=read("components/RodapeEcossistema.tsx");
 const acoes=rodape.slice(rodape.indexOf("<nav id="),rodape.indexOf("</nav>"));
 assert.doesNotMatch(acoes,/Conhecer o Fora da Pauta/);
 assert.match(acoes,/\/espaco-de-escuta\?origem=/);
 assert.match(acoes,/<InstalarAplicativo compacto comAvisos/);
 assert.match(acoes,/corIcone="#FF7043"/);
});

test("a instalação principal preserva adesão voluntária e compartilhamento dentro do AJA",()=>{
 assert.match(read("components/MenuPrincipal.tsx"),/<CanalAvisos modo="instalacao" previa=\{process.env.VERCEL_ENV !== "production"\}/);
 const rodape=read("components/RodapeEcossistema.tsx");
 assert.match(rodape,/<InstalarAplicativo compacto comAvisos corIcone="#FF7043" redirecionarParaInicio=\{!apresentacao\}/);
 assert.match(rodape,/<BotaoCompartilharWhatsApp mensagem=\{url\}/);
 const instalacao=read("components/InstalarAplicativo.tsx");
 assert.match(instalacao,/window\.location\.assign\("\/\?acao=instalar#menu"\)/);
 assert.match(instalacao,/if \(instalado !== false \|\| oculto\) return null/);
 assert.match(instalacao,/getInstalledRelatedApps/);
 assert.match(instalacao,/addEventListener\("appinstalled", instaladoAgora\)/);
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
 for(const path of ["app/editoriais/[slug]/page.tsx","app/mentira/[id]/page.tsx"])assert.doesNotMatch(read(path),/AssinaturaInstitucional|Quero apoiar|href="\/loja"/);
 const rodape=read("components/RodapeEcossistema.tsx");
 const acoes=rodape.slice(rodape.indexOf("<nav id="),rodape.indexOf("</nav>"));
 assert.match(acoes,/Apoiar/);
 assert.match(acoes,/base\+"\/loja":"\/loja"/);
});
