// The office's own rules: who gets moved, who gets a message, and when.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, post } from "./client.mjs";
import { plan, awake, eveBefore, START } from "../src/rules.js";

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, at = (s) => Date.parse(s + "+05:30"), noon = at("2026-12-28T12:00:00"), rules = { ...START, since: noon - 30 * DAY };
const l = (id, more) => ({ id, owner: "rohan", stage: "New", touched: noon, wait: null, due: null, ...more });

test("a new student nobody answers for half an hour moves once, to somebody who is there", () => {
  const list = [l("a", { wait: noon - 31 * MIN }), l("b", { wait: noon - 10 * MIN }), l("c", { wait: noon - 31 * MIN, stage: "Contacted" }), l("d", { wait: noon - 31 * MIN, stop: 1 })];
  const r = plan(rules, list, {}, noon, ["ananya"]); assert.deepEqual(r.move.map((x) => x.id), ["a"]); assert.equal(r.next, noon + 20 * MIN, "and it looks again when the next one is due");
  assert.equal(plan(rules, list, {}, noon, ["rohan"]).move.length, 0, "nobody else is there"); assert.equal(plan(rules, list, { moved: { a: 1 } }, noon, ["ananya"]).move.length, 0);
  assert.equal(plan({ ...rules, since: noon }, list, {}, noon, ["ananya"]).move.length, 0, "it never reaches back to before it was switched on");
});
test("a quiet student gets one friendly word, never at night", () => {
  const q = l("a", { stage: "Counselling", touched: noon - 3 * DAY - HOUR });
  assert.equal(plan(rules, [q], {}, noon, []).chase.length, 1); assert.equal(plan(rules, [q], { asked: { a: noon - HOUR } }, noon, []).chase.length, 0);
  const night = at("2026-12-28T22:30:00"), r = plan(rules, [q], {}, night, []); assert.equal(r.chase.length, 0); assert.equal(r.next, at("2026-12-29T09:00:00"));
  assert.equal(awake(at("2026-12-28T03:00:00")), at("2026-12-28T09:00:00")); assert.equal(plan(rules, [{ ...q, wait: noon - HOUR }], {}, noon, []).chase.length, 0, "a student who is waiting for us is not chased");
});
test("a visit is remembered the evening before, unless it was booked later or changed", () => {
  const visit = at("2026-12-29T11:00:00"), q = l("a", { stage: "Counselling", due: visit }), eve = at("2026-12-28T18:00:00"); assert.equal(eveBefore(visit), eve);
  const v = { visits: { a: { at: visit, set: noon - DAY } } }; assert.equal(plan(rules, [q], v, noon, []).next, eve); assert.equal(plan(rules, [q], v, eve + 1, []).visit.length, 1);
  assert.equal(plan(rules, [{ ...q, due: visit + DAY }], v, eve + 1, []).visit.length, 0); assert.equal(plan(rules, [q], { visits: { a: { at: visit, set: eve + HOUR } } }, eve + 2 * HOUR, []).visit.length, 0);
});
test("the manager chooses the rules, a counsellor cannot, and each can be tried on a sample student", async () => {
  const o = await setup(), boss = await o.who("vikram"), ananya = await o.who("ananya"), now = (await boss("GET", "/channels")).json.rules; assert.equal(now.first.after, 30); assert.ok(now.first.on && now.chase.on && now.visit.on);
  assert.equal((await ananya("POST", "/rules", { ...now, first: { on: false, after: 30 } })).status, 403); assert.equal((await boss("POST", "/rules", { first: { on: true, after: 7 } })).status, 400);
  const r = await boss("POST", "/rules", { first: { on: true, after: 60 }, chase: { on: false, after: 5 }, visit: { on: true } }); assert.equal(r.status, 200); const after = (await boss("GET", "/channels")).json.rules; assert.equal(after.first.after, 60); assert.equal(after.chase.on, false);
  const was = (await boss("GET", "/state")).json.leads, moved = (await boss("POST", "/rules/try", { rule: "first" })).json, l = (await boss("GET", "/state")).json.leads.find((x) => x.id === moved.id); assert.notEqual(l.owner, was.find((x) => x.id === moved.id).owner);
  const asked = (await boss("POST", "/rules/try", { rule: "chase" })).json, file = (await boss("GET", "/lead/" + asked.id)).json; assert.match(JSON.stringify(file), /still thinking about/);
  assert.equal((await boss("POST", "/rules/try", { rule: "visit" })).status, 200);
});
