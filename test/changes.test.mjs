// Correcting a student's details without meeting them, and the manager's check on changed names and courses.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line, post } from "./client.mjs";

test("a student gets a private link to correct their own number, and the office never sees link or number", async () => {
  const o = await setup(), a = await o.who("ananya"), l = (await a("GET", "/state")).json.leads.find((x) => x.phone && !x.stop && x.stage !== "Enrolled");
  assert.equal((await a("POST", `/lead/${l.id}/link`, { channel: "chat" })).status, 400);
  const r = await a("POST", `/lead/${l.id}/link`, { channel: "sms" }); assert.equal(r.status, 200, r.text);
  const code = r.json.link.split("#d=")[1], events = (await a("GET", `/lead/${l.id}`)).json.events; assert.equal(code.length, 20);
  assert.match(events.at(-1).text, /their private link/); assert.ok(!JSON.stringify(events).includes(code), "the link is never written down");
  assert.equal((await post(`/api/${o.id}/desk/open`, { code })).status, 200);
  assert.equal((await post(`/api/${o.id}/desk`, { code, phone: "1666600077", consent: true })).status, 200);
  const file = await a("GET", `/lead/${l.id}`); assert.match(file.json.events.at(-1).text, /Changed their own number/); assert.ok(!file.text.includes("1666600077"));
  assert.equal((await post(`/api/${o.id}/desk/open`, { code })).status, 404, "it works once");
  assert.equal((await (await o.who("rohan"))("POST", `/lead/${l.id}/link`, { channel: "sms" })).status, 403, "not for somebody else's student");
});
test("the manager hears at once that a counsellor changed a name or a course, and can undo it", async () => {
  const o = await setup(), v = await o.who("vikram"), a = await o.who("ananya"), l = (await a("GET", "/state")).json.leads[0], live = await line(o, v);
  await live.until((m) => m.t === "state"); const course = l.course === "MBA" ? "BBA" : "MBA";
  assert.equal((await a("POST", `/lead/${l.id}/edit`, { name: "Somebody Else", course, city: l.city, lang: l.lang })).status, 200);
  const m = await live.until((x) => x.t === "edits"); assert.deepEqual([m.n, m.by], [2, "Ananya Rao"]); live.close();
  assert.equal((await a("GET", "/changes")).status, 403); assert.equal((await a("POST", "/changes", { id: "1" })).status, 403);
  const rows = (await v("GET", "/changes")).json.rows, name = rows.find((r) => r.field === "Name"), c = rows.find((r) => r.field === "Course");
  assert.deepEqual([rows.length, name.was, name.now, name.who, name.roll], [2, l.name, "Somebody Else", "Ananya Rao", l.roll]);
  assert.equal((await v("POST", "/changes", { id: name.id, undo: true })).json.left, 1); assert.equal((await v("POST", "/changes", { id: c.id })).json.left, 0);
  const now = (await v("GET", "/state")).json; assert.equal(now.leads.find((x) => x.id === l.id).name, l.name); assert.equal(now.leads.find((x) => x.id === l.id).course, course); assert.equal(now.edits, 0);
  await v("POST", `/lead/${l.id}/edit`, { name: "By The Boss", course, city: l.city, lang: l.lang }); assert.equal((await v("GET", "/state")).json.edits, 0, "a manager's own change needs no check");
});
