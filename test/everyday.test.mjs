// Ordinary office life: correcting a record, an old list, people who join and leave.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line, login, post, signed } from "./client.mjs";
const digits = (t) => t.replace(/[\s()+-]/g, "");

test("a student's details can be corrected", async () => {
  const o = await setup(), a = await o.who("ananya"), l = (await a("GET", "/state")).json.leads.find((x) => x.phone && x.email), edit = (d) => a("POST", `/lead/${l.id}/edit`, d);
  assert.equal((await edit({ course: "mba", lang: "Hindi", city: "Hubballi" })).status, 200);
  const r = (await a("GET", "/lead/" + l.id)).json.lead; assert.deepEqual([r.course, r.lang, r.city, r.phone], ["MBA", "Hindi", "Hubballi", "Hidden"]); assert.match(r.roll, /^\d{2}EDU-\d{4}$/);
  assert.equal((await edit({ city: "98765 43210" })).status, 200); assert.equal((await a("GET", "/lead/" + l.id)).json.lead.city, "[number hidden]");
});
test("an old list comes in masked and goes to whoever fits best, and a new student goes to someone at their desk", async () => {
  const o = await setup(), v = await o.who("vikram"), a = await o.who("ananya"), watch = await line(o, a);
  await watch.until((m) => m.t === "state");
  const rows = [{ name: "Aditi Rao", phone: "12000 00001", email: "aditi@example.com", course: "b com", lang: "kannada", city: "Mysuru" }, { name: "Aditi Again", phone: "+91 1200000001" }, { name: "No Number", phone: "" }, { name: "Karan Shah", phone: "1200000002", course: "Law", lang: "Hindi" }];
  assert.equal((await v("POST", "/import", { rows })).status, 400); // consent first
  assert.equal((await a("POST", "/import", { rows, consent: true })).status, 403);
  const r = await v("POST", "/import", { rows, consent: true });
  assert.deepEqual(r.json, { added: 2, known: 1, bad: 1 });
  const s = await v("GET", "/state"), l = s.json.leads.find((x) => x.name === "Aditi Rao");
  assert.equal(l.course, "B.Com"); assert.equal(l.owner, "ananya"); assert.equal(l.phone, "Hidden"); assert.match(l.roll, /^\d{2}EDU-\d{4}$/); assert.ok(l.due > Date.now());
  assert.equal(s.json.leads.find((x) => x.name === "Karan Shah").course, "Not decided");
  assert.ok(!digits(s.text).includes("1200000001") && !s.text.includes("aditi@example"));
  const live = await watch.until((m) => m.t === "leads"); assert.deepEqual(live.leads.map((x) => x.name), ["Aditi Rao"]); watch.close();
  // Ananya fits these students best, but only Rohan is at his desk
  const desk = await line(o, await o.who("rohan")), who = { course: "BBA", lang: "Kannada" }, given = async (name) => (await v("GET", "/state")).json.leads.find((x) => x.name === name);
  const ask = (name, phone) => post(`/api/${o.id}/enquire`, { name, phone, ...who, question: "Is there a hostel?", consent: true });
  await ask("Now Please", "1277700001"); const now = await given("Now Please"); assert.equal(now.owner, "rohan"); assert.match(now.why, /^at their desk, /);
  await v("POST", "/import", { rows: [{ name: "From Before", phone: "1277700002", ...who }], consent: true }); assert.equal((await given("From Before")).owner, "ananya");
  desk.close(); await new Promise((ok) => setTimeout(ok, 400));
  await ask("After Hours", "1277700003"); const late = await given("After Hours"); assert.equal(late.owner, "ananya"); assert.match(late.why, /^speaks Kannada, handles BBA/);
});
test("someone new can sign in, and someone who leaves loses everything at once", async () => {
  const o = await setup(), v = await o.who("vikram"), a = await o.who("ananya");
  assert.equal((await a("POST", "/staff", { name: "Sneaky Friend", pin: "111111" })).status, 403);
  assert.equal((await v("POST", "/staff", { name: "Ananya Rao", pin: "111111" })).status, 400);
  const n = (await v("POST", "/staff", { name: "Divya Shetty", role: "counsellor", langs: ["Kannada"], focus: ["BBA"], pin: "135790" })).json;
  assert.equal((await login(o.id, o.dev, n.id, { pin: "135790" })).status, 200);
  const before = (await v("GET", "/state")).json.leads.filter((l) => l.owner === "ananya").map((l) => l.id), screen = await line(o, a);
  await screen.until((m) => m.t === "state");
  assert.deepEqual((await v("POST", "/leave", { user: "ananya" })).json, { moved: before.length });
  await screen.until((m) => m.t === "locked");
  assert.equal((await a("GET", "/state")).status, 401); // the open session is dead
  assert.equal((await login(o.id, o.dev, "ananya")).status, 403); // and so is the account
  const s = (await v("GET", "/state")).json;
  assert.ok(before.every((id) => { const x = s.leads.find((l) => l.id === id).owner; return x && x !== "ananya"; }), "every student has a new counsellor");
  assert.equal((await v("POST", "/leave", { user: "vikram" })).status, 400);
  assert.equal((await v("POST", "/verify")).json.ok, true);
});
test("people can change their own PIN, and a manager can give a new one", async () => {
  const o = await setup(), a = await o.who("ananya"), v = await o.who("vikram");
  assert.equal((await a("POST", "/pin", { old: "000000", pin: "975310" })).status, 400);
  assert.equal((await a("POST", "/pin", { old: "246810", pin: "975310" })).status, 200);
  assert.equal((await login(o.id, o.dev, "ananya")).status, 403);
  assert.equal((await login(o.id, o.dev, "ananya", { pin: "975310" })).status, 200);
  assert.equal((await v("POST", "/unlock", { user: "ananya", pin: "112233" })).status, 200);
  assert.equal((await login(o.id, o.dev, "ananya", { pin: "112233" })).status, 200);
});
test("a student who is not joining leaves the list with a reason, and comes back by writing", async () => {
  const o = await setup(), a = await o.who("ananya"), phone = "1333300001";
  const { portal } = (await post(`/api/${o.id}/enquire`, { name: "Maybe Later", phone, course: "BBA", lang: "Kannada", question: "How much is it?", consent: true })).json;
  const get = async () => (await a("GET", "/state")).json.leads.find((l) => l.name === "Maybe Later"), l = await get();
  assert.equal((await a("POST", `/lead/${l.id}/stage`, { stage: "Not joining" })).status, 400);
  assert.equal((await a("POST", `/lead/${l.id}/stage`, { stage: "Not joining", reason: "Fees too high" })).status, 200);
  let now = await get(); assert.equal(now.lost, "Fees too high"); assert.equal(now.due, null); assert.equal(now.wait, null);
  await post(`/api/${o.id}/me/chat`, { text: "I have changed my mind" }, { "x-portal": portal });
  now = await get(); assert.equal(now.stage, "Contacted"); assert.equal(now.lost, null); assert.ok(now.wait);
});
test("a call nobody picks up leaves the student waiting", async () => {
  const o = await setup(), a = await o.who("ananya"), l = (await a("GET", "/state")).json.leads.find((x) => x.wait && x.phone), now = async () => (await a("GET", "/lead/" + l.id)).json;
  await a("POST", `/lead/${l.id}/call`, { seconds: 0 }); let r = await now(); assert.equal(r.lead.wait, l.wait); assert.equal(r.events.at(-1).text, "Outgoing call, not answered");
  await a("POST", `/lead/${l.id}/call`, { seconds: 65 }); r = await now(); assert.equal(r.lead.wait, null);
  await a("POST", "/simulate", { lead: l.id, channel: "sms" }); r = await now(); assert.ok(r.lead.wait); // they wrote again, then rang and someone picked up
  await a("POST", "/simulate", { lead: l.id, channel: "call" }); r = await now(); assert.equal(r.lead.wait, null); assert.match(r.events.at(-1).text, /^Incoming call, /);
});

