// The outside services that need an account: WhatsApp (Meta), email (any Gmail inbox) and a relay for calls.
// Each stays off until its secrets are set. WhatsApp only goes out from the one office named in LIVE_OFFICE.
import nodeCrypto from "node:crypto";

const hmac = (key, text) => nodeCrypto.createHmac("sha256", key).update(text).digest("hex");
const same = (a, b) => a.length === b.length && nodeCrypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const live = (env, office) => ({
  whatsapp: env.LIVE_OFFICE === office && !!(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_ID && env.WHATSAPP_APP_SECRET),
  email: (env.LIVE_OFFICE === office || !!env.EMAIL_BOX) && !!(env.EMAIL_URL && env.WEBHOOK_SECRET),
});
// With EMAIL_BOX, one Gmail inbox serves every office: each has an address of its own in it, college+<office>@gmail.com.
export const mailbox = (env, office) => (env.EMAIL_BOX && live(env, office).email ? env.EMAIL_BOX.replace("@", `+${office}@`) : "");

// Our own signature, used by the Gmail script and by any small relay in front of a provider.
export const signedByUs = (env, office, raw, sig) => !!env.WEBHOOK_SECRET && same(hmac(env.WEBHOOK_SECRET, office + "." + raw), sig || "");
// Meta signs every webhook with the app secret.
export const signedByMeta = (env, raw, sig) => same("sha256=" + hmac(env.WHATSAPP_APP_SECRET, raw), sig || "");

// Meta opens a webhook with a one-time question. The answer is the number it sent, if the token matches.
export function handshake(env, q) {
  const ok = q.get("hub.mode") === "subscribe" && !!env.WHATSAPP_VERIFY_TOKEN && same(hmac("v", q.get("hub.verify_token") || ""), hmac("v", env.WHATSAPP_VERIFY_TOKEN));
  return ok ? (q.get("hub.challenge") || "").replace(/\D/g, "").slice(0, 40) : null;
}
// One webhook can hold several messages. Delivery reports hold none.
export const whatsappMessages = (body) =>
  (body?.entry || []).flatMap((e) => e.changes || []).flatMap(({ value: v = {} }) =>
    (v.messages || []).map((m) => ({
      id: String(m.id),
      payload: { entry: [{ changes: [{ value: { contacts: (v.contacts || []).filter((c) => c.wa_id === m.from), messages: [{ from: String(m.from), text: { body: m.text?.body || m.button?.text || `Sent a ${m.type || "message"}` } }] } }] }] },
    })));

// What became of messages sent earlier. 2 is delivered, 3 is read, and -1 means that WhatsApp could not deliver it.
export const whatsappReports = (body) =>
  (body?.entry || []).flatMap((e) => e.changes || []).flatMap(({ value: v = {} }) => (v.statuses || []).map((s) => ({ id: String(s.id), st: { delivered: 2, read: 3, failed: -1 }[s.status] || 0 }))).filter((s) => s.st);

export const WHATSAPP_WINDOW = 24 * 3600e3; // Meta allows ordinary replies for a day after the student's last message

const post = async (url, headers, body) => {
  let r;
  try { r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body, signal: AbortSignal.timeout(15000) }); } catch { return { ok: false, status: 0 }; }
  return r;
};
// `ready` is a message approved beforehand: its name, and the words for its blanks. Gives back WhatsApp's own number for the message,
// so that its later reports (delivered, read) can be matched to it.
export async function sendWhatsApp(env, to, text, ready) {
  const what = ready ? { type: "template", template: { name: ready.name, language: { code: "en" }, components: [{ type: "body", parameters: ready.blanks.map((t) => ({ type: "text", text: t })) }] } } : { type: "text", text: { body: text } };
  const r = await post(`${env.WHATSAPP_URL || "https://graph.facebook.com/v23.0"}/${env.WHATSAPP_PHONE_ID}/messages`, { authorization: "Bearer " + env.WHATSAPP_TOKEN }, JSON.stringify({ messaging_product: "whatsapp", to, ...what }));
  if (!r.ok) { console.error("WhatsApp refused a message", r.status); return ""; }
  try { return String((await r.json()).messages[0].id); } catch { return "sent"; }
}
async function toInbox(env, office, order) {
  const mail = JSON.stringify({ office, ...order, ts: Date.now() });
  const r = await post(env.EMAIL_URL, {}, JSON.stringify({ mail, sig: hmac(env.WEBHOOK_SECRET, office + "." + mail) }));
  return r.ok ? (await r.text()).trim() : "";
}
export async function sendEmail(env, office, to, subject, text) {
  const ok = (await toInbox(env, office, { to, subject, text, replyTo: mailbox(env, office) || undefined })) === "sent";
  if (!ok) console.error("The email script refused a message");
  return ok;
}
export const checkInbox = (env, office) => toInbox(env, office, { check: true }); // looks for new mail now instead of within the minute
// Voice and video normally run straight between two browsers. If a network blocks that, Cloudflare's relay carries them.
export async function iceServers(env) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return [];
  const r = await post(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { authorization: "Bearer " + env.TURN_KEY_TOKEN }, JSON.stringify({ ttl: 3600 }));
  return r.ok ? (await r.json()).iceServers || [] : [];
}
