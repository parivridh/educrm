// One gateway for every channel: the counts and the live feed, stop words, the reply when nobody is at the desk, ready messages
// after 24 hours, missed calls, posters, two records of one student, and what the student has read.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line, socket, post, raw } from "./client.mjs";
import { stopWord, startWord } from "../src/gateway.js";
import { template, TEMPLATES, BLANKS } from "../public/js/templates.js";

const CHANNELS = ["call", "whatsapp", "sms", "email", "chat", "video", "walkin", "form"];
const o = await setup(), boss = await o.who("vikram"), lead = await o.who("kavita"), ananya = await o.who("ananya"), money = await o.who("meera");
const all = async (who = boss) => (await who("GET", "/state")).json.leads, one = async (id, who = boss) => (await all(who)).find((l) => l.id === id);
const events = async (id, who = boss) => (await who("GET", "/lead/" + id)).json.events, says = (list) => list.filter((e) => e.who === "EduCRM" && e.dir === "out");
const usable = (await all()).filter((l) => l.phone && l.email && l.stage !== "Enrolled" && !l.lost); let used = 0;
const next = () => usable[used++].id; // each test gets a student of its own
const enquire = async (office, data) => { const r = await post(`/api/${office.id}/enquire`, { name: "Asha Test", phone: "1" + String(Math.random()).slice(2, 11), course: "BBA", lang: "English", consent: true, ...data }); assert.equal(r.status, 200, r.text); return { "x-portal": r.json.portal }; };
const page = (office, me) => (method, path, data) => raw(method, `/api/${office.id}/me${path}`, data && JSON.stringify(data), me);

test("the channels page counts every channel, and no message text comes with it", async () => {
  const r = await boss("GET", "/channels"); assert.equal(r.status, 200, r.text);
  assert.deepEqual(Object.keys(r.json.channels).sort(), [...CHANNELS].sort());
  for (const c of CHANNELS) for (const k of ["in", "out"]) assert.equal(typeof r.json.channels[c][k], "number", c + k);
  assert.ok(CHANNELS.reduce((n, c) => n + r.json.channels[c].in, 0) >= 30); assert.ok(r.json.channels.whatsapp.wait > 0, "the usual wait on WhatsApp");
  assert.ok(r.json.flow.length >= 8 && r.json.flow.every((m) => m.name && m.roll && CHANNELS.includes(m.ch) && ["in", "out"].includes(m.dir) && !("text" in m)));
  assert.ok(r.json.flow.every((m, i, a) => !i || a[i - 1].ts >= m.ts), "the newest is first"); assert.ok(!/hostel|scholarship|\bfees?\b/i.test(r.text));
});
test("a counsellor sees only their own students on it, and the accounts office gets nothing", async () => {
  const mine = await ananya("GET", "/channels"), names = new Set((await all(ananya)).map((l) => l.name)), whole = (await boss("GET", "/channels")).json;
  assert.ok(mine.json.flow.length && mine.json.flow.every((m) => names.has(m.name))); assert.ok(mine.json.channels.whatsapp.in < whole.channels.whatsapp.in);
  assert.equal((await money("GET", "/channels")).status, 403);
});
test("every open screen sees a message pass through as it happens, and a forged one being refused", async () => {
  const desk = await line(o, boss), id = next(), before = (await boss("GET", "/channels")).json;
  await boss("POST", "/simulate", { channel: "whatsapp", lead: id, text: "Is the library open on Sunday?" });
  const m = await desk.until((x) => x.t === "lead" && x.lead.id === id && x.flow); assert.deepEqual([m.flow[0].ch, m.flow[0].dir, m.flow[0].sim], ["whatsapp", "in", 1]); assert.ok(!JSON.stringify(m.flow).includes("library"));
  const r = await boss("POST", "/simulate", { channel: "sms", forge: true }); assert.equal(r.json.refused, 401);
  assert.equal((await desk.until((x) => x.t === "refused")).ch, "sms"); desk.close();
  const after = (await boss("GET", "/channels")).json; assert.equal(after.refused, before.refused + 1); assert.equal(after.channels.whatsapp.in, before.channels.whatsapp.in + 1);
});