test("notes can be pinned, devices renamed, people signed out, and only scrambled numbers are ever shown", async () => {
  const o = await setup(), a = await o.who("ananya"), v = await o.who("vikram"), l = (await a("GET", "/state")).json.leads.find((x) => x.phone && x.email);
  await a("POST", `/lead/${l.id}/send`, { channel: "note", text: "Parents decide on Sunday" });
  const note = (await a("GET", "/lead/" + l.id)).json.events.find((e) => e.ch === "note");
  assert.equal((await a("POST", `/lead/${l.id}/pin`, { event: note.id })).status, 200);
  assert.equal((await a("GET", "/lead/" + l.id)).json.lead.pin, note.id);
  assert.equal((await a("POST", `/lead/${l.id}/pin`, { event: note.id + 1 })).status, 400);
  const stats = await v("GET", "/stats"); assert.equal(stats.status, 200); assert.equal(stats.json.days.length, 14); assert.ok(!stats.text.includes(l.name));
  const stored = await v("GET", "/stored"); assert.equal(stored.status, 200); assert.ok(stored.json.rows.length && !/\d{10}/.test(stored.json.rows[0].phone.replace(/[^0-9+/=A-Za-z]/g, "")));
  assert.equal((await v("POST", "/devices/name", { id: o.dev.id, label: "Front desk PC" })).status, 200);
  assert.equal((await v("POST", "/signout", { user: "ananya" })).status, 200);
  assert.equal((await a("GET", "/state")).status, 401);
  const r = await o.who("rohan"); for (const [m, p, d] of [["GET", "/stored"], ["GET", "/stats"], ["POST", "/signout", { user: "farah" }], ["POST", "/devices/name", { id: o.dev.id, label: "x y" }]]) assert.equal((await r(m, p, d)).status, 403, p);
});
test("the counts for a lead say what students still wait to hear about, without a word they wrote", async () => {
  const o = await setup(), v = await o.who("vikram"), find = async (n) => (await v("GET", "/state")).json.leads.find((x) => x.name === n), of = async (id) => (await v("GET", "/stats")).json.minds[id];
  await post(`/api/${o.id}/enquire`, { name: "Leela Bose", phone: "1555500031", course: "BBA", question: "Can I pay the fee in parts, and is there a hostel, zebra?", consent: true });
  const l = await find("Leela Bose"); assert.deepEqual((await of(l.id)).open, ["Fees", "Hostel"]);
  await v("POST", `/lead/${l.id}/send`, { channel: "sms", text: "Yes, the hostel is optional." });
  assert.deepEqual((await of(l.id)).open, ["Fees"]); const all = await v("GET", "/stats"); assert.ok(!/zebra|Leela|15555/.test(all.text));
  assert.equal((await (await o.who("ananya"))("GET", "/stats")).status, 403);
});
test("the time in a stage starts again when a student moves, and not when they are only written to", async () => {
  const o = await setup(), a = await o.who("ananya"), find = async (id) => (await a("GET", "/state")).json.leads.find((x) => x.id === id);
  const l = (await a("GET", "/state")).json.leads.find((x) => x.stage === "Contacted"); assert.ok(l.since > 0 && l.since <= Date.now());
  await a("POST", `/lead/${l.id}/send`, { channel: "note", text: "Asked about the hostel" }); assert.equal((await find(l.id)).since, l.since);
  const before = Date.now(); assert.equal((await a("POST", `/lead/${l.id}/stage`, { stage: "Counselling" })).status, 200);
  assert.ok((await find(l.id)).since >= before - 1000);
});
test("each channel can be tried with one press, through the signature check a real provider meets, and a forged one is refused", async () => {
  const o = await setup(), v = await o.who("vikram"), a = await o.who("ananya"), l = (await a("GET", "/state")).json.leads.find((x) => x.phone && x.email && ["New", "Contacted"].includes(x.stage));
  const last = async () => (await a("GET", `/lead/${l.id}`)).json.events.filter((e) => e.dir === "in").at(-1);
  for (const [channel, says] of [["whatsapp", /fee/i], ["call", /^Incoming call, .*\n.*/s], ["email", /Attached: /], ["sms", /visit/i], ["chat", /scholarship/i]]) {
    const r = await a("POST", "/simulate", { channel, lead: l.id }); assert.equal(r.status, 200, r.text);
    assert.equal(r.json.id, l.id); assert.match(r.json.seal, /^[a-f0-9]{12}$/); assert.ok(!r.text.includes("@"));
    const e = await last(); assert.equal(e.ch, channel); assert.equal(e.sim, 1); assert.match(e.text, says);
  }
  const n = (await a("GET", `/lead/${l.id}`)).json.events.length, blocked = (await v("GET", "/state")).json.blocked;
  const bad = await a("POST", "/simulate", { channel: "whatsapp", lead: l.id, forge: true });
  assert.equal(bad.status, 200, "the try itself runs"); assert.equal(bad.json.refused, 401); assert.equal((await a("GET", `/lead/${l.id}`)).json.events.length, n, "nothing was written");
  const s = (await v("GET", "/state")).json; assert.equal(s.blocked, blocked + 1); assert.match(s.alerts[0].action, /forged/);
});
test("the exact words a student agreed to are kept, in their own language", async () => {
  const o = await setup(), v = await o.who("vikram"), { AGREE } = await import("../public/js/templates.js");
  const ask = async (name, phone, words) => { await post(`/api/${o.id}/enquire`, { name, phone, consent: true, ...(words && { words }) }); return (await v("GET", "/state")).json.leads.find((l) => l.name === name).consent; };
  assert.equal((await ask("Words Hindi", "1444400001", "hi")).words, AGREE.hi); assert.equal((await ask("Words Site", "1444400002", "site")).words, AGREE.site);
  assert.equal((await ask("Words Other", "1444400003", "constructor")).words, AGREE.en, "nobody can have words of their own kept");
  assert.ok((await ask("Words None", "1444400004")).when > Date.now() - 6e4);
});
test("a missed call does not count as having talked", async () => {
  const o = await setup(), v = await o.who("vikram"), leads = (await v("GET", "/state")).json.leads, l = leads.find((x) => x.wait && x.wch === "call");
  assert.ok(l); assert.ok(!l.n.call, "they rang and nobody answered");
  const other = leads.find((x) => x.phone && !x.wait && x.stage === "Contacted"), had = other.n.call || 0;
  await v("POST", `/lead/${other.id}/call`, { channel: "call", seconds: 0 }); const n = (await v("GET", "/state")).json.leads.find((x) => x.id === other.id).n.call || 0; assert.equal(n, had);
});
test("a manager can nudge a counsellor about the students who are waiting, and sees them being answered", async () => {
  const o = await setup(), v = await o.who("vikram"), a = await o.who("ananya"), state = async (who) => (await who("GET", "/state")).json, screen = await line(o, a);
  const mine = (await state(v)).leads.filter((l) => l.owner === "ananya"), wait = mine.filter((l) => l.wait), calm = mine.find((l) => !l.wait), other = (await state(v)).leads.find((l) => l.wait && l.owner !== "ananya");
  assert.ok(wait.length && calm && other);
  assert.equal((await a("POST", "/nudge", { ids: [wait[0].id] })).status, 403); // only a team lead or a manager
  assert.equal((await v("POST", "/nudge", { ids: [calm.id] })).status, 400); // nobody is waiting there
  const r = await v("POST", "/nudge", { ids: [...wait.map((l) => l.id), calm.id], note: "Before lunch please. Call 9876543210" });
  assert.deepEqual(r.json.sent, [{ to: "ananya", n: wait.length }]);
  const got = (await screen.until((m) => m.t === "nudge")).n;
  assert.equal(got.by, "Vikram Sethi"); assert.deepEqual([...got.ids].sort(), wait.map((l) => l.id).sort()); assert.ok(!got.note.includes("9876543210"));
  assert.equal((await v("POST", "/nudge", { ids: [wait[0].id] })).status, 429); // once is enough for a while
  assert.equal((await v("POST", "/nudge", { ids: [other.id] })).json.sent[0].to, other.owner); // somebody else is not held back by it
  assert.deepEqual((await state(a)).nudges.map((n) => n.to), ["ananya"]); // a counsellor sees only their own, also after signing in later
  assert.equal((await state(v)).nudges.length, 2);
  assert.equal((await a("POST", "/nudge/ok")).status, 200); assert.ok((await state(v)).nudges.find((n) => n.to === "ananya").ok);
  assert.ok((await state(v)).audit.some((x) => x.action === "Nudged a counsellor" && x.target === "Ananya Rao"));
  screen.close();
});
test("things to cover are queued on the next follow-up, tick themselves off, and what is left waits for the one after", async () => {
  // The sample students are drawn at random, so find the one with a document to check and a message of their own, and use their counsellor.
  const wrote = (e) => e.dir === "in" && !["file", "call", "form"].includes(e.ch); let o, v, l;
  for (let i = 0; i < 12 && !l; i++) { o = await setup(); v = await o.who("vikram"); for (const x of (await v("GET", "/state")).json.leads.filter((x) => Object.values(x.docs || {}).some((d) => d.s === 1))) if (!l && (await v("GET", "/lead/" + x.id)).json.events.some(wrote)) l = x; }
  const a = await o.who(l.owner), r = await o.who(["ananya", "rohan"].find((x) => x !== l.owner)), kind = Object.keys(l.docs).find((k) => l.docs[k].s === 1);
  const now = async () => (await a("GET", "/lead/" + l.id)).json, put = (d, who = a) => who("POST", `/lead/${l.id}/plan`, d), theirs = (await now()).events.find(wrote);
  assert.deepEqual((await now()).lead.plan, []);
  assert.equal((await r("POST", `/lead/${l.id}/plan`, { k: "mind:Fees", on: true })).status, 403); // somebody else's student
  for (const k of ["paper:passport", "mind:Weather", "say:999999", "call 98765 43210", 7]) assert.equal((await put({ k, on: true })).status, 400); // only what is really there, never free text
  await put({ k: "paper:" + kind, on: true }); await put({ k: "mind:Fees", on: true }); await put({ k: "mind:Fees", on: true }); await put({ k: "say:" + theirs.id, on: true }, v);
  assert.deepEqual((await now()).lead.plan, [{ k: "paper:" + kind }, { k: "mind:Fees" }, { k: "say:" + theirs.id }]);
  assert.equal((await a("POST", `/lead/${l.id}/paper`, { kind, ok: true })).status, 200); assert.equal((await now()).lead.plan[0].done, true); // checking the document does that one
  await put({ k: "say:" + theirs.id, on: false }); await put({ k: "mind:Hostel", on: true }); await put({ k: "mind:Fees", done: true });
  await a("POST", `/lead/${l.id}/due`, { due: Date.now() + 864e5 }); assert.equal((await now()).lead.plan.length, 3);
  await a("POST", `/lead/${l.id}/due`, { due: 0 }); assert.deepEqual((await now()).lead.plan, [{ k: "mind:Hostel" }]);
  assert.ok((await v("GET", "/state")).json.audit.some((x) => x.action === "Planned a follow-up" && x.detail === "Hostel"));
  await v("POST", `/lead/${l.id}/erase`); assert.ok(!(await v("GET", "/state")).text.includes("mind:Hostel"));
});
