// The front desk. Staff never type a phone number: they get a roll number, and the student types the number on their own phone.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line, post, raw } from "./client.mjs";
const digits = (t) => t.replace(/[\s()+-]/g, ""), PHONE = "1666600001";
const at = (o, code) => ({ open: () => post(`/api/${o.id}/desk/open`, { code }), type: (more) => post(`/api/${o.id}/desk`, { code, phone: PHONE, consent: true, ...more }) });
const page = (o, portal) => (method, path, data) => raw(method, `/api/${o.id}/me${path}`, data && JSON.stringify(data), { "x-portal": portal });
const student = async (ask, id) => (await ask("GET", "/state")).json.leads.find((l) => l.id === id);

test("someone at the desk gets a roll number at once, and types their own number on their own phone", async () => {
  const o = await setup(), v = await o.who("vikram"), screen = await line(o, v);
  const r = (await v("POST", "/walkin", { name: "Meera Nair", course: "BBA", lang: "Hindi", note: "Is there a hostel?" })).json;
  assert.match(r.roll, /^\d{2}EDU-\d{4}$/); assert.equal(r.name, "Meera Nair"); assert.ok(r.owner && r.code.length === 20);
  let l = await student(v, r.id); assert.deepEqual([l.roll, l.phone, l.course, l.lang], [r.roll, "", "BBA", "Hindi"]); assert.ok(l.wait);
  const phone = at(o, r.code);
  assert.deepEqual((await phone.open()).json, { name: "Meera", course: "BBA", lang: "Hindi" }, "their phone is told no more than this");
  assert.equal((await phone.type({ phone: "123" })).status, 400); assert.equal((await phone.type({ email: "meera" })).status, 400); assert.equal((await phone.type({ consent: false })).status, 400);
  const typed = await phone.type({ email: "meera.nair@example.com" }); assert.deepEqual(Object.keys(typed.json), ["portal"]);
  assert.deepEqual(await screen.until((m) => m.t === "typed"), { t: "typed", id: r.id, how: "new" }); l = await student(v, r.id);
  assert.deepEqual([l.phone, l.email, l.chat], ["Hidden", "Hidden", true]); assert.match(l.consent.how, /their own phone/); assert.ok(l.consent.when > Date.now() - 6e4);
  const file = await v("GET", "/lead/" + r.id), all = digits(JSON.stringify(screen.got) + file.text); screen.close();
  assert.ok(!all.includes(PHONE) && !all.includes("meera.nair@")); assert.ok(file.json.events.some((e) => /typed their own/i.test(e.text)));
  assert.equal((await phone.open()).status, 404); assert.equal((await phone.type()).status, 404, "a code works once");
  // Their phone now holds a chat of its own, and the student decides over it.
  const me = page(o, typed.json.portal); assert.deepEqual([(await me("GET", "")).json.name, (await me("GET", "")).json.chat], ["Meera Nair", []], "what the desk wrote down is not shown");
  assert.equal((await v("POST", `/lead/${r.id}/send`, { channel: "chat", text: "Yes, for girls and boys" })).status, 200); assert.equal((await me("GET", "")).json.chat[0].text, "Yes, for girls and boys");
  assert.equal((await me("POST", "/erase")).status, 200); assert.equal(await student(v, r.id), undefined);
});
test("a code belongs to one student, a new one replaces it, and a colleague's student stays out of reach", async () => {
  const o = await setup(), v = await o.who("vikram"), a = await o.who("ananya"), all = (await v("GET", "/state")).json.leads, theirs = all.find((l) => l.owner !== "ananya"), own = all.find((l) => l.owner === "ananya");
  assert.equal((await a("POST", `/lead/${theirs.id}/ask`)).status, 403); assert.equal((await at(o, "x".repeat(32)).open()).status, 404); assert.equal((await at(o, "").type()).status, 404);
  const one = (await a("POST", `/lead/${own.id}/ask`)).json.code, two = (await a("POST", `/lead/${own.id}/ask`)).json.code;
  assert.equal((await at(o, one).open()).status, 404); assert.equal((await at(o, two).open()).json.name, own.name.split(" ")[0]);
  assert.equal((await at(o, two).type()).status, 200); const file = await a("GET", `/lead/${own.id}/history`);
  assert.deepEqual(file.json.rows.filter((r) => r.field === "Phone number").map((r) => [r.was, r.now, r.who]), [["Hidden", "Hidden", "The student"]]);
  await a("POST", `/lead/${own.id}/stop`); assert.equal((await a("POST", `/lead/${own.id}/ask`)).status, 400, "not after they asked for no contact");
});
test("a visitor we already know joins their old timeline, and only the office is told", async () => {
  const o = await setup(), v = await o.who("vikram"), screen = await line(o, v);
  const before = { "x-portal": (await post(`/api/${o.id}/enquire`, { name: "Riya Test", phone: PHONE, city: "Mysuru", question: "What are the fees?", consent: true })).json.portal }, old = (await v("GET", "/state")).json.leads.find((l) => l.name === "Riya Test");
  const r = (await v("POST", "/walkin", { name: "Riya T", course: "MBA", note: "Came with her father" })).json, typed = await at(o, r.code).type(); assert.deepEqual(Object.keys(typed.json), ["portal"], "the same answer as for a new number");
  assert.deepEqual(await screen.until((m) => m.t === "typed"), { t: "typed", id: r.id, how: "known", now: old.id, roll: old.roll, owner: old.owner && (await v("GET", "/state")).json.staff.find((s) => s.id === old.owner).name });
  await screen.until((m) => m.t === "gone" && m.id === r.id); screen.close();
  const s = (await v("GET", "/state")).json; assert.equal(s.leads.filter((l) => /^Riya T/.test(l.name)).length, 1); assert.equal(s.leads.find((l) => l.id === old.id).n.walkin, 1);
  const lines = (await v("GET", "/lead/" + old.id)).json.events.map((e) => e.text); assert.ok(lines.includes("What are the fees?") && lines.includes("Came with her father") && lines.some((t) => /Check it is the same student/.test(t)));
  const seen = await page(o, typed.json.portal)("GET", ""); assert.deepEqual([seen.json.name, seen.json.chat], ["Riya T", []]); assert.ok(!/Mysuru|fees/.test(seen.text));
  // Whoever typed the number first cannot wipe what was added at the desk.
  assert.equal((await raw("POST", `/api/${o.id}/me/erase`, "{}", before)).status, 200); assert.ok((await v("GET", "/lead/" + old.id)).json.events.some((e) => e.text === "Came with her father"));
  assert.equal((await v("POST", "/verify")).json.ok, true);
});
test("a counsellor is not told more about a colleague's student than who looks after them", async () => {
  const o = await setup(), v = await o.who("vikram"); await post(`/api/${o.id}/enquire`, { name: "Someone Else", phone: PHONE, consent: true });
  const old = (await v("GET", "/state")).json.leads.find((l) => l.name === "Someone Else"), other = ["ananya", "rohan"].find((u) => u !== old.owner), c = await o.who(other), screen = await line(o, c);
  const r = (await c("POST", "/walkin", { name: "New Face" })).json; await at(o, r.code).type(); const told = await screen.until((m) => m.t === "typed"); screen.close();
  assert.deepEqual(Object.keys(told).sort(), ["how", "id", "owner", "t"]); assert.ok(!JSON.stringify(screen.got).includes("Someone Else"));
});
test("nobody can take over a number that another student has", async () => {
  const o = await setup(), v = await o.who("vikram"), screen = await line(o, v); await post(`/api/${o.id}/enquire`, { name: "First Owner", phone: PHONE, question: "Hello", consent: true });
  const l = (await v("GET", "/state")).json.leads.find((x) => x.phone && x.name !== "First Owner"), code = (await v("POST", `/lead/${l.id}/ask`)).json.code, r = await at(o, code).type();
  assert.deepEqual(Object.keys(r.json), ["portal"], "the visitor is not told"); assert.deepEqual(await screen.until((m) => m.t === "typed"), { t: "typed", id: l.id, how: "taken" }); screen.close();
  const s = (await v("GET", "/state")).json; assert.ok(s.leads.some((x) => x.name === "First Owner") && s.leads.some((x) => x.id === l.id)); assert.ok(s.alerts.some((a) => a.action === "Could not change a student's number"));
  assert.equal((await v("GET", `/lead/${l.id}/history`)).json.rows.filter((x) => x.field === "Phone number").length, 0);
});
test("nothing goes out to a student who has not given a number yet", async () => {
  const o = await setup(), v = await o.who("vikram"), r = (await v("POST", "/walkin", { name: "Meera Nair" })).json, to = async (p, d) => (await v("POST", `/lead/${r.id}/${p}`, d)).status;
  for (const channel of ["whatsapp", "sms", "email", "chat"]) assert.equal(await to("send", { channel, text: "Hello" }), 400, channel);
  assert.equal(await to("call", { seconds: 5 }), 400); assert.equal(await to("send", { channel: "note", text: "Will come back on Monday" }), 200);
  await at(o, r.code).type(); assert.equal(await to("send", { channel: "sms", text: "Hello" }), 200); assert.equal(await to("send", { channel: "email", text: "Hello" }), 400, "no email was given");
});
test("without a phone in hand, the student types it on the office computer, and no chat is left open", async () => {
  const o = await setup(), v = await o.who("vikram"), r = (await v("POST", "/walkin", { name: "Meera Nair" })).json, typed = await at(o, r.code).type({ here: true });
  assert.equal(typed.status, 200); assert.deepEqual(typed.json, {}); const l = await student(v, r.id); assert.deepEqual([l.phone, l.chat], ["Hidden", false]);
  assert.ok((await v("GET", "/state")).json.audit.some((x) => x.action === "Typed their own number" && x.detail === "Code from Vikram Sethi, on the office computer"));
});