test("STOP is understood in three languages, and only when it is the whole message", () => {
  for (const t of ["STOP", "stop.", " Stop!! ", "please stop", "Unsubscribe", "Do not contact me", "don't message me", "बंद करो", "band karo", "ನಿಲ್ಲಿಸಿ", "nillisi"]) assert.ok(stopWord(t), t);
  for (const t of ["Is there a bus stop near the campus?", "Don't stop the process please, I am interested", "I will stop by on Monday", "start", "", "ok"]) assert.ok(!stopWord(t), t);
  for (const t of ["START", "start.", "Yes start", "शुरू करो", "ಪ್ರಾರಂಭಿಸಿ"]) assert.ok(startWord(t), t);
  for (const t of ["When does the course start?", "stop", ""]) assert.ok(!startWord(t), t);
  assert.equal(stopWord("बंद करो"), "hi"); assert.equal(stopWord("ನಿಲ್ಲಿಸಿ"), "kn"); assert.equal(stopWord("Stop"), "en");
});
test("a student who writes STOP on any channel is left alone, told so once, and START opens it again", async () => {
  for (const channel of ["whatsapp", "sms", "email"]) {
    const id = next(), send = (text) => boss("POST", "/simulate", { channel, lead: id, text });
    await send("STOP"); let l = await one(id); assert.ok(l.stop, channel); assert.equal(l.wait, null); assert.equal(l.due, null);
    const told = says(await events(id)); assert.equal(told.length, 1); assert.equal(told[0].ch, channel); assert.match(told[0].text, /START/);
    await send("STOP"); assert.equal(says(await events(id)).length, 1, "told only once"); assert.ok((await one(id)).stop);
    assert.equal((await boss("POST", `/lead/${id}/send`, { channel, text: "Hello again" })).status, 400);
    await send("START"); l = await one(id); assert.equal(l.stop, null); assert.equal(says(await events(id)).length, 2);
    assert.equal((await boss("POST", `/lead/${id}/send`, { channel, text: "Hello again" })).status, 200);
    const log = (await boss("POST", "/log", { lead: id })).json.rows.map((r) => r.action); assert.ok(log.includes("Withdrew consent to be contacted")); assert.ok(log.includes("Agreed to be contacted again"));
  }
});
test("STOP works in the web chat too, but a stranger who typed somebody's number cannot stop them", async () => {
  const me = await enquire(o, { name: "Chat Stopper" }), mine = page(o, me), id = (await all()).find((l) => l.name === "Chat Stopper").id;
  assert.equal((await mine("POST", "/chat", { text: "stop" })).status, 200); assert.ok((await one(id)).stop); assert.equal((await mine("GET", "")).json.stopped, true);
  assert.equal((await mine("POST", "/chat", { text: "start" })).status, 200); assert.equal((await one(id)).stop, null); assert.equal((await mine("GET", "")).json.stopped, false);
  const phone = "1888800011"; await enquire(o, { name: "True Owner", phone }); const owner = (await all()).find((l) => l.name === "True Owner").id;
  await page(o, await enquire(o, { name: "Stranger", phone }))("POST", "/chat", { text: "STOP" });
  assert.equal((await one(owner)).stop, null); assert.ok((await events(owner)).some((e) => /asked for no contact\. Check with the student/.test(e.text)));
});

test("when nobody is at the desk a student hears back at once, but still counts as waiting", async () => {
  const id = next(), send = (text, how = "night") => boss("POST", "/simulate", { channel: "sms", lead: id, text, how });
  await send("Is there a bus from Mysuru?"); const l = await one(id), told = says(await events(id));
  assert.equal(told.length, 1); assert.equal(told[0].ch, "sms"); assert.ok(l.wait, "a machine's answer does not end the wait"); assert.equal(l.unread > 0, true);
  await send("Hello?"); assert.equal(says(await events(id)).length, 1, "once in twelve hours");
  const other = next(); await boss("POST", "/auto", { on: false }); await boss("POST", "/simulate", { channel: "sms", lead: other, text: "Anyone there?", how: "night" }); assert.equal(says(await events(other)).length, 0);
  assert.equal((await boss("GET", "/channels")).json.auto, false); assert.equal((await ananya("POST", "/auto", { on: true })).status, 403); assert.equal((await lead("POST", "/auto", { on: true })).status, 200);
});
test("the automatic reply on the web page never names the counsellor, and an open desk switches it off", async () => {
  const q = await setup(), v = await q.who("vikram"), me = await enquire(q, { name: "Night Owl", question: "Is there a hostel?" }), seen = (await page(q, me)("GET", "")).json;
  assert.equal(seen.counsellor, ""); assert.equal(seen.chat.filter((m) => m.dir === "out").length, 1);
  const desk = await line(q, v), day = await enquire(q, { name: "Day Bird", question: "Is there a hostel?" }); assert.equal((await page(q, day)("GET", "")).json.chat.filter((m) => m.dir === "out").length, 0); desk.close();
  const s = (await v("GET", "/stats")).json, l = (await v("GET", "/state")).json.leads.find((x) => x.name === "Night Owl"); assert.deepEqual(s.minds[l.id].open, ["Hostel"], "a machine's answer does not answer the question");
});

