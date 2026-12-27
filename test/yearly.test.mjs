// Once a year EduCRM hands the manager its own report card and asks whether the college would hire it again.
import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./client.mjs";

test("the yearly check marks EduCRM on what really happened, and only the manager sees it", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya");
  assert.equal((await ananya("GET", "/yearly")).status, 403);
  const a = (await boss("GET", "/yearly")).json, all = (await boss("GET", "/state")).json.leads;
  assert.equal(a.asked, all.length); assert.equal(a.enrolled, all.filter((l) => l.stage === "Enrolled").length); assert.ok(a.answered <= a.asked && a.answered > 0); assert.ok(a.logged > 0); assert.equal(a.last, null);
  await ananya("POST", "/export", {});
  const b = (await boss("GET", "/yearly")).json; assert.equal(b.stopped, a.stopped + 1, "a blocked export counts"); assert.ok(!/Meera|Lakshmi|\d{10}/.test(JSON.stringify({ ...b, due: 0, since: 0 })), "counts, never a student");
});
test("the answer is kept and logged, a no needs a reason, and the question comes back a year later", async () => {
  const o = await setup(), boss = await o.who("vikram"), lead = await o.who("kavita");
  assert.equal((await lead("POST", "/yearly", { again: true })).status, 403);
  assert.equal((await boss("POST", "/yearly", { again: "yes" })).status, 400); assert.equal((await boss("POST", "/yearly", { again: false })).status, 400, "a no without a reason helps nobody");
  assert.equal((await boss("POST", "/yearly", { again: false, why: "Replies are still too slow" })).status, 200);
  const r = (await boss("GET", "/yearly")).json; assert.equal(r.last.again, false); assert.equal(r.last.why, "Replies are still too slow"); assert.equal(r.last.who, "Vikram Sethi");
  const days = (r.due - Date.now()) / 864e5; assert.equal((await boss("GET", "/state")).json.hire, r.due); assert.ok(days > 364 && days < 367);
  assert.match((await boss("GET", "/state")).json.audit.map((r) => r.action).join(), /yearly check/);
});
