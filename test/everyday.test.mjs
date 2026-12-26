// Ordinary office life: correcting a record, a caller on the line, an old list, people who join and leave.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line, login, post, signed } from "./client.mjs";
const digits = (t) => t.replace(/[\s()+-]/g, "");

test("a number can be replaced, but the old one is never shown", async () => {
  const o = await setup(), a = await o.who("ananya"), l = (await a("GET", "/state")).json.leads[0];
  assert.equal((await a("POST", `/lead/${l.id}/edit`, { course: "mba", lang: "Hindi", city: "Hubballi", phone: "12345 09876", email: "new.one@example.com" })).status, 200);
  const r = await a("GET", "/lead/" + l.id);
  assert.equal(r.json.lead.course, "MBA"); assert.equal(r.json.lead.phone, "Hidden"); assert.match(r.json.lead.roll, /^\d{2}EDU-\d{4}$/); assert.equal(r.json.lead.city, "Hubballi");
  assert.ok(!digits(r.text).includes("1234509876") && !r.text.includes("new.one@"));
  assert.equal((await a("POST", `/lead/${l.id}/edit`, { phone: "123" })).status, 400);
  assert.equal((await a("POST", `/lead/${l.id}/edit`, { city: "98765 43210" })).status, 200);
  assert.equal((await a("GET", "/lead/" + l.id)).json.lead.city, "[number hidden]");
});
test("a caller's number finds their student, without showing anyone else's", async () => {
  const o = await setup(), a = await o.who("ananya"), v = await o.who("vikram"), s = (await v("GET", "/state")).json;
  const mine = s.leads.find((l) => l.owner === "ananya"), other = s.leads.find((l) => l.owner === "rohan");
  await a("POST", `/lead/${mine.id}/edit`, { phone: "1222200001" }); await v("POST", `/lead/${other.id}/edit`, { phone: "1222200002", email: "known@example.com" });
  assert.deepEqual((await a("POST", "/find", { text: "+91 12222 00001" })).json, { id: mine.id });
  assert.deepEqual((await a("POST", "/find", { text: "1222200002" })).json, { with: "Rohan Mehta" });
  assert.deepEqual((await a("POST", "/find", { text: "1222200003" })).json, { with: null });
  // Every other way of asking whether a number is known counts too, and the first student's name is not given away.
  assert.equal((await a("POST", `/lead/${mine.id}/edit`, { phone: "1222200002" })).status, 400); assert.equal((await a("POST", `/lead/${mine.id}/edit`, { phone: "1222200001", email: s.leads[0].id + "@example.com" })).status, 200);
  const w = (await a("POST", "/walkin", { name: "Typed Name", phone: "1222200002", consent: true })).json; assert.equal(w.name, "Typed Name"); assert.equal(w.fresh, false);
  assert.equal((await a("POST", "/walkin", { name: "New Face", phone: "1222200077", email: "known@example.com", consent: true })).json.fresh, true, "the front desk cannot test emails");
  assert.ok((await v("GET", "/state")).json.audit.some((x) => x.action === "Could not change a student's details" && x.who === "Ananya Rao"));
  for (let i = 0; i < 13; i++) await a("POST", "/find", { text: "12222001" + i });
  for (const [p, d] of [["/find", { text: "1222200001" }], [`/lead/${mine.id}/edit`, { phone: "1222200009" }], ["/walkin", { name: "A B", phone: "1222200002", consent: true }]]) assert.equal((await a("POST", p, d)).status, 429, p); // no guessing through a list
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
  const o = await setup(), a = await o.who("ananya"), l = (await a("GET", "/state")).json.leads.find((x) => x.wait), now = async () => (await a("GET", "/lead/" + l.id)).json;
  await a("POST", `/lead/${l.id}/call`, { seconds: 0 }); let r = await now(); assert.equal(r.lead.wait, l.wait); assert.equal(r.events.at(-1).text, "Outgoing call, not answered");
  await a("POST", `/lead/${l.id}/call`, { seconds: 65 }); r = await now(); assert.equal(r.lead.wait, null);
  await a("POST", "/simulate", { lead: l.id, channel: "sms" }); r = await now(); assert.ok(r.lead.wait); // they wrote again, then rang and someone picked up
  await a("POST", "/simulate", { lead: l.id, channel: "call" }); r = await now(); assert.equal(r.lead.wait, null); assert.match(r.events.at(-1).text, /^Incoming call, /);
});

test("notes can be pinned, devices renamed, people signed out, and only scrambled numbers are ever shown", async () => {
  const o = await setup(), a = await o.who("ananya"), v = await o.who("vikram"), l = (await a("GET", "/state")).json.leads[0];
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
