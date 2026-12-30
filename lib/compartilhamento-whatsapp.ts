/** Link de reserva no próprio site: não encaminha à loja nem ao WhatsApp Business. */
export function alternativaWhatsApp(mensagem: string) {
  return "/compartilhar/whatsapp?texto=" + encodeURIComponent(mensagem);
}

/** No Android, o pacote com.whatsapp identifica o WhatsApp Messenger, não o Business. */
export function intentWhatsAppMessenger(mensagem: string, origem: string) {
  const reserva = new URL(alternativaWhatsApp(mensagem), origem).href;
  return "intent://send?text=" + encodeURIComponent(mensagem)
    + "#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url="
    + encodeURIComponent(reserva) + ";end";
}

/** Acionado somente pelo clique do visitante. */
export async function compartilharWhatsApp(mensagem: string) {
  const reserva = alternativaWhatsApp(mensagem);
  const ua = navigator.userAgent;
  const android = /Android/i.test(ua);
  const movel = android || /iPhone|iPad|iPod|Mobile/i.test(ua)
    || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);

  if (android && /Chrome|Chromium|SamsungBrowser|EdgA/i.test(ua)) {
    window.location.href = intentWhatsAppMessenger(mensagem, window.location.origin);
    return;
  }

  if (movel) {
    // O iOS e outros navegadores não permitem selecionar um pacote Android.
    // A lista nativa deixa a pessoa escolher o WhatsApp Messenger.
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: mensagem });
        return;
      } catch (erro) {
        if (erro instanceof DOMException && erro.name === "AbortError") return;
      }
    }
    window.location.href = reserva;
    return;
  }

  window.open("https://web.whatsapp.com/send?text=" + encodeURIComponent(mensagem), "_blank", "noopener,noreferrer");
}
