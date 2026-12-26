// A small client that signs requests the way a registered browser does. Shared by the tests and the cost check.
import assert from "node:assert/strict";
export const BASE = process.env.BASE || "http://127.0.0.1:8799";
export const PIN = "246810";
const enc = new TextEncoder(), b64 = (b) => Buffer.from(b).toString("base64url");
const sha = async (s) => Buffer.from(await crypto.subtle.digest("SHA-256", enc.encode(s))).toString("hex");
export const raw = async (method, path, body, headers = {}) => { const r = await fetch(BASE + path, { method, headers, body }); const text = await r.text(); let json; try { json = JSON.parse(text); } catch {} return { status: r.status, text, json }; };
export const post = (path, data, headers) => raw("POST", path, JSON.stringify(data), headers);

const EC = { name: "ECDSA", namedCurve: "P-256" }, holder = (id, key) => ({ id, sign: async (t) => b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(t))) });
export async function device(id, boot, keep) {
  const k = await crypto.subtle.generateKey(EC, true, ["sign", "verify"]);
  const r = await post(`/api/${id}/device`, { pubkey: await crypto.subtle.exportKey("jwk", k.publicKey), label: "Test", boot });
  return { ...holder(r.json.id, k.privateKey), ...(keep && { saved: JSON.stringify({ id: r.json.id, jwk: await crypto.subtle.exportKey("jwk", k.privateKey) }) }) };
}
export const savedDevice = async (text) => { const { id, jwk } = JSON.parse(text); return holder(id, await crypto.subtle.importKey("jwk", jwk, EC, false, ["sign"])); };
export async function login(office, dev, user, { pin = PIN, headers } = {}) {
  const ask = async (extra) => {
    const { nonce } = (await post(`/api/${office}/challenge`, {})).json;
    return post(`/api/${office}/login`, { user, pin, ...extra, nonce, device: dev.id, sig: await dev.sign(`/login ${office} ${nonce} ${user}`) }, headers);
  };
  const r = await ask();
  if (!r.json?.step) return r;
  if (r.json.needsOk) await ask({ allow: true }); // demo offices: the manager allows, then the code from the phone
  return ask({ code: r.json.demoCode });
}
let last = 0;
const tick = () => (last = Math.max(last + 1, Date.now())); // like the browser, never the same time twice
export async function signed(office, dev, token, method, path, data, extra = {}, ts = tick()) {
  const body = data ? JSON.stringify(data) : "";
  const headers = { authorization: "Bearer " + token, "x-ts": String(ts), "x-sig": await dev.sign(`${method} ${path} ${ts} ${await sha(body)}`), ...extra };
  return { headers, body, ...(await raw(method, `/api/${office}${path}`, body || undefined, headers)) };
}
export async function setup() {
  const r = await post("/api/office", {}); assert.equal(r.status, 200, r.text);
  const o = r.json, dev = await device(o.id, o.boot);
  const who = async (u) => { const t = (await login(o.id, dev, u)).json.token; return (m, p, d, x) => signed(o.id, dev, t, m, p, d, x); };
  return { id: o.id, boot: o.boot, dev, who };
}
// Opens the live line. `got` collects every message, and `until` waits for the first one that fits.
export function socket(office, kind, ticket) {
  const got = [], waiting = new Set(), ws = new WebSocket(`${BASE.replace(/^http/, "ws")}/api/${office}/live?k=${kind}&t=${encodeURIComponent(ticket)}`);
  ws.onmessage = (e) => { const m = JSON.parse(e.data); got.push(m); for (const w of waiting) if (w.test(m)) { waiting.delete(w); w.ok(m); } };
  const until = (test, ms = 3000) => { const hit = got.find(test); if (hit) return Promise.resolve(hit); return new Promise((ok, no) => { const w = { test, ok }; waiting.add(w); setTimeout(() => waiting.delete(w) && no(new Error("Nothing arrived")), ms); }); };
  return new Promise((ok, no) => { ws.onopen = () => ok({ ws, got, until, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() }); ws.onerror = () => no(new Error("The live line was refused")); });
}
export const line = async (o, ask) => socket(o.id, "staff", (await ask("POST", "/ticket")).json.ticket);
