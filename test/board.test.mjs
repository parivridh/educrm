// The workspace: a to-do list nobody else sees, notices and targets that only a lead or a manager sets, fee plans that add up, and who to call.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, line } from "./client.mjs";
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.document ??= { documentElement: { dataset: {} }, addEventListener() {} }; globalThis.location ??= { search: "", pathname: "/w/x" }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { split, callList, seatList } = await import("../public/js/tools.js");

test("a to-do list belongs to one person, and cannot hold a phone number", async () => {
  const o = await setup(), a = await o.who("ananya"), v = await o.who("vikram");
  const r = (await a("POST", "/board", { do: "todo", text: "Print the hostel forms" })).json; const x = r.todo.at(-1); assert.equal(x.text, "Print the hostel forms");
  assert.equal((await a("POST", "/board", { do: "tick", id: x.id })).json.todo.at(-1).done, true); assert.ok(!(await v("GET", "/board")).text.includes("Print the hostel forms"));
  assert.equal((await a("POST", "/board", { do: "todo", text: "Ring 98765 43210" })).status, 400); assert.ok((await a("POST", "/board", { do: "clear" })).json.todo.every((t) => !t.done && t.id !== x.id));
});
test("a notice reaches everybody at once, and a counsellor can neither write one nor set a target", async () => {
  const o = await setup(), a = await o.who("ananya"), v = await o.who("vikram"), live = await line(o, a);
  assert.equal((await a("POST", "/board", { do: "notice", text: "Free lunch" })).status, 403); assert.equal((await a("POST", "/board", { do: "target", user: "ananya", n: 1 })).status, 403);
  await v("POST", "/board", { do: "notice", text: "Open day on Saturday" }); assert.equal((await live.until((m) => m.t === "notice")).text, "Open day on Saturday"); live.close();
  for (const [user, n] of [["ananya", 12], ["rohan", 9]]) assert.equal((await v("POST", "/board", { do: "target", user, n })).status, 200);
  const mine = (await a("GET", "/board")).json; assert.equal(mine.notices[0].by, "Vikram Sethi"); assert.deepEqual(mine.targets, { ananya: 12 }, "not what a colleague aims for");
});
test("a fee plan always adds up to the fee", () => {
  for (const [fee, off, parts] of [[90000, 10, 3], [100001, 35, 7], [55555, 0, 12], [80000, 100, 4], [1000, 5, 1]]) { const p = split(fee, off, parts); assert.equal(p.list.length, parts); assert.equal(p.list.reduce((a, b) => a + b, 0), p.total); assert.equal(p.total + p.saved, Math.round(fee)); assert.ok(p.list.every((n) => n >= 0)); }
});
test("the call list puts missed calls first and leaves out whoever asked for no contact", () => {
  const now = Date.now(), H = 36e5, base = { stage: "Contacted", phone: "Hidden", n: {}, touched: now, created: now }, S = { stages: ["New", "Contacted", "Counselling", "Applied", "Enrolled"], lost: "Not joining", leads: [{ ...base, id: "late", due: now - H }, { ...base, id: "rang", wait: now - H, wch: "call" }, { ...base, id: "no", wait: now - H, wch: "call", stop: 1 }, { ...base, id: "calm" }, { ...base, id: "nophone", phone: "", due: now - H }] };
  assert.deepEqual(callList(S, now).map((x) => x.l.id), ["rang", "late"]);
});
test("the day report counts itself, is handed in with a note, and a counsellor only ever sees their own", async () => {
  const o = await setup(), a = await o.who("ananya"), k = await o.who("kavita"), live = await line(o, k), of = (r, id) => r.json.rows.find((x) => x.id === id);
  const was = of(await a("GET", "/day"), "ananya"), mine = (await a("GET", "/state")).json.leads.find((l) => l.stage === "Contacted" && !l.stop);
  assert.equal((await a("POST", `/lead/${mine.id}/send`, { channel: "note", text: "Will call on Monday" })).status, 200); assert.equal((await a("POST", `/lead/${mine.id}/stage`, { stage: "Counselling" })).status, 200);
  const r = await a("GET", "/day"), now = of(r, "ananya"); assert.equal(r.json.rows.length, 1); assert.equal(now.moved, was.moved + 1); assert.equal(now.sent, was.sent, "a note is not a message");
  assert.equal((await a("POST", "/day", { note: "Ring 98765 43210" })).status, 400); assert.equal((await a("POST", "/day", { note: "Two parents visit tomorrow" })).status, 200); assert.equal((await live.until((m) => m.t === "day")).by, "Ananya Rao"); live.close();
  const all = await k("GET", "/day"); assert.equal(all.json.rows.length, 4); assert.equal(of(all, "ananya").note, "Two parents visit tomorrow"); assert.ok(of(all, "ananya").in > 0); assert.ok(!of(all, "rohan").in); assert.equal((await k("POST", "/day", {})).status, 403);
});
test("seats left suggests whoever has applied and is closest to joining", () => {
  const now = Date.now(), base = { phone: "Hidden", n: {}, touched: now, created: now, course: "BBA" }, S = { stages: ["New", "Contacted", "Counselling", "Applied", "Enrolled"], lost: "Not joining", courses: ["BBA", "MBA"], seats: { BBA: 3 }, left: { BBA: 2 }, leads: [{ ...base, id: "new", stage: "New" }, { ...base, id: "applied", stage: "Applied" }, { ...base, id: "in", stage: "Enrolled" }, { ...base, id: "no", stage: "Applied", stop: 1 }, { ...base, id: "mba", stage: "Applied", course: "MBA" }] };
  const [bba, mba] = seatList(S, now); assert.equal(bba.left, 2); assert.equal(bba.applied, 2); assert.deepEqual(bba.ask.map((l) => l.id), ["applied"]); assert.equal(mba.left, null, "never a guess");
});
