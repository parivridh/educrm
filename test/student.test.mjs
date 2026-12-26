// The student's side: see what the college holds, stop contact, erase it. One press each, as easy as giving consent.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line, post, raw } from "./client.mjs";
const PHONE = "1444400001", MAIL = "riya.test@example.com";
const enquire = (o, data) => post(`/api/${o.id}/enquire`, { name: "Riya Test", phone: PHONE, email: MAIL, course: "BBA", lang: "Kannada", city: "Mysuru", question: "What are the fees?", consent: true, ...data });
async function office() {
  const o = await setup(), v = await o.who("vikram"), me = { "x-portal": (await enquire(o)).json.portal };
  const student = (method, path, data) => raw(method, `/api/${o.id}/me${path}`, data && JSON.stringify(data), me);
  const file = async () => (await v("GET", "/state")).json.leads.find((l) => l.name === "Riya Test");
  return { o, v, student, file, id: (await file()).id };
}
const lines = async (v, id) => (await v("GET", "/lead/" + id)).json.events.map((e) => e.text);

test("a student sees what they shared, masked, and is not shown staff notes", async () => {
  const { v, student, id } = await office();
  await v("POST", `/lead/${id}/send`, { channel: "chat", text: "The fee is 95,000 a year" }); await v("POST", `/lead/${id}/send`, { channel: "note", text: "Seems unsure" });
  const r = await student("GET", "/about");
  assert.deepEqual([r.json.name, r.json.course, r.json.lang, r.json.city, r.json.phone, r.json.stopped], ["Riya Test", "BBA", "Kannada", "Mysuru", "+91 1•••• •••01", false]);
  assert.deepEqual(r.json.n, { chat: 1 }); assert.ok(r.json.agreed > Date.now() - 60000);
  assert.ok(!r.text.includes(PHONE) && !r.text.includes(MAIL) && !/note|Seems unsure|vikram/i.test(r.text));
  assert.equal((await raw("GET", `/api/abcdefghjkmn/me/about`, undefined, { "x-portal": "x" })).status, 404);
});
test("a student stops all contact with one press, and writing again opens it", async () => {
  const { o, v, student, file, id } = await office(), desk = await line(o, v);
  assert.equal((await student("POST", "/stop")).status, 200);
  assert.ok((await desk.until((m) => m.lead?.id === id && m.lead.stop)).lead.stop, "the counsellor's screen changes at once"); desk.close();
  for (const [p, d] of [["send", { channel: "whatsapp", text: "Hello" }], ["send", { channel: "sms", text: "Hello" }], ["send", { channel: "email", text: "Hello" }], ["send", { channel: "chat", text: "Hello" }], ["call", { seconds: 5 }], ["due", { due: Date.now() + 1e6 }]]) {
    const r = await v("POST", `/lead/${id}/${p}`, d); assert.equal(r.status, 400, p); assert.match(r.json.error, /asked not to be contacted/);
  }
  assert.equal((await v("POST", `/lead/${id}/send`, { channel: "note", text: "Will wait" })).status, 200);
  let l = await file(); assert.equal(l.due, null); assert.equal(l.wait, null); assert.equal((await student("GET", "/about")).json.stopped, true);
  assert.ok((await v("GET", "/state")).json.audit.some((a) => a.action === "Withdrew consent to be contacted"));
  await student("POST", "/chat", { text: "I have one more question" });
  l = await file(); assert.equal(l.stop, null); assert.ok(l.wait); assert.equal((await v("POST", `/lead/${id}/send`, { channel: "sms", text: "Sure, ask away" })).status, 200);
});
test("nobody else can stop or restart contact for a student by typing their number", async () => {
  const { o, v, student, file, id } = await office(), other = { "x-portal": (await enquire(o, { name: "Nosy Friend", city: "Delhi", email: "", question: "Hi" })).json.portal };
  const as = (method, path, data) => raw(method, `/api/${o.id}/me${path}`, data && JSON.stringify(data), other);
  const seen = await as("GET", "/about");
  assert.deepEqual(Object.keys(seen.json).sort(), Object.keys((await student("GET", "/about")).json).sort(), "both pages look the same");
  assert.equal(seen.json.name, "Nosy Friend"); assert.equal(seen.json.city, "Delhi"); assert.equal(seen.json.email, ""); assert.ok(!/Riya|Mysuru|r•/.test(seen.text));
  // Their stop only ends their own chat, and a person has to check.
  await as("POST", "/stop"); assert.equal((await file()).stop, null); assert.ok((await lines(v, id)).some((t) => t.includes("Check with the student")));
  assert.equal((await v("POST", `/lead/${id}/send`, { channel: "sms", text: "Hello" })).status, 200);
  // Once the student has stopped contact, neither the form nor a stranger's chat can start it again.
  await student("POST", "/stop"); await enquire(o, { name: "Nosy Friend" }); await as("POST", "/chat", { text: "Hello again" });
  assert.ok((await file()).stop); assert.equal((await v("POST", `/lead/${id}/send`, { channel: "sms", text: "Hello" })).status, 400);
  assert.equal((await v("POST", `/lead/${id}/send`, { channel: "chat", text: "Who is this?" })).status, 200, "the chat somebody opened may be answered");
  assert.ok(!(await student("GET", "")).text.includes("Who is this?"));
  // Asking to be erased takes away their own chat at once, the line in the counsellor's list included. The student's file waits for a check.
  const c = await o.who((await file()).owner), last = async () => (await c("GET", "/state")).json.leads.find((l) => l.id === id).ask;
  await as("POST", "/chat", { text: "Delete it all" }); assert.equal(await last(), "Delete it all"); await as("POST", "/erase");
  assert.notEqual(await last(), "Delete it all"); assert.ok(!(await lines(v, id)).includes("Delete it all")); assert.equal((await as("GET", "")).status, 404); assert.equal((await student("GET", "")).status, 200);
  assert.ok((await v("GET", "/state")).json.alerts.some((a) => a.action === "Asked to be erased, to be checked"));
  await v("POST", "/simulate", { channel: "whatsapp", lead: id, text: "It is me" }); assert.equal((await file()).stop, null, "a message from their own phone counts");
});
test("whoever typed a number first does not own the file once somebody writes from that phone", async () => {
  const { v, student, file, id } = await office();
  await v("POST", "/simulate", { channel: "whatsapp", lead: id, text: "Hello from my own phone" });
  const seen = await student("GET", "/about"); assert.deepEqual(seen.json.n, {}); assert.ok(!seen.text.includes("whatsapp"));
  await v("POST", `/lead/${id}/stop`); await student("POST", "/chat", { text: "Call me again" }); assert.ok((await file()).stop, "their page cannot start contact again");
  assert.equal((await student("POST", "/erase")).status, 200); assert.ok((await lines(v, id)).includes("Hello from my own phone"));
});
test("staff can record a stop, but only the student can end it", async () => {
  const { o, v, student, file, id } = await office(), c = await o.who((await file()).owner);
  assert.equal((await c("POST", `/lead/${id}/stop`)).status, 200); assert.ok((await file()).stop);
  assert.equal((await c("POST", `/lead/${id}/ask`)).status, 400, "not by asking for a new number");
  await student("POST", "/chat", { text: "You may call me now" }); assert.equal((await file()).stop, null);
  await c("POST", `/lead/${id}/stop`); const { code } = (await c("POST", "/walkin", { name: "Riya Again" })).json;
  assert.equal((await post(`/api/${o.id}/desk`, { code, phone: PHONE, consent: true })).status, 200); assert.ok((await file()).stop, "not with a walk-in");
});
test("a manager can erase a student who asked for it, and nobody else can", async () => {
  const { o, v, student, file, id } = await office(), c = await o.who((await file()).owner);
  assert.equal((await c("POST", `/lead/${id}/erase`)).status, 403); assert.equal((await v("POST", `/lead/${id}/erase`)).status, 200);
  const s = await v("GET", "/state"); assert.ok(!s.text.includes("Riya Test") && s.json.audit.some((a) => a.action === "Erased a student who asked for it" && a.on === "Erased student"));
  assert.equal((await student("GET", "")).status, 404); assert.equal((await v("POST", "/verify")).json.ok, true);
});
