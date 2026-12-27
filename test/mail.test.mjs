// One Gmail inbox serves every office. Each office has an address of its own in it: college+<office>@gmail.com.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { raw, post, device, login, signed, BASE } from "./client.mjs";
const { MOCK } = process.env, hmac = (k, t) => createHmac("sha256", k).update(t).digest("hex");
// Other test files use the same stand-in at the same time, so only what this office sent is counted.
const sent = async () => (await (await fetch(MOCK + "/sent")).json()).filter((x) => x.url === "/gmail" && x.body.includes(o.id));
const o = (await post("/api/office", {})).json, dev = await device(o.id, o.boot, true);
const boss = await person("vikram"), ananya = await person("ananya");
async function person(user) { const { token } = (await login(o.id, dev, user)).json; return (m, p, d) => signed(o.id, dev, token, m, p, d); }
const write = (from, text, id = String(Math.random()), office = o.id, key = "hook-secret") => { const body = JSON.stringify({ id, from, subject: "Question", text }); return raw("POST", `/hooks/${office}/email`, body, { "x-signature": hmac(key, office + "." + body) }); };
const find = async (who, name) => (await who("GET", "/state")).json.leads.find((l) => l.name === name);

test("each office shows an address of its own", async () => {
  const s = (await ananya("GET", "/state")).json; assert.equal(s.mail, `college+${o.id}@gmail.com`); assert.equal(s.real.email, true);
});
test("a real email arrives once, masked, and the reply really leaves", async () => {
  assert.equal((await write('"Judge One" <judge.one@example.org>', "Is the hostel open?", "x", o.id, "wrong")).status, 401);
  for (let i = 0; i < 2; i++) assert.equal((await write('"Judge One" <judge.one@example.org>', "Is the hostel open?", "same")).status, 200);
  const l = await find(boss, "Judge One"), file = await boss("GET", `/lead/${l.id}`); assert.equal(file.json.events.filter((e) => e.dir === "in").length, 1); assert.ok(!file.text.includes("judge.one@"));
  const n = (await sent()).length; assert.equal((await boss("POST", `/lead/${l.id}/send`, { channel: "email", text: "Yes, it is open." })).status, 200);
  const m = JSON.parse(JSON.parse((await sent())[n].body).mail); assert.equal(m.to, "judge.one@example.org"); assert.equal(m.replyTo, `college+${o.id}@gmail.com`); assert.ok(m.text.startsWith("Yes, it is open."));
});
test("nobody can use a demo office to mail a stranger", async () => {
  await post(`/api/${o.id}/enquire`, { name: "Never Wrote", phone: "1777700009", email: "stranger@example.org", consent: true });
  const l = await find(boss, "Never Wrote"), n = (await sent()).length; await boss("POST", `/lead/${l.id}/send`, { channel: "email", text: "Hello" });
  assert.equal((await sent()).length, n);
});
test("the check asks the inbox to look now, and the new student goes to whoever is testing", async () => {
  const n = (await sent()).length, r = await ananya("POST", "/mail"); assert.equal(r.status, 200); assert.equal(r.json.lead, null);
  assert.equal(JSON.parse(JSON.parse((await sent())[n].body).mail).check, true);
  await write('"Judge Two" <judge.two@example.org>', "What is the fee?"); const l = await find(ananya, "Judge Two"); assert.ok(l);
  assert.equal((await ananya("POST", "/mail")).json.lead, l.id);
});
test("an office sends only a few real emails a day", async () => {
  const l = await find(boss, "Judge One"); let last; for (let i = 0; i < 21; i++) last = await boss("POST", `/lead/${l.id}/send`, { channel: "email", text: "Note " + i });
  assert.equal(last.status, 429);
});
test("the Gmail script finds the office in the address, answers in the same thread and refuses strangers", async () => {
  const posts = [], direct = [], replies = [], read = [], props = { SECRET: "hook-secret" }, cache = new Map(), me = `college+${o.id}@gmail.com`;
  const mail = (to, id, from = "Judge Three <judge.three@example.org>") => ({ isUnread: () => true, getId: () => id, getTo: () => to, getCc: () => "", getFrom: () => from, getSubject: () => "Fees", getAttachments: () => [{ getName: () => "marks.pdf" }], getPlainBody: () => "What is the fee?\nOn Sat, Dec 26, 2026 at 6:00 PM X <x@gmail.com> wrote:\n> older", markRead: () => read.push(id), reply: (t, x) => replies.push([t, x]) });
  const box = [mail(me, "m1"), mail("college@gmail.com", "m2")];
  const g = {
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => props, getProperty: (k) => props[k], setProperty: (k, v) => (props[k] = v) }) },
    Utilities: { Charset: { UTF_8: 1 }, computeHmacSha256Signature: (t, k) => [...createHmac("sha256", k).update(t).digest()].map((b) => (b > 127 ? b - 256 : b)) },
    GmailApp: { search: (q) => (/^from/.test(q) && !q.includes("three") ? [] : [{ getMessages: () => box }]), sendEmail: (...a) => direct.push(a) },
    UrlFetchApp: { fetch: (url, x) => (posts.push({ url, x }), { getResponseCode: () => 200 }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k), put: (k, v) => cache.set(k, v) }) }, ContentService: { createTextOutput: (t) => t }, console,
  };
  vm.runInNewContext(readFileSync("integrations/gmail.gs", "utf8"), g); g.collect();
  assert.equal(posts.length, 1, "mail for no office is left alone"); assert.ok(posts[0].url.endsWith(`/hooks/${o.id}/email`)); assert.ok(!posts[0].x.payload.includes("older")); assert.deepEqual(read, ["m1"]);
  assert.equal((await fetch(BASE + `/hooks/${o.id}/email`, { method: "POST", headers: posts[0].x.headers, body: posts[0].x.payload })).status, 200);
  assert.ok(await find(boss, "Judge Three"));
  const order = (m, key = "hook-secret") => { const text = JSON.stringify({ office: o.id, ts: Date.now(), ...m }); return { postData: { contents: JSON.stringify({ mail: text, sig: hmac(key, o.id + "." + text) }) } }; };
  const a = order({ to: "judge.three@example.org", replyTo: me, subject: "S", text: "Two lakh." });
  assert.equal(g.doPost(a), "sent"); assert.equal(g.doPost(a), "refused"); assert.equal(replies.length, 1); assert.equal(replies[0][1].replyTo, me);
  assert.equal(g.doPost(order({ to: "new@example.org", replyTo: me, subject: "S", text: "Hi" })), "sent"); assert.equal(direct.length, 1);
  assert.equal(g.doPost(order({ to: "x@y.z" }, "guess")), "refused"); assert.equal(g.doPost(order({ check: true })), "checked");
});
