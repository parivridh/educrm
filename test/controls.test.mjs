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

// ---------- access that ends by itself, and people who notice a sign-in that was not theirs ----------
const IST = 5.5 * 36e5, dated = (days) => new Date(Date.now() + IST + days * 864e5).toISOString().slice(0, 10);
test("counsellors get in only on the working days the manager chose", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya"), today = new Date(Date.now() + IST).getUTCDay();
  const open = { hours: { on: true, from: "00:00", to: "23:59", days: [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== today) }, burst: 15 };
  assert.equal((await boss("POST", "/controls", { ...open, hours: { ...open.hours, days: [] } })).status, 400, "at least one day");
  assert.equal((await boss("POST", "/controls", open)).status, 200);
  assert.equal((await ananya("GET", "/state")).status, 401);
  assert.match((await login(o.id, o.dev, "ananya")).text, /closed today/);
  assert.equal((await boss("GET", "/state")).json.controls.hours.days.includes(today), false);
});
test("the manager chooses after how many minutes a screen that was left alone signs out", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya"), h = { on: false, from: "09:00", to: "19:00" };
  assert.equal((await ananya("GET", "/state")).json.away, 15);
  assert.equal((await boss("POST", "/controls", { hours: h, burst: 15, away: 600 })).status, 400);
  assert.equal((await boss("POST", "/controls", { hours: h, burst: 15, away: 5 })).status, 200);
  assert.equal((await ananya("GET", "/state")).json.away, 5);
});
test("access given until a date ends by itself after that day", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya"), staff = (await boss("GET", "/state")).json.staff, id = staff.find((s) => s.name.startsWith("Ananya")).id, me = staff.find((s) => s.role === "manager").id;
  assert.equal((await ananya("POST", "/until", { user: id, day: dated(9) })).status, 403, "only a manager gives access");
  assert.equal((await boss("POST", "/until", { user: me, day: dated(1) })).status, 400, "a manager cannot shut themselves out");
  assert.equal((await boss("POST", "/until", { user: id, day: "soon" })).status, 400);
  assert.equal((await boss("POST", "/until", { user: id, day: dated(0) })).status, 200);
  assert.equal((await ananya("GET", "/state")).status, 200, "the last day still counts");
  assert.equal((await boss("GET", "/state")).json.staff.find((s) => s.id === id).until, dated(0));
  assert.equal((await boss("POST", "/until", { user: id, day: dated(-1) })).status, 200);
  assert.equal((await ananya("GET", "/state")).status, 401);
  assert.match((await login(o.id, o.dev, "ananya")).text, /access ended/);
  assert.equal((await boss("POST", "/until", { user: id, day: "" })).status, 200);
  assert.equal((await login(o.id, o.dev, "ananya")).status, 200, "and the manager can give it back");
});
test("\"that was not me\" locks the account at once and tells the manager", async () => {
  const o = await setup(), boss = await o.who("vikram"), thief = await o.who("ananya"), ananya = await o.who("ananya"), meera = await o.who("meera");
  assert.equal((await ananya("POST", "/notme", {})).status, 200);
  assert.ok([401, 423].includes((await thief("GET", "/state")).status), "the other login is dead too");
  const s = (await boss("GET", "/state")).json; assert.match(s.staff.find((x) => x.name.startsWith("Ananya")).lock_reason, /not them/);
  assert.equal(s.alerts[0].action, "Reported a sign-in that was not theirs"); assert.equal(s.alerts[0].level, "high");
  assert.equal((await meera("POST", "/notme", {})).status, 200, "the accounts office can say so as well");
});
test("one press signs everybody else out, and the manager notes that the list of people was checked", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya"), farah = await o.who("farah");
  assert.equal((await farah("POST", "/signout", { everyone: true })).status, 403);
  assert.equal((await farah("POST", "/reviewed", {})).status, 403);
  assert.equal((await boss("GET", "/state")).json.reviewed, 0);
  assert.equal((await boss("POST", "/reviewed", {})).status, 200);
  assert.ok(Date.now() - (await boss("GET", "/state")).json.reviewed < 60e3);
  assert.equal((await boss("POST", "/signout", { everyone: true })).status, 200);
  assert.deepEqual([(await ananya("GET", "/state")).status, (await farah("GET", "/state")).status, (await boss("GET", "/state")).status], [401, 401, 200]);
});