test("a missed call puts the student at the top until somebody rings back", async () => {
  const id = next(); await boss("POST", "/simulate", { channel: "call", lead: id, how: "missed" });
  const l = await one(id), last = (await events(id)).filter((e) => e.ch === "call").at(-1); assert.equal(last.text, "Missed call"); assert.ok(l.wait); assert.equal(l.wch, "call");
  await boss("POST", `/lead/${id}/call`, { seconds: 40 }); assert.equal((await one(id)).wait, null);
});
test("after 24 hours only a ready message goes out on WhatsApp, and the office writes it, not the browser", async () => {
  const id = next(), l = await one(id), r = await boss("POST", `/lead/${id}/send`, { channel: "whatsapp", template: "documents", text: "Call me on something else" }); assert.equal(r.status, 200, r.text);
  const e = (await events(id)).at(-1); assert.equal(e.text, template("documents", l, "Vikram Sethi")); assert.ok(e.text.includes(l.name.split(" ")[0]) && e.text.includes(l.course));
  assert.equal((await boss("POST", `/lead/${id}/send`, { channel: "whatsapp", template: "made-up" })).status, 400); assert.equal((await boss("POST", `/lead/${id}/send`, { channel: "sms", template: "documents" })).status, 400);
  for (const t of TEMPLATES) { assert.ok(["utility", "marketing"].includes(t.kind)); assert.ok(!/\{/.test(template(t.id, l, "Vikram Sethi")), t.id); }
});
test("a poster's code says which poster brought the student, and nothing else is taken from the link", async () => {
  await enquire(o, { name: "Fair Visitor", from: "fair" }); await enquire(o, { name: "Odd Link", from: "<b>9876543210</b>" });
  const list = await all(); assert.equal(list.find((l) => l.name === "Fair Visitor").via, "fair"); assert.equal(list.find((l) => l.name === "Odd Link").via, null);
});

test("two records of one student become one, with everything they ever said", async () => {
  const a = (await boss("POST", "/walkin", { name: "Twin Nair", course: "BBA", note: "Asked about sports" })).json.id;
  await enquire(o, { name: "Twin Nair", phone: "1888800022", email: "twin@example.com", question: "Is there a pool?" });
  const b = (await all()).find((l) => l.name === "Twin Nair" && l.id !== a).id, roll = (await one(a)).roll;
  assert.equal((await boss("POST", "/join", { keep: a, other: usable[0].id })).status, 400, "two different names are not one student");
  assert.equal((await money("POST", "/join", { keep: a, other: b })).status, 403);
  const r = await boss("POST", "/join", { keep: a, other: b }); assert.equal(r.status, 200, r.text);
  const l = await one(a), said = (await events(a)).map((e) => e.text).join("\n"); assert.equal(l.roll, roll); assert.ok(l.phone && l.email, "the number and the email came along"); assert.match(said, /sports/); assert.match(said, /pool/);
  assert.equal(await one(b), undefined); assert.ok((await boss("POST", "/log", { lead: a })).json.rows.some((x) => x.action === "Joined two records of one student"));
});
test("a counsellor cannot join in a student who belongs to somebody else", async () => {
  const mine = (await all(ananya))[0], theirs = (await all()).find((l) => l.owner !== "ananya"), r = await ananya("POST", "/join", { keep: mine.id, other: theirs.id });
  assert.equal(r.status, 403); assert.ok(await one(theirs.id));
});
test("the counsellor sees when the student has read the answer on their page", async () => {
  const me = await enquire(o, { name: "Quick Reader", question: "Is there wifi?" }), id = (await all()).find((l) => l.name === "Quick Reader").id, mine = page(o, me);
  await boss("POST", `/lead/${id}/send`, { channel: "chat", text: "Yes, everywhere." }); const sent = (await events(id)).at(-1); assert.ok(!sent.st);
  const desk = await line(o, boss), phone = await socket(o.id, "student", (await mine("POST", "/ticket", {})).json.ticket); await phone.until((m) => m.t === "me");
  phone.send({ t: "read", id: sent.id }); const m = await desk.until((x) => x.t === "seen" && x.id === id); assert.ok(m.ids.includes(sent.id) && m.st === 3); phone.close(); desk.close();
  assert.equal((await events(id)).find((e) => e.id === sent.id).st, 3);
});

test("whoever writes again under the same full name goes to the counsellor who already has them", async () => {
  const name = "Farah Qureshi " + String.fromCharCode(97 + Math.floor(Math.random() * 26)).repeat(3), first = async (n) => (await all()).find((l) => l.name.toLowerCase() === n.toLowerCase());
  await enquire(o, { name, course: "MBA", lang: "Tamil" }); const a = await first(name);
  await enquire(o, { name: name.toUpperCase(), course: "B.Tech", lang: "Urdu" }); const b = (await all()).find((l) => l.name === name.toUpperCase());
  assert.notEqual(a.id, b.id); assert.equal(b.owner, a.owner); assert.match(b.why, new RegExp(a.roll));
  await enquire(o, { name: "Farah", course: "BBA" }); assert.ok(!/same name/i.test((await all()).find((l) => l.name === "Farah").why), "a first name alone says nothing");
});

test("every blank in a ready message has a plain word to show the manager", () => {
  for (const t of TEMPLATES) for (const [, k] of t.text.matchAll(/\{(\w+)\}/g)) assert.ok(BLANKS[k], `${t.name}: {${k}}`);
});
