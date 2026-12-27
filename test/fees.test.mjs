// Fees: only a manager says that money has come in, and there is no separate accounts login.
import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./client.mjs";

test("a manager records a fee and takes it back, once the student has applied, and nobody else can", async () => {
  const o = await setup(), v = await o.who("vikram"), all = (await v("GET", "/state")).json.leads, at = all.find((l) => l.stage === "Applied" && !l.fee), other = all.find((l) => l.stage === "New");
  assert.equal((await v("POST", `/lead/${other.id}/fee`, { paid: true })).status, 400);
  for (const who of ["ananya", "kavita"]) assert.equal((await (await o.who(who))("POST", `/lead/${at.id}/fee`, { paid: true })).status, 403, who);
  assert.equal((await v("POST", `/lead/${at.id}/fee`, { paid: true })).status, 200);
  const l = (await v("GET", `/lead/${at.id}`)).json; assert.ok(l.lead.fee > 0); assert.match(l.events.at(-1).text, /Fee received/); assert.equal(l.events.at(-1).who, "Vikram Sethi");
  assert.equal((await v("POST", `/lead/${at.id}/fee`, { paid: false })).status, 200); assert.equal((await v("GET", `/lead/${at.id}`)).json.lead.fee, null);
});
test("nobody can be given an accounts role any more", async () => {
  const o = await setup(), v = await o.who("vikram"), s = (await v("GET", "/state")).json;
  assert.deepEqual([...new Set(s.staff.map((u) => u.role))].sort(), ["counsellor", "lead", "manager"]);
  const r = (await v("POST", "/staff", { name: "Asha Menon", role: "finance", pin: "135790" })).json;
  assert.equal((await v("GET", "/state")).json.staff.find((u) => u.id === r.id).role, "counsellor");
});
