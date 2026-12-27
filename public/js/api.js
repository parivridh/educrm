// Talks to the server. Each device holds a private key the browser refuses to export,
// and every request is signed with it.
export const office = location.pathname.split("/")[2] || "";
const slot = new URLSearchParams(location.search).get("as") || "";
const SKEY = `educrm:${office}:${slot}`;
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
let skew = 0, last = 0;

function db() {
  return new Promise((ok, no) => {
    const r = indexedDB.open("educrm", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("devices");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
const store = async (mode, fn) => {
  const d = await db();
  return new Promise((ok, no) => { const q = fn(d.transaction("devices", mode).objectStore("devices")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
};
export const device = () => store("readonly", (s) => s.get(office));

export class ApiError extends Error { constructor(status, data) { super(data.error || "Something went wrong."); this.status = status; this.gate = data.gate; this.now = data.now; } }

async function call(method, path, body, headers = {}, id = office) {
  let r;
  try { r = await fetch(`/api/${id}${path}`, { method, headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers }, body }); }
  catch { throw new ApiError(0, { error: "No connection. Check your internet and try again." }); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, data);
  return data;
}
// A student's own photo of a document. It is sent as it is, not as words.
export const photo = (path, blob, headers) => call("POST", path, blob, { ...headers, "content-type": "image/jpeg" });
export const open = (method, path, data, headers) => call(method, path, data && JSON.stringify(data), headers);

const label = () => {
  const u = navigator.userAgent;
  const os = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android phone" : /Windows/.test(u) ? "Windows PC" : /Mac/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux PC" : "Device";
  const br = /Edg\//.test(u) ? "Edge" : /Firefox/.test(u) ? "Firefox" : /Chrome/.test(u) ? "Chrome" : /Safari/.test(u) ? "Safari" : "browser";
  return `${os}, ${br}`;
};
export async function register(boot, id = office) {
  const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const pubkey = await crypto.subtle.exportKey("jwk", keys.publicKey);
  const d = await call("POST", "/device", JSON.stringify({ pubkey, label: label(), boot }), {}, id);
  await store("readwrite", (s) => s.put({ id: d.id, key: keys.privateKey }, id));
  return d.id;
}
export async function createOffice(name, pass) {
  const r = await fetch("/api/office", { method: "POST", body: JSON.stringify({ name, pass }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Could not open a demo office. Please try again.");
  const o = await r.json();
  await register(o.boot, o.id);
  return o;
}
const sign = async (text, key) => b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key || (await device()).key, enc.encode(text)));
// What proves a request: the login, the time, and a signature over the exact request made by this device's key.
// No two requests carry the same time, because the server takes each signed request once.
const tick = () => (last = Math.max(last + 1, Date.now() + skew));
export async function seal(method, path, raw = "", { ts = tick(), key } = {}) {
  const digest = hex(await crypto.subtle.digest("SHA-256", enc.encode(raw)));
  return { authorization: "Bearer " + sessionStorage.getItem(SKEY), "x-ts": String(ts), "x-sig": await sign(`${method} ${path} ${ts} ${digest}`, key), ...outside() };
}

export async function door() {
  const d = await device().catch(() => null);
  const r = await open("GET", "/door/" + (d?.id || "none"), null, outside());
  skew = r.now - Date.now();
  return r;
}
export const outside = (on) => {
  const k = `educrm:out:${office}:${slot}`;
  if (on !== undefined) on ? sessionStorage.setItem(k, "1") : sessionStorage.removeItem(k);
  return sessionStorage.getItem(k) ? { "x-demo-outside": "1" } : {};
};
export async function proof(path, extra = {}, { headers = outside(), key, id } = {}) {
  const { nonce } = await open("POST", "/challenge", {});
  const d = await device();
  return open("POST", path, { ...extra, nonce, device: id || d?.id, sig: await sign(`${path} ${office} ${nonce} ${extra.user || ""}`, key) }, headers);
}
export const guess = () => b64(crypto.getRandomValues(new Uint8Array(24)));
export const newKey = async () => (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"])).privateKey;
// Can this computer's key be read out? The browser has to say no.
export const sealed = async () => { const k = (await device())?.key; return !!k && !k.extractable && crypto.subtle.exportKey("jwk", k).then(() => false, () => true); };
export const relocate = () => proof("/relocate");
// Demo offices ask for two more things after the PIN. The sign-in screen passes `steps` to draw them; anything
// that signs in by itself (the tour, the ?as= shortcut) answers them straight away.
export async function login(user, pin, steps) {
  let r = await proof("/login", { user, pin });
  if (r.step === "app" && !steps) throw new Error("This account asks for a code from an app. Sign in here.");
  if (r.step) {
    const allow = () => proof("/login", { user, pin, allow: true });
    const code = steps ? await steps(r, allow) : (r.needsOk && (await allow()), r.demoCode);
    r = await proof("/login", { user, pin, code });
  }
  sessionStorage.setItem(SKEY, r.token);
  return r.user;
}
export const signedIn = () => !!sessionStorage.getItem(SKEY);
export const forget = () => sessionStorage.removeItem(SKEY);

export async function api(method, path, data, second) {
  const raw = data ? JSON.stringify(data) : "";
  try { return await call(method, path, raw || undefined, await seal(method, path, raw)); }
  catch (e) {
    if (!e.now || second) throw e;
    skew = e.now - Date.now(); last = 0; // this computer's clock drifted: match the server's and sign again
    return api(method, path, data, true);
  }
}

// A live line that reconnects by itself.
export function live(kind, getTicket, onMessage, onState = () => {}) {
  let ws, tries = 0, stopped = false, timer;
  const go = async () => {
    try {
      const t = await getTicket();
      if (stopped) return;
      ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/${office}/live?k=${kind}&t=${encodeURIComponent(t)}`);
      ws.onopen = () => { tries = 0; onState(true); };
      ws.onmessage = (e) => onMessage(JSON.parse(e.data));
      ws.onclose = () => { if (!stopped) { onState(false); again(); } }; // a line we closed ourselves can take a while to end, and by then a new one is up
    } catch (e) { [401, 403, 404].includes(e.status) ? onState(false, e) : again(); }
  };
  const again = () => { if (!stopped) timer = setTimeout(go, Math.min(1000 * 2 ** tries++, 15000)); };
  // The browser knows first when the network goes and when it is back. The old line can look open long after it is dead.
  const lost = () => !stopped && onState(false), back = () => { if (stopped) return; clearTimeout(timer); if (ws) { ws.onclose = null; ws.close(); } tries = 0; go(); };
  addEventListener("offline", lost); addEventListener("online", back); go();
  return { send: (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)), stop: () => { stopped = true; removeEventListener("offline", lost); removeEventListener("online", back); clearTimeout(timer); ws?.close(); } };
}
