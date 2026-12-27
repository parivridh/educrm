// Tries to break in. `npm test` starts a private copy of the app, runs this, and stops it again.
import test from "node:test";
import assert from "node:assert/strict";
import { leaksContact, leaksInPieces, redact, normalise, providerPayload } from "../src/gateway.js";
import { raw, post, device, login, signed, setup, line, socket } from "./client.mjs";
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const form = (o, data, headers) => post(`/api/${o.id}/enquire`, { name: "Test Student", phone: "1234567890", consent: true, ...data }, headers);
const mine = async (ask, i = 0) => (await ask("GET", "/state")).json.leads.filter((l) => l.phone && l.email)[i];

test("nobody gets student data without a login", async () => {
  const o = await setup();
  assert.equal((await raw("GET", `/api/${o.id}/state`)).status, 401);
  assert.equal((await raw("GET", `/api/${o.id}/verify`)).status, 401);
  assert.equal((await raw("GET", "/api/abcdefghjkmn/public")).status, 404);
});
test("a new device cannot sign in, and the setup code works once", async () => {
  const o = await setup();
  assert.equal((await login(o.id, await device(o.id), "vikram")).status, 403);
  assert.equal((await login(o.id, await device(o.id, o.boot), "vikram")).status, 403);
});
test("people sign in with a username, and a wrong one gets the same answer as a wrong PIN", async () => {
  const o = await setup(), wrong = (r) => [r.status, r.json];
  assert.equal((await login(o.id, o.dev, "Ananya.Rao")).json.user.id, "ananya");
  const nobody = await login(o.id, o.dev, "nobody.here"), pin = await login(o.id, o.dev, "ananya.rao", { pin: "111111" });
  assert.equal(nobody.status, 403); assert.deepEqual(wrong(nobody), wrong(pin), "a stranger cannot find out who works here");
  const v = await o.who("vikram"); assert.ok((await v("GET", "/state")).json.audit.some((a) => a.action === "Wrong username"), "the manager can see that someone tried");
  assert.equal((await v("POST", "/staff", { name: "Ananya  Rao", role: "counsellor", pin: "975310" })).status, 400, "two people cannot share a username");
});
test("a stolen login is useless on another device", async () => {
  const o = await setup(), token = (await login(o.id, o.dev, "ananya")).json.token, thief = await device(o.id);
  assert.equal((await signed(o.id, thief, token, "GET", "/state")).status, 401);
  assert.equal((await signed(o.id, o.dev, token, "GET", "/state")).status, 200);
});
test("a captured request cannot be replayed, altered or saved for later", async () => {
  const o = await setup(), ask = await o.who("ananya"), r = await ask("GET", "/state"), token = (await login(o.id, o.dev, "ananya")).json.token;
  assert.equal((await raw("GET", `/api/${o.id}/state`, undefined, r.headers)).status, 401);
  // The same signature can be written in many ways. None of them gets in.
  for (const sig of [r.headers["x-sig"] + "=", r.headers["x-sig"].replace(/-/g, "+").replace(/_/g, "/"), " " + r.headers["x-sig"] + "  ", r.headers["x-sig"].slice(0, 9) + "*" + r.headers["x-sig"].slice(9)]) assert.equal((await raw("GET", `/api/${o.id}/state`, undefined, { ...r.headers, "x-sig": sig })).status, 401);
  const s = await ask("POST", "/ticket");
  assert.equal((await raw("POST", `/api/${o.id}/logout`, undefined, s.headers)).status, 401);
  for (const late of [-9000, 9000]) { const old = await signed(o.id, o.dev, token, "GET", "/state", null, {}, Date.now() + late); assert.equal(old.status, 401); assert.ok(Math.abs(old.json.now - Date.now()) < 3000); }
});
test("off the office network, sign-in and live sessions both stop", async () => {
  const o = await setup(), home = { "x-demo-outside": "1" };
  assert.equal((await login(o.id, o.dev, "ananya", { headers: home })).status, 403);
  const ask = await o.who("ananya");
  assert.equal((await ask("GET", "/state", null, home)).json.gate, "network");
  assert.equal((await ask("GET", "/state")).status, 401);
});
test("five wrong PINs lock the account until a manager opens that one account", async () => {
  const o = await setup(), boss = await o.who("vikram"), come = async (pin) => (await login(o.id, o.dev, "ananya", { pin })).status;
  for (let i = 0; i < 5; i++) await come("000000");
  assert.equal(await come(), 403);
  await boss("POST", "/lock", { everyone: true }); await boss("POST", "/unlock", { everyone: true }); assert.equal(await come(), 403, "opening the whole office is not enough");
  await boss("POST", "/unlock", { user: "ananya" }); assert.equal(await come(), 200);
});
test("no role ever receives a full phone number or email, on any route or live line", async () => {
  const o = await setup(), boss = await o.who("vikram"), live = await line(o, boss); let all = "";
  await form(o, { email: "secret.person@example.com", question: "ring 1234567890", name: "Ring 1234567890" });
  for (const u of ["ananya", "kavita", "vikram"]) {
    const ask = await o.who(u), s = await ask("GET", "/state"); all += s.text;
    for (const l of s.json.leads.slice(0, 12)) all += (await ask("GET", `/lead/${l.id}`)).text;
  }
  await live.until((m) => m.t === "fresh"); all += JSON.stringify(live.got);
  assert.ok(!/1234567890|91[01]\d{9}|@example\.com|phone_enc|phone_ix/.test(all.replace(/"(ts|id|created|touched|due|now|when|wait)":\d+/g, "").replace(/"(id|hash|prev|owner|session)":"[^"]*"/g, "")), "someone saw contact data");
  assert.ok(!/\d ?•|•+ ?\d|[a-z]•|@[a-z]•/i.test(all), "not even part of a number or email");
});
test("staff have no way to type in a student's phone number or email, and trying is reported", async () => {
  const o = await setup(), a = await o.who("ananya"), v = await o.who("vikram"), l = await mine(a), number = { phone: "98765 43210" }, mail = { email: "someone@gmail.com" };
  for (const [p, d] of [["/walkin", { name: "Meera Nair", ...number }], ["/walkin", { name: "Meera Nair", ...mail }], [`/lead/${l.id}/edit`, number], [`/lead/${l.id}/edit`, mail]]) assert.equal((await a("POST", p, d)).status, 400, p);
  assert.equal((await v("POST", `/lead/${l.id}/edit`, number)).status, 400, "not even the manager"); assert.equal((await a("POST", "/find", { text: "98765 43210" })).status, 404, "nor look a number up");
  assert.equal((await v("GET", "/state")).json.alerts.filter((x) => x.action === "Blocked: tried to type in a student's number or email").length, 5);
  // Hiding it in another box does not work either.
  const r = (await a("POST", "/walkin", { name: "Meera 98765 43210", note: "Her number is 98765 43210" })).json, all = r.name + (await v("GET", "/lead/" + r.id)).text;
  assert.ok(!all.replace(/[\s()+-]/g, "").includes("9876543210"));
});
test("a counsellor cannot open a colleague's student or use manager tools", async () => {
  const o = await setup(), boss = await o.who("vikram"), c = await o.who("ananya");
  const other = (await boss("GET", "/state")).json.leads.find((l) => l.owner !== "ananya");
  assert.equal((await c("GET", `/lead/${other.id}`)).status, 403);
  assert.equal((await c("POST", `/lead/${other.id}/stage`, { stage: "Enrolled" })).status, 403);
  for (const [p, d] of [["/assign", { lead: other.id, to: "ananya" }], ["/unlock", { user: "ananya" }], ["/devices", { id: "x", status: "approved" }]]) assert.ok((await c("POST", p, d)).status >= 403, p);
  assert.equal((await c("POST", "/verify")).status, 403);
  assert.equal((await c("GET", "/state")).json.audit, undefined);
});
test("the live line opens once, and carries only what that person may see", async () => {
  const o = await setup(), c = await o.who("ananya"), boss = await o.who("vikram"), ticket = (await c("POST", "/ticket")).json.ticket;
  const live = await socket(o.id, "staff", ticket), top = await line(o, boss);
  await assert.rejects(socket(o.id, "staff", ticket));
  const all = (await boss("GET", "/state")).json.leads, theirs = all.find((l) => l.owner !== "ananya"), hers = all.find((l) => l.owner === "ananya" && l.phone);
  await boss("POST", `/lead/${theirs.id}/due`, { due: Date.now() + 1e6 });
  await c("GET", `/lead/${hers.id}`);
  await c("POST", `/lead/${hers.id}/send`, { channel: "sms", text: "A private reply" });
  assert.equal((await live.until((m) => m.lead?.id === hers.id && m.ev?.length)).ev[0].text, "A private reply");
  await top.until((m) => m.lead?.id === hers.id && m.lead.n.sms);
  assert.ok(!live.got.some((m) => m.lead?.id === theirs.id), "saw a colleague's student");
  assert.ok(!JSON.stringify(top.got).includes("A private reply"), "a manager saw a message without opening the student");
  assert.ok((await boss("GET", "/state")).json.audit.some((a) => a.action === "Opened a student" && a.who === "Ananya Rao"));
});
test("export locks the person, signing in again does not help, a manager can unlock", async () => {
  const o = await setup(), c = await o.who("ananya"), boss = await o.who("vikram");
  assert.equal((await c("POST", "/export")).status, 423);
  assert.equal((await c("GET", "/state")).status, 423);
  assert.equal((await (await o.who("ananya"))("GET", "/state")).status, 423);
  assert.equal((await boss("POST", "/export")).status, 403);
  await boss("POST", "/unlock", { user: "ananya" });
  assert.equal((await c("GET", "/state")).status, 200);
  assert.equal((await boss("POST", "/verify")).json.ok, true);
});
test("a locked or signed-out person's open screen goes silent at once", async () => {
  const o = await setup(), c = await o.who("ananya"), boss = await o.who("vikram"), screen = await line(o, c), l = (await screen.until((m) => m.t === "state")).s.leads.find((x) => x.phone && x.email);
  const ticket = (await c("POST", "/ticket")).json.ticket;
  await c("POST", "/export"); await screen.until((m) => m.t === "locked"); const n = screen.got.length;
  await boss("POST", `/lead/${l.id}/send`, { channel: "sms", text: "Anything secret" }); await form(o, { question: "New here", lang: "Kannada" }); await nap(150);
  assert.equal(screen.got.length, n, "a locked screen was sent something"); await assert.rejects(socket(o.id, "staff", ticket));
  await boss("POST", "/unlock", { user: "ananya" }); await screen.until((m) => m.t === "unlocked");
  await boss("POST", `/lead/${l.id}/due`, { due: Date.now() + 1e6 }); await screen.until((m) => m.lead?.id === l.id && m.lead.due > Date.now() + 9e5);
  await c("POST", "/logout"); await screen.until((m) => m.t === "out"); await nap(50); assert.ok(screen.ws.readyState > 1, "the line is shut");
});
test("a new PIN ends that person's other logins", async () => {
  const o = await setup(), here = await o.who("ananya"), there = await o.who("ananya"), boss = await o.who("vikram");
  assert.equal((await here("POST", "/pin", { old: "246810", pin: "975310" })).status, 200);
  assert.equal((await here("GET", "/state")).status, 200); assert.equal((await there("GET", "/state")).status, 401);
  await boss("POST", "/unlock", { user: "ananya", pin: "112233" }); assert.equal((await here("GET", "/state")).status, 401);
});
test("ringing a student is logged, even if the call is never reported", async () => {
  const o = await setup(), boss = await o.who("vikram"), portal = (await form(o, { question: "Hello" })).json.portal, h = { "x-portal": portal };
  const page = await socket(o.id, "student", (await post(`/api/${o.id}/me/ticket`, {}, h)).json.ticket), desk = await line(o, boss), l = (await desk.until((m) => m.t === "state")).s.leads.find((x) => x.name === "Test Student");
  desk.send({ t: "rtc", id: l.id, data: { ring: "call" } }); await page.until((m) => m.t === "rtc" && m.data.ring);
  assert.ok((await desk.until((m) => m.t === "audit" && m.row.action === "Rang a student")).row.target === "student:" + l.id); page.close(); desk.close();
});
test("opening student files too fast locks the account", async () => {
  const o = await setup(), lead = await o.who("kavita"), c = await o.who("ananya"), all = (await lead("GET", "/state")).json.leads;
  for (const l of all.filter((l) => l.owner !== "ananya").slice(0, 14)) await lead("POST", "/assign", { lead: l.id, to: "ananya" });
  const rush = async (ask) => { let n = 0; for (const l of (await ask("GET", "/state")).json.leads) { if ((await ask("GET", `/lead/${l.id}`)).status === 423) return n; n++; } };
  assert.equal(await rush(c), 15); assert.equal(await rush(lead), 15, "a team lead too");
});
test("the trap file locks whoever opens it, and nothing marks it as a trap", async () => {
  const o = await setup(), c = await o.who("ananya"), boss = await o.who("vikram"), s = await c("GET", "/state");
  assert.ok(!/trap|bait|fake/i.test(s.text));
  assert.equal((await c("GET", "/file/" + s.json.files[0].id)).status, 423);
  assert.equal((await c("GET", "/state")).status, 423);
  assert.equal((await boss("GET", "/state")).json.trap.who, "Ananya Rao");
});
test("numbers cannot be slipped into a message, whole or in pieces", async () => {
  for (const t of ["call 98765 43210", "+91-9876543210", "nine eight seven six five four three two one zero", "नौ आठ सात छह पांच चार तीन दो एक शून्य", "९८७६५४३२१०", "೯೮೭೬೫೪೩೨೧೦", "98\u200b76543210", "me@gmail.com", "me (at) gmail (dot) com"]) assert.ok(leaksContact(t), t);
  for (const t of ["98765/43210", "98765*43210", "9_8_7_6_5_4_3_2_1_0", "98, 76, 54, 32, 10", "98,765 43,210", "9️⃣8️⃣7️⃣6️⃣5️⃣4️⃣3️⃣2️⃣1️⃣0️⃣", "⑨⑧⑦⑥⑤④③②①⓪", "nine8seven6five4three2one0", "double nine eight seven six five four three two one", "9a8b7c6d5e4f3g2h1i0", "name@okhdfc", "riya at gmail dot com", "riya＠gmail.com", "priya123 at yahoo"]) assert.ok(leaksContact(t), t);
  for (const t of ["The fee is 1,25,000 for 2026-27", "Class starts 12/01/2027 at 9:30", "Your marks were 95.5", "Please come on 12-01-2027 10:30 am", "Fees are 1,25,000, 1,35,000 and 1,45,000", "62500, 62500, 62500", "Office hours 10:30-11:45, 2.00-4.30", "Admissions 15/01 - 20/01, results 25/01", "95%, 88%, 91.5%, 76%, 84%", "Room 214, Bengaluru 560076", "Write to us @college", "I'll look at Gmail later", "Your form number is 26120911"]) assert.ok(!leaksContact(t), t);
  assert.ok(leaksInPieces(["it starts with 98765", "then 43210"])); assert.ok(!leaksInPieces(["Bengaluru 560076", "Your form number is 26120911"]));
  assert.ok(leaksInPieces(["98765", "ok", "43210"]) && leaksInPieces(["nine eight seven six five", "four three two one zero"]));
  assert.ok(!leaksInPieces(["Rs 95000", "Rs 85000"]) && !leaksInPieces(["10 am", "11:30", "2027", "95%"]));
  assert.ok(!redact("ring 9876543210 or a@b.com").includes("98765"));
  const o = await setup(), c = await o.who("ananya"), l = await mine(c), say = (text) => c("POST", `/lead/${l.id}/send`, { channel: "whatsapp", text });
  assert.equal((await say("98765")).status, 200);
  assert.equal((await say("43210")).status, 400);
});
test("someone who types a known number sees nothing of that student and cannot erase them", async () => {
  const o = await setup(), c = await o.who("vikram"), first = (await form(o, { question: "My first question" })).json.portal, second = await form(o, { name: "Nosy Friend" });
  assert.deepEqual(Object.keys(second.json), ["portal"]);
  const me = { "x-portal": second.json.portal }, view = await raw("GET", `/api/${o.id}/me`, undefined, me);
  // Neither the student's name nor the counsellor's shows, so the page does not say that the number is known.
  assert.ok(view.text.includes("Nosy") && !/Test Student|My first question|"who"/.test(view.text)); assert.equal(view.json.counsellor, "");
  await post(`/api/${o.id}/me/chat`, { text: "Who am I?" }, me); assert.ok(!(await raw("GET", `/api/${o.id}/me`, undefined, me)).text.includes("Test Student"));
  const page = await socket(o.id, "student", (await post(`/api/${o.id}/me/ticket`, {}, me)).json.ticket), l = (await c("GET", "/state")).json.leads.find((x) => x.name === "Test Student"), log = (await c("GET", "/lead/" + l.id)).json.events;
  assert.ok(log.some((e) => e.who === "Nosy Friend") && log.some((e) => e.text.startsWith("New enquiry with a number or email we already have")), "the counsellor sees which name was typed");
  await c("POST", `/lead/${l.id}/send`, { channel: "chat", text: "Hello" }); const seen = await page.until((m) => m.t === "me" && m.me.counsellor);
  assert.ok(seen.me.chat.some((m) => m.text === "Hello") && !JSON.stringify(page.got).includes("Test Student")); page.close();
  assert.equal((await post(`/api/${o.id}/me/erase`, {}, me)).status, 200);
  assert.ok((await raw("GET", `/api/${o.id}/me`, undefined, { "x-portal": first })).text.includes("My first question"));
  assert.ok((await c("GET", "/state")).json.leads.some((l) => l.name === "Test Student"));
});
test("erasing removes the student everywhere, the log included, and the log still checks out", async () => {
  const o = await setup(), boss = await o.who("vikram"), portal = (await form(o, { name: "Erase Me" })).json.portal;
  const l = (await boss("GET", "/state")).json.leads.find((x) => x.name === "Erase Me"); await boss("GET", `/lead/${l.id}`);
  assert.equal((await post(`/api/${o.id}/me/erase`, {}, { "x-portal": portal })).status, 200);
  assert.equal((await raw("GET", `/api/${o.id}/me`, undefined, { "x-portal": portal })).status, 404);
  const s = await boss("GET", "/state");
  assert.ok(!s.text.includes("Erase Me") && s.json.audit.some((a) => a.on === "Erased student"));
  assert.equal((await boss("POST", "/verify")).json.ok, true);
});
test("every channel becomes one message on one student", async () => {
  const f = { phone: "911234567890", email: "a@example.com", name: "A", text: "Hello" };
  for (const ch of ["whatsapp", "sms", "email", "call", "video"]) { const m = normalise(ch, providerPayload(ch, f)); assert.equal(m.channel, ch); assert.ok(m.from.phone === f.phone || m.from.email === f.email); }
  const o = await setup(), boss = await o.who("vikram"), n = (await boss("GET", "/state")).json.leads.length;
  for (const name of ["Same Person", "Same P"]) await form(o, { name });
  assert.equal((await boss("GET", "/state")).json.leads.length, n + 1);
});
test("a student's page and the counsellor's screen talk live, and the counsellor sees no number", async () => {
  const o = await setup(), boss = await o.who("vikram"), portal = (await form(o, { question: "Hello" })).json.portal, h = { "x-portal": portal };
  const page = await socket(o.id, "student", (await post(`/api/${o.id}/me/ticket`, {}, h)).json.ticket), desk = await line(o, boss);
  const l = (await desk.until((m) => m.t === "state")).s.leads.find((x) => x.name === "Test Student"); assert.equal(l.online, true);
  await boss("GET", `/lead/${l.id}`); await boss("POST", `/lead/${l.id}/send`, { channel: "chat", text: "Welcome" });
  // The first reply brings the counsellor's name with it. Later ones are just the message.
  const first = await page.until((m) => m.t === "me" && m.me.counsellor); assert.equal(first.me.chat.at(-1).text, "Welcome"); assert.equal(page.got[0].me.counsellor, "");
  await boss("POST", `/lead/${l.id}/send`, { channel: "chat", text: "Anything else?" }); assert.equal((await page.until((m) => m.t === "msg" && m.m.dir === "out")).m.text, "Anything else?");
  page.send({ t: "type" }); await desk.until((m) => m.t === "type" && m.id === l.id);
  await post(`/api/${o.id}/me/chat`, { text: "12345" }, h); await post(`/api/${o.id}/me/chat`, { text: "67890" }, h);
  assert.ok((await desk.until((m) => m.ev?.some((e) => e.text === "[number hidden]"))));
  await post(`/api/${o.id}/me/chat`, { call: true }, h); assert.equal((await desk.until((m) => m.lead?.wch === "call")).lead.id, l.id);
  page.close(); assert.equal((await desk.until((m) => m.lead?.id === l.id && !m.lead.online)).lead.online, false);
});
test("webhooks are shut, other websites are refused, consent is required", async () => {
  const o = await setup();
  for (const ch of ["sms", "whatsapp", "email"]) assert.ok([401, 404].includes((await post(`/hooks/${o.id}/${ch}`, { sender: "1", message: "x" })).status)); // 401 where email is connected
  assert.equal((await form(o, {}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await form(o, { consent: false })).status, 400);
});
test("someone who opens many students and helps hardly any is reported once, and a busy helper is not", async () => {
  const o = await setup(), boss = await o.who("vikram"), seen = await line(o, boss), names = { quiet: "ananya", busy: "rohan" }, all = (await boss("GET", "/state")).json.leads;
  const alerts = async () => (await boss("GET", "/state")).json.audit.filter((a) => a.action === "Opened many students, helped few");
  for (const [way, id] of Object.entries(names)) {
    const ask = await o.who(id), theirs = all.filter((l) => l.owner === id).slice(0, 9);
    for (const l of all.filter((l) => !Object.values(names).includes(l.owner)).slice(0, 9 - theirs.length)) { await boss("POST", "/assign", { lead: l.id, to: id }); theirs.push(l); all.splice(all.indexOf(l), 1); }
    for (const [i, l] of theirs.entries()) {
      await ask("GET", "/lead/" + l.id); if (way === "busy" && i % 3 === 0) await ask("POST", `/lead/${l.id}/send`, { channel: "sms", text: "Hello" });
      if (way === "quiet") { await ask("POST", `/lead/${l.id}/send`, { channel: "note", text: "Looks busy" }); await ask("POST", `/lead/${l.id}/due`, { due: Date.now() + 1e6 }); } // reaches no student
      if (way === "quiet") assert.equal((await alerts()).length, i < 7 ? 0 : 1, `after ${i + 1}`);
    }
  }
  for (const l of all.slice(0, 10)) await boss("GET", "/lead/" + l.id); // a manager looking around is not snooping
  const found = await alerts(); assert.deepEqual(found.map((a) => [a.who, a.level]), [["Ananya Rao", "warn"]]);
  await seen.until((m) => m.t === "audit" && m.row.action === found[0].action); seen.close();
});
test("a manager can lock every screen at once, and opening the office leaves a thief locked", async () => {
  const o = await setup(), boss = await o.who("vikram"), thief = await o.who("ananya"), other = await o.who("rohan"), lead = await o.who("kavita"), screen = await line(o, other);
  assert.equal((await other("POST", "/lock", { everyone: true })).status, 403); await thief("POST", "/export");
  assert.ok((await boss("POST", "/lock", { everyone: true })).json.locked > 1); await screen.until((m) => m.t === "locked");
  for (const ask of [other, lead, await o.who("rohan")]) assert.equal((await ask("GET", "/state")).status, 423);
  assert.equal((await boss("GET", "/state")).status, 200, "the manager can still work");
  await form(o, { name: "During Lock" }); assert.ok((await boss("GET", "/state")).json.leads.find((l) => l.name === "During Lock").owner, "new students still get a counsellor");
  await boss("POST", "/unlock", { everyone: true }); await screen.until((m) => m.t === "unlocked"); screen.close();
  assert.equal((await other("GET", "/state")).status, 200); assert.equal((await lead("GET", "/state")).status, 200); assert.equal((await thief("GET", "/state")).status, 423);
  await boss("POST", "/lock", { user: "rohan" }); assert.equal((await other("GET", "/state")).status, 423); await boss("POST", "/unlock", { everyone: true }); assert.equal((await other("GET", "/state")).status, 423);
  assert.equal((await boss("POST", "/lock", { user: "vikram" })).status, 400, "a manager cannot lock themselves out");
});
test("the log names the entry that was changed, removed or sealed again", async () => {
  const o = await setup(), boss = await o.who("vikram"), c = await o.who("ananya"); await c("POST", "/export"); await boss("POST", "/unlock", { user: "ananya" }); await c("POST", "/logout");
  const log = (await boss("GET", "/state")).json.audit, seen = { seq: log[0].seq, hash: log[0].hash }, theft = log.find((a) => a.action === "Blocked: tried to export the student list").seq;
  for (const [how, says] of [["edit", "changed"], ["remove", "removed"], ["rebuild", "rebuilt"]]) {
    const r = (await boss("POST", "/cheat", { how, seen })).json; assert.equal(r.found.ok, false, how); assert.equal(r.found.how, says);
    assert.equal(r.at, theft, "a thief hides the theft"); if (how !== "rebuild") assert.equal(r.found.at, theft);
  }
  // Sealed again from the changed entry on, the copy fits itself. Only the seal that a manager's browser remembers gives it away.
  assert.equal((await boss("POST", "/cheat", { how: "rebuild" })).json.found.ok, true);
  assert.equal((await boss("POST", "/verify", { seen })).json.ok, true, "the real log was not touched");
  assert.deepEqual((await boss("POST", "/verify", { seen: { seq: 2, hash: "0".repeat(64) } })).json, { ok: false, at: 2, how: "rebuilt" });
  assert.equal((await (await o.who("rohan"))("POST", "/cheat", { how: "edit" })).status, 403);
});
test("taking the name off a screen is reported, and the third time locks it", async () => {
  const o = await setup(), c = await o.who("ananya"), boss = await o.who("vikram"), open = async () => (await c("GET", "/state")).status;
  for (const after of [200, 200, 423]) { assert.equal((await c("POST", "/incident", { kind: "mark", where: "students" })).status, 200); assert.equal(await open(), after); }
  assert.deepEqual((await boss("GET", "/state")).json.alerts.map((a) => [a.action, a.level]), [["Blocked: kept taking their name off the screen", "high"], ...Array(2).fill(["Blocked: took their name off the screen", "high"])]);
});
test("filling the log does not hide what was blocked, and only a manager can look back in it", async () => {
  const o = await setup(), boss = await o.who("vikram"), thief = await o.who("ananya"), other = await o.who("rohan"), l = await mine(other), copied = (r) => r.action === "Blocked: tried to copy student data";
  await thief("POST", "/incident", { kind: "copy", where: "students" });
  for (let i = 0; i < 16; i++) await Promise.all(Array.from({ length: 10 }, () => other("POST", `/lead/${l.id}/due`, { due: Date.now() + 1e6 })));
  const s = (await boss("GET", "/state")).json, look = async (d) => (await boss("POST", "/log", d)).json; assert.ok(!s.audit.some(copied) && s.alerts.some(copied));
  const rows = []; for (let before = s.audit.at(-1).seq; before; ) { const r = await look({ before }); rows.push(...r.rows); before = r.next; }
  assert.ok(rows.some(copied)); assert.equal(rows.at(-1).seq, 1); assert.equal(rows.length + s.audit.length, s.auditTotal, "nothing twice, nothing left out");
  assert.deepEqual((await look({ who: "Ananya Rao", bad: true })).rows.map((r) => r.action), ["Blocked: tried to copy student data"]);
  const about = await look({ lead: l.id }); assert.equal(about.rows.length, 60); assert.ok(about.next && about.rows.every((r) => r.target === "student:" + l.id));
  assert.equal((await other("POST", "/log", {})).status, 403);
});

test("no cookies are set or read anywhere, as the privacy policy says", async () => {
  const { readdirSync, readFileSync } = await import("node:fs"), o = await setup();
  for (const dir of ["public/js", "src"]) for (const f of readdirSync(dir)) assert.ok(!/document\.cookie|set-cookie/i.test(readFileSync(`${dir}/${f}`, "utf8").replace(f === "protect.js" ? '() => document.cookie === ""' : "", "")), f); // the Protections page looks once, to prove that there are none
  for (const path of ["/", "/privacy", "/api/about"]) assert.equal((await fetch(new URL(path, process.env.BASE || o.base))).headers.get("set-cookie"), null);
});
test("a sample office has a log of the last two days, so that a manager can try its questions at once", async () => {
  const o = await setup(), v = await o.who("vikram"), s = (await v("GET", "/state")).json;
  const r = (await v("POST", "/breach", { who: "Ananya Rao", from: Date.now() - 48 * 36e5 })).json; assert.ok(r.students.length >= 2, `${r.students.length} files`);
  const log = [...s.audit].reverse(); log.forEach((r, i) => i && assert.ok(r.ts >= log[i - 1].ts, "in order")); assert.ok(!s.audit.some((r) => r.level === "warn"), "nothing suspicious happened");
  assert.equal((await v("POST", "/verify", {})).json.ok, true);
});
