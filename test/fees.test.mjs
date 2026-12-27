// The accounts office: sees only students at the fee stage, and only what a fee needs.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line } from "./client.mjs";
const FEE = ["Applied", "Enrolled"];

test("the accounts office sees only fee-stage students, with no chats, notes, numbers or towns", async () => {
  const o = await setup(), f = await o.who("meera"), v = await o.who("vikram"), all = (await v("GET", "/state")).json, r = await f("GET", "/state");
  assert.equal(r.json.me.role, "finance"); assert.ok(r.json.leads.length > 0);
  assert.equal(r.json.leads.length, all.leads.filter((l) => FEE.includes(l.stage)).length); assert.ok(r.json.leads.every((l) => FEE.includes(l.stage)));
  assert.deepEqual(Object.keys(r.json.leads[0]).sort(), ["course", "fee", "id", "name", "owner", "roll", "stage", "touched"]);
  assert.ok(!("audit" in r.json) && !("devices" in r.json)); assert.deepEqual(Object.keys(r.json.staff[0]).sort(), ["id", "name", "role"]);
});
test("the accounts office can do nothing but record fees, and every other try is refused and logged", async () => {
  const o = await setup(), f = await o.who("meera"), v = await o.who("vikram"), all = (await v("GET", "/state")).json.leads, at = all.find((l) => l.stage === "Applied"), other = all.find((l) => l.stage === "New");
  for (const [m, p, d] of [["GET", `/lead/${at.id}`], ["GET", `/lead/${at.id}/history`], ["POST", `/lead/${at.id}/send`, { channel: "whatsapp", text: "Hi" }], ["POST", `/lead/${at.id}/stage`, { stage: "New" }], ["POST", `/lead/${at.id}/edit`, { name: "X" }],
    ["GET", "/stats"], ["POST", "/walkin", { name: "New Person" }], ["POST", "/assign", { lead: at.id, to: "rohan" }], ["POST", "/simulate", { channel: "sms" }], ["POST", "/import", { rows: [], consent: true }], ["POST", `/lead/${other.id}/fee`, { paid: true }]])
    assert.equal((await f(m, p, d)).status, 403, `${m} ${p}`);
  assert.match((await v("GET", "/state")).json.alerts[0].action, /^Blocked/);
  assert.equal((await f("POST", `/lead/${at.id}/fee`, { paid: true })).status, 200);
  const l = (await v("GET", `/lead/${at.id}`)).json; assert.ok(l.lead.fee > 0); assert.match(l.events.at(-1).text, /Fee received/); assert.equal(l.events.at(-1).who, "Meera Joshi");
  assert.equal((await f("POST", `/lead/${at.id}/fee`, { paid: false })).status, 200); assert.equal((await v("GET", `/lead/${at.id}`)).json.lead.fee, null);
  assert.equal((await (await o.who("ananya"))("POST", `/lead/${at.id}/fee`, { paid: true })).status, 403, "a counsellor cannot mark a fee as paid");
});
test("a student appears for the accounts office on reaching the fee stage, and goes when they leave it", async () => {
  const o = await setup(), f = await o.who("meera"), v = await o.who("vikram"), l = (await v("GET", "/state")).json.leads.find((x) => x.stage === "Counselling"), live = await line(o, f);
  await live.until((m) => m.t === "state");
  await v("POST", `/lead/${l.id}/send`, { channel: "note", text: "Private note" }); await v("POST", `/lead/${l.id}/stage`, { stage: "Applied" });
  const m = await live.until((x) => x.t === "lead" && x.lead.id === l.id); assert.ok(!("ask" in m.lead) && !("ev" in m));
  await v("POST", `/lead/${l.id}/stage`, { stage: "Contacted" }); await live.until((x) => x.t === "gone" && x.id === l.id);
  assert.ok(!JSON.stringify(live.got).includes("Private note")); live.close();
});
