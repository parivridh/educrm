// The office box: the same app on one PC inside the college.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { connect } from "node:tls";
import { BASE, raw, post, setup, line, device, login } from "./client.mjs";

// Everything on the disk as text. The database makes and removes small working files all the time, so one may be gone by the time it is opened.
const onDisk = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => { try { return readFileSync(join(e.parentPath, e.name), "latin1"); } catch (err) { if (err.code === "ENOENT") return ""; throw err; } });

test("Numbers and emails cannot be read from the files on the PC", async () => {
  const o = await setup(), phone = "1234509876", email = "very.private@example.com";
  const r = await post(`/api/${o.id}/enquire`, { name: "Disk Check", phone, email, course: "BBA", lang: "Kannada", question: "Where is my number kept?", consent: true });
  assert.equal(r.status, 200, r.text);
  const all = onDisk(join(process.env.BOX, "data"));
  assert.ok(all.some((t) => t.includes("Disk Check")), "the student was saved to this PC");
  assert.ok(!all.some((t) => t.includes(phone) || t.includes(email)), "no number or email in readable form");
});
test("A visitor cannot claim an office address", async () => {
  const far = process.env.ELSEWHERE; // a box whose office network is 10.9.8.0/24, and we are not on it
  const o = (await (await fetch(far + "/api/office", { method: "POST" })).json());
  for (const headers of [{}, { "cf-connecting-ip": "10.9.8.7" }, { "x-office-ip": "10.9.8.7" }, { "x-forwarded-for": "10.9.8.7" }]) {
    const d = await (await fetch(`${far}/api/${o.id}/door/none`, { headers })).json();
    assert.equal(d.network, false, JSON.stringify(headers));
  }
});
test("A refused live line cannot carry further requests past the door", async () => {
  const far = new URL(process.env.ELSEWHERE), o = await (await fetch(far + "api/office", { method: "POST" })).json(), ws = "upgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-version: 13\r\nsec-websocket-key: dGhlIHNhbXBsZSBub25jZQ==";
  const talk = (text) => new Promise((ok) => { let got = ""; const s = connect({ host: far.hostname, port: far.port, rejectUnauthorized: false }, () => s.write(text)); s.on("data", (d) => (got += d)).on("close", () => ok(got)).on("error", () => ok(got)); setTimeout(() => s.destroy(), 1500); });
  const sneaky = `GET /api/${o.id}/door/none HTTP/1.1\r\nhost: x\r\ncf-connecting-ip: 10.9.8.7\r\n\r\n`;
  const got = await talk(`GET /api/${o.id}/live?t=wrong HTTP/1.1\r\nhost: x\r\n${ws}\r\n\r\n${sneaky}`);
  assert.match(got, /^HTTP\/1\.1 403/); assert.ok(!got.includes('"network":true') && got.split("HTTP/1.1").length === 2, got);
  const named = await talk(`GET /api/${o.id}/door/none HTTP/1.1\r\nhost: x\r\nconnection: close, cf-connecting-ip, x-office-ip\r\n\r\n`);
  assert.match(named, /"network":false/);
});
test("Office networks set by IT cannot be changed from the app", async () => {
  const r = await post("/api/office", {}), o = r.json, dev = await device(o.id, o.boot);
  const { nonce } = (await post(`/api/${o.id}/challenge`, {})).json;
  const move = await post(`/api/${o.id}/relocate`, { nonce, device: dev.id, sig: await dev.sign(`/relocate ${o.id} ${nonce} `) });
  assert.equal(move.status, 403, move.text);
  assert.equal((await login(o.id, dev, "vikram")).status, 200);
});
test("Live updates work through the HTTPS door", async () => {
  const o = await setup(), l = await line(o, await o.who("vikram"));
  await l.until((m) => m.t === "state");
  await post(`/api/${o.id}/enquire`, { name: "Live Check", phone: "1234509877", course: "BBA", lang: "Hindi", question: "Hello?", consent: true });
  assert.ok(await l.until((m) => m.t === "fresh" && m.name === "Live Check")); l.close();
});
test("Another website cannot use the box, and the page keeps its safety headers", async () => {
  assert.equal((await raw("POST", "/api/office", "{}", { origin: "https://evil.example" })).status, 403);
  const page = await fetch(BASE + "/w/anything");
  assert.match(page.headers.get("content-security-policy"), /default-src 'self'/);
  assert.equal(page.headers.get("strict-transport-security"), null); // would lock people out of a home-made certificate
});
