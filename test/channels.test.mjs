// Checks the real WhatsApp and email connections against a stand-in provider, with demo mode off.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { raw, post, device, savedDevice, login, signed, BASE } from "./client.mjs";
const { OFFICE: id, DEVICE, SECRET_PIN: pin, MOCK } = process.env, hmac = (k, t) => createHmac("sha256", k).update(t).digest("hex");
const dev = await savedDevice(DEVICE), token = (await login(id, dev, "vikram", { pin })).json.token, boss = (m, p, d) => signed(id, dev, token, m, p, d);
// Other test files use the same stand-in at the same time, so only what this office sent is counted.
const sent = async () => (await (await fetch(MOCK + "/sent")).json()).filter((x) => x.url !== "/gmail" || x.body.includes(id)), state = async () => (await boss("GET", "/state")).json, find = async (name) => (await state()).leads.find((l) => l.name === name);
const PHONE = "919000000001", MAIL = "real.student@example.org";
const meta = (text, mid = "wamid." + Math.random(), from = PHONE) => JSON.stringify({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { contacts: [{ wa_id: from, profile: { name: "Whats Student" } }], messages: [{ id: mid, from, type: "text", text: { body: text } }] } }] }] });
const hook = (body, key = "app-secret") => raw("POST", `/hooks/${id}/whatsapp`, body, { "x-hub-signature-256": "sha256=" + hmac(key, body) });

