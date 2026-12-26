// The manager's rules: office hours, the opening limit, change history, and messages scrambled where they are stored.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, login } from "./client.mjs";

const hhmm = (ms) => new Date(Date.now() + 5.5 * 3600e3 + ms).toISOString().slice(11, 16);
const rules = (from, to, burst = 15) => ({ hours: { on: true, from, to }, burst });

test("office hours keep counsellors out, but not the manager", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya");
  // A minute that is certainly not now.
  const shut = hhmm(0) < "12:00" ? rules("23:00", "23:59") : rules("00:00", "00:01");
  assert.equal((await ananya("POST", "/controls", shut)).status, 403, "only a manager sets the rules");
  assert.equal((await boss("POST", "/controls", shut)).status, 200);
  assert.equal((await ananya("GET", "/state")).status, 401, "her open screen is signed out");
  assert.match((await login(o.id, o.dev, "ananya")).text, /office is closed/);
  assert.equal((await boss("GET", "/state")).status, 200);
});

test("a student's changes are kept with what was there before, and messages are stored scrambled", async () => {
  const o = await setup(), boss = await o.who("vikram");
  const l = (await boss("GET", "/state")).json.leads.find((x) => !["Enrolled", "Not joining"].includes(x.stage));
  await boss("POST", `/lead/${l.id}/send`, { channel: "note", text: "Wants the hostel near the library" });
  await boss("POST", `/lead/${l.id}/edit`, { city: "Hampi" });
  const past = (await boss("GET", `/lead/${l.id}/history`)).json.rows;
  assert.deepEqual([past[0].field, past[0].was, past[0].now, past[0].who], ["City", l.city, "Hampi", "Vikram Sethi"]);
  assert.match((await boss("GET", `/lead/${l.id}`)).text, /near the library/);
  const kept = (await boss("GET", "/stored")).json.said;
  assert.ok(kept.length && kept.every((t) => t.startsWith("e1:") && !t.includes("library")));
});

test("the manager can tighten how many students open in a minute", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya");
  await boss("POST", "/controls", { hours: { on: false, from: "09:00", to: "19:00" }, burst: 5 });
  const mine = (await ananya("GET", "/state")).json.leads;
  const got = [];
  for (const l of mine.slice(0, 7)) got.push((await ananya("GET", `/lead/${l.id}`)).status);
  assert.deepEqual(got.slice(0, 6), [200, 200, 200, 200, 200, 423]);
});
