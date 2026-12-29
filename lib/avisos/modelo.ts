import { ECDH } from "node:crypto";

export type InscricaoPush = { endpoint: string; keys: { p256dh: string; auth: string } };
export type AvisoPush = { tipo: "publicacao" | "teste"; id: string; titulo: string; url: string };

// Apenas serviços Web Push conhecidos; nunca se usa um endereço arbitrário fornecido pelo cliente.
export function endpointAvisos(valor: unknown): string | null {
  if (typeof valor !== "string" || valor.length > 2048) return null;
  try {
    const u = new URL(valor);
    if (u.protocol !== "https:" || u.username || u.password || u.port || u.hash || u.pathname === "/") return null;
    const h = u.hostname;
    if (h === "fcm.googleapis.com" && (u.pathname.startsWith("/fcm/send/") || u.pathname.startsWith("/wp/"))) return u.href;
    if (h === "updates.push.services.mozilla.com" && u.pathname.startsWith("/wpush/")) return u.href;
    if (h === "web.push.apple.com" || h.endsWith(".push.apple.com")) return u.href;
    if (h.endsWith(".notify.windows.com")) return u.href;
  } catch { /* endereço inválido */ }
  return null;
}

function chave(val: unknown, tamanho: number) {
  if (typeof val !== "string" || !/^[A-Za-z0-9_-]+$/.test(val)) return null;
  const b = Buffer.from(val, "base64url");
  return b.length === tamanho && b.toString("base64url") === val ? b : null;
}

export function validarInscricao(valor: unknown): InscricaoPush | null {
  if (!valor || typeof valor !== "object") return null;
  const s = valor as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = endpointAvisos(s.endpoint);
  const publica = chave(s.keys?.p256dh, 65);
  const auth = chave(s.keys?.auth, 16);
  if (!endpoint || !publica || publica[0] !== 4 || !auth) return null;
  try { ECDH.convertKey(publica, "prime256v1"); } catch { return null; }
  return { endpoint, keys: { p256dh: publica.toString("base64url"), auth: auth.toString("base64url") } };
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function avisoPublicacao(tipo: "editorial" | "mentira", id: string, titulo: string): AvisoPush {
  if (!uuid.test(id) || !titulo.trim()) throw Error("Publicação inválida.");
  return { tipo: "publicacao", id: tipo + "-" + id, titulo: titulo.trim().slice(0, 180), url: (tipo === "editorial" ? "/editoriais/" : "/mentira/") + id };
}
export const avisoTeste: AvisoPush = { tipo: "teste", id: "teste", titulo: "Os avisos do Fora da Pauta estão funcionando neste aparelho.", url: "/#menu" };