test("the server restarted with new settings and kept the office", async () => { const s = await state(); assert.ok(s.leads.length > 30); assert.deepEqual(s.real, { whatsapp: true, email: true }); });
test("with demo mode off, the PIN is hidden and nothing can be simulated or moved", async () => {
  assert.equal((await raw("GET", `/api/${id}/door/${dev.id}`)).json.pin, "");
  assert.equal((await boss("POST", "/simulate", { channel: "sms" })).status, 404);
  const { nonce } = (await post(`/api/${id}/challenge`, {})).json;
  assert.equal((await post(`/api/${id}/relocate`, { nonce, device: dev.id, sig: await dev.sign(`/relocate ${id} ${nonce} `) })).status, 403);
});
test("with demo mode off, the demo PIN opens nothing, and a new office starts empty with a PIN of its own", async () => {
  assert.equal((await login(id, dev, "vikram")).status, 403); assert.equal((await login(id, dev, "ananya")).status, 403);
  assert.equal((await boss("POST", "/unlock", { user: "ananya", pin: "246810" })).status, 400);
  assert.equal((await boss("POST", "/unlock", { user: "ananya", pin: "135791" })).status, 200); assert.equal((await login(id, dev, "ananya", { pin: "135791" })).status, 200);
  const o = (await post("/api/office", { name: "Sunita Rao" })).json, d = await device(o.id, o.boot), door = (await raw("GET", `/api/${o.id}/door/${d.id}`)).json;
  assert.match(o.pin, /^\d{6}$/); assert.equal(o.username, "sunita.rao"); assert.deepEqual(door.staff, [], "the sign-in page does not say who works here"); assert.equal(door.pin, "");
  const t = (await login(o.id, d, o.username, { pin: o.pin })).json.token; assert.deepEqual((await signed(o.id, d, t, "GET", "/state")).json.leads, []);
});
test("Meta's handshake needs the right token", async () => {
  const ask = (t) => raw("GET", `/hooks/${id}/whatsapp?hub.mode=subscribe&hub.verify_token=${t}&hub.challenge=12345`);
  assert.equal((await ask("verify-me")).text, "12345"); assert.equal((await ask("guess")).status, 403);
});
test("a forged WhatsApp message is refused, a real one arrives once", async () => {
  const body = meta("Is the hostel open?", "wamid.same");
  assert.equal((await hook(body, "wrong")).status, 401); assert.equal(await find("Whats Student"), undefined);
  for (let i = 0; i < 3; i++) assert.equal((await hook(body)).status, 200);
  const l = await find("Whats Student"), t = (await boss("GET", `/lead/${l.id}`)).json.events.filter((e) => e.dir === "in");
  assert.equal(t.length, 1); assert.equal(t[0].sim, 0); assert.ok(!JSON.stringify(l).includes(PHONE));
  assert.equal((await hook(JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: "x", status: "read" }] } }] }] }))).status, 200);
});
test("a reply really goes to WhatsApp, and staff still see no number", async () => {
  const l = await find("Whats Student"), n = (await sent()).length, r = await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", text: "Yes, it is open." });
  assert.equal(r.status, 200); const m = (await sent())[n], b = JSON.parse(m.body);
  assert.equal(m.url, "/graph/555/messages"); assert.equal(m.auth, "Bearer meta-token"); assert.equal(b.to, PHONE); assert.equal(b.text.body, "Yes, it is open.");
  assert.ok(!r.text.includes(PHONE));
});
test("a ready message goes out under its approved name, with only the blanks filled in", async () => {
  const l = await find("Whats Student"), n = (await sent()).length; assert.equal((await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", template: "documents" })).status, 200);
  const b = JSON.parse((await sent())[n].body); assert.equal(b.type, "template"); assert.equal(b.template.name, "documents"); const [name, course, link, who] = b.template.components[0].parameters.map((p) => p.text); assert.deepEqual([name, course, who], ["Whats", "your course", "Vikram Sethi"]); assert.match(link, /\/e\/\w{12}#d=[\w-]{20}$/, "with a private link to their own page");
});
test("only a ready message may open a conversation with a student who agreed but never wrote on WhatsApp", async () => {
  await post(`/api/${id}/enquire`, { name: "Quiet Student", phone: "1777700003", consent: true }); const l = await find("Quiet Student"), n = (await sent()).length;
  await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", text: "Hello" }); assert.equal((await sent()).length, n);
  await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", template: "hello" }); const b = JSON.parse((await sent())[n].body); assert.equal(b.to, "911777700003"); assert.equal(b.type, "template");
});
test("WhatsApp's own reports say whether a message was delivered and read, and never go backwards", async () => {
  const l = await find("Whats Student"), n = (await sent()).length; await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", text: "See you on Monday." });
  const mid = (await sent())[n].id, report = (status, key) => hook(JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: mid, status }] } }] }] }), key), state = async () => (await boss("GET", `/lead/${l.id}`)).json.events.at(-1).st;
  assert.equal(await state(), null); assert.equal((await report("read", "wrong")).status, 401); assert.equal(await state(), null);
  await report("delivered"); assert.equal(await state(), 2); await report("read"); assert.equal(await state(), 3); await report("delivered"); assert.equal(await state(), 3);
});
test("a student who writes while nobody is at the desk really hears back on WhatsApp, once", async () => {
  const n = (await sent()).length, from = "919000000077"; for (const text of ["Anyone there?", "Hello?"]) await hook(meta(text, undefined, from));
  const out = (await sent()).slice(n).map((x) => JSON.parse(x.body)).filter((b) => b.to === from); assert.equal(out.length, 1); assert.match(out[0].text.body, /We have your message/);
});
test("sample students never receive a real message", async () => {
  const s = await state(), l = s.leads.find((x) => x.consent.how === "Sample record"), n = (await sent()).length;
  for (const channel of ["whatsapp", "email"]) await boss("POST", `/lead/${l.id}/send`, { channel, text: "Hello" });
  assert.equal((await sent()).length, n); const out = (await boss("GET", `/lead/${l.id}`)).json.events.filter((e) => e.dir === "out" && e.text === "Hello"); assert.ok(out.length && out.every((e) => e.sim === 1));
});
test("if the provider fails, the counsellor is told and nothing is recorded as sent", async () => {
  await fetch(MOCK + "/fail", { method: "POST", body: id });
  const l = await find("Whats Student"), before = (await boss("GET", `/lead/${l.id}`)).json.events.length;
  assert.equal((await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", text: "Second reply" })).status, 502);
  await fetch(MOCK + "/fail", { method: "POST", body: "" });
  assert.equal((await boss("GET", `/lead/${l.id}`)).json.events.length, before);
});
test("the Gmail script and the server understand each other, both ways", async () => {
  // Runs the script itself, with stand-ins for Google's services.
  const calls = [], mails = [], read = []; const cache = new Map();
  const g = {
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({ SITE: BASE, OFFICE: id, SECRET: "hook-secret", ADDRESS: "admissions@college.in" }) }) },
    Utilities: { Charset: { UTF_8: 1 }, computeHmacSha256Signature: (t, k) => [...createHmac("sha256", k).update(t).digest()].map((b) => (b > 127 ? b - 256 : b)) },
    GmailApp: { search: (q) => (/^from/.test(q) ? [] : (calls.push(q), [{ getMessages: () => [{ isUnread: () => true, getId: () => "m1", getFrom: () => `"Mail Student" <${MAIL}>`, getSubject: () => "Fees", getPlainBody: () => "What is the fee?\nOn Sat, Dec 26, 2026 at 6:00 PM Admissions <x@gmail.com> wrote:\n> older mail", markRead: () => read.push(1), getTo: () => "admissions@college.in", getCc: () => "", getAttachments: () => [] }] }])), sendEmail: (...a) => mails.push(a) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, UrlFetchApp: { fetch: (url, o) => (calls.push({ url, o }), { getResponseCode: () => 200 }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k), put: (k, v) => cache.set(k, v) }) }, ContentService: { createTextOutput: (t) => t },
  };
  vm.runInNewContext(readFileSync("integrations/gmail.gs", "utf8"), g); g.collect();
  assert.ok(calls[0].includes("to:(admissions@college.in)")); const { url, o } = calls[1];
  assert.ok(!o.payload.includes("older mail"));
  for (let i = 0; i < 2; i++) assert.equal((await fetch(url, { method: "POST", headers: o.headers, body: o.payload })).status, 200);
  assert.equal((await fetch(url, { method: "POST", headers: { "x-signature": "0".repeat(64) }, body: o.payload })).status, 401);
  const l = await find("Mail Student"); assert.equal((await boss("GET", `/lead/${l.id}`)).json.events.filter((e) => e.dir === "in").length, 1);
  const n = (await sent()).length; assert.equal((await boss("POST", `/lead/${l.id}/send`, { channel: "email", text: "Two lakh a year." })).status, 200);
  const e = { postData: { contents: (await sent()).slice(n).find((x) => x.body.includes(MAIL)).body } }; // other tests use the same stand-in at the same time
  assert.equal(g.doPost(e), "sent"); assert.equal(g.doPost(e), "refused"); assert.equal(mails.length, 1); assert.equal(mails[0][0], MAIL); assert.equal(mails[0][1], "Re: Fees"); assert.ok(mails[0][2].startsWith("Two lakh a year."));
  assert.equal(g.doPost({ postData: { contents: JSON.stringify({ mail: JSON.stringify({ to: "x@y.z", ts: Date.now() }), sig: "bad" }) } }), "refused");
});
test("a second enquiry without an email does not switch off the first one's", async () => {
  const ask = (more) => post(`/api/${id}/enquire`, { name: "Twice Student", phone: "1777700001", consent: true, ...more });
  await ask({ email: "twice@example.org" }); await ask(); const l = await find("Twice Student"), n = (await sent()).length;
  assert.equal((await boss("POST", `/lead/${l.id}/send`, { channel: "email", text: "Hello" })).status, 200); assert.equal((await sent()).length, n + 1);
});
test("a student who never wrote on WhatsApp gets a ready message there, and never one that only looks sent", async () => {
  await post(`/api/${id}/enquire`, { name: "Never Wrote", phone: "1777700009", question: "Is there a hostel?", consent: true }); const l = await find("Never Wrote"), n = (await sent()).length;
  const free = await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", text: "Yes, there is a hostel." }); assert.equal(free.status, 400); assert.match(free.json.error, /ready message/); assert.equal((await sent()).length, n);
  const ok = await boss("POST", `/lead/${l.id}/send`, { channel: "whatsapp", template: "answer" }); assert.equal(ok.status, 200);
  assert.equal((await boss("GET", `/lead/${l.id}`)).json.events.filter((e) => e.ch === "whatsapp" && e.sim).length, 0, "nothing on this timeline pretends");
});
