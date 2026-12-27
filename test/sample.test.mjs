// The sample office should look like a real admission desk on an ordinary day, whatever the time is when somebody opens it.
import test from "node:test";
import assert from "node:assert/strict";
import { makeLeads, INBOUND } from "../src/seed.js";
import { minds, about } from "../public/js/minds.js";
import { PLACES } from "../public/js/templates.js";
const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, IST = 5.5 * HOUR, MIDNIGHT = Date.UTC(2026, 11, 28) - IST;
const clock = (t) => ((t + IST) % DAY) / HOUR, times = [0, 3, 6, 9, 10.25, 12, 15, 18, 18.75, 21, 23.9].map((h) => MIDNIGHT + h * HOUR);
const open = (l) => l.stage !== "Enrolled" && !l.lost, waits = (l) => open(l) && l.events.at(-1).dir === "in";

test("follow-ups are planned on the half hour while the office is open, and only a few are late", () => {
  for (const now of times) {
    const due = makeLeads(now).filter((l) => open(l) && l.due && !waits(l));
    assert.ok(due.length > 8);
    for (const l of due) { const h = clock(l.due); assert.ok(h >= 9.5 && h <= 19, `${l.name} at ${h}`); assert.equal((l.due + IST) % (30 * MIN), 0); }
    const late = due.filter((l) => l.due < now); assert.ok(late.length >= 2 && late.length <= 4, `${late.length} late at ${clock(now)}`);
  }
});
test("about a third of the open students are waiting, none of them since yesterday", () => {
  for (const now of times) {
    const all = makeLeads(now), wait = all.filter(waits);
    assert.ok(wait.length >= 7 && wait.length <= 11, `${wait.length} waiting`);
    for (const l of wait) assert.ok(now - l.events.at(-1).ts < 5 * HOUR, `${l.name} waits too long`);
  }
});
test("a conversation is in order, never in the future, and staff do not write at night", () => {
  for (const now of times) for (const l of makeLeads(now)) {
    assert.equal(l.events[0].ts, l.created); assert.equal(l.events[0].dir, "in");
    l.events.forEach((e, i) => { assert.ok(e.ts <= now, `${l.name} hears from the future`); if (i) assert.ok(e.ts > l.events[i - 1].ts, `${l.name} is out of order`); if (e.dir === "out") assert.ok(clock(e.ts) >= 9.4 && clock(e.ts) <= 20, `${l.name} got a reply at ${clock(e.ts)}`); });
  }
});
test("staff answer what was asked, so nobody who has an answer still has an open question", () => {
  for (const now of times) for (const l of makeLeads(now)) if (!l.lost && !waits(l)) assert.deepEqual(minds(l.events).filter((m) => m.open).map((m) => m.topic), [], l.name);
  assert.ok(INBOUND.length >= 12 && new Set(INBOUND).size === INBOUND.length); assert.ok(INBOUND.filter((q) => about(q).length).length >= 10);
});
test("students who left were let down in a way the office can learn from", () => {
  const gone = makeLeads(times[5]).filter((l) => l.lost && l.stage !== "Enrolled"); assert.ok(gone.length >= 3);
  assert.ok(gone.some((l) => minds(l.events).some((m) => m.open)));
});
test("one student is in the sample twice, so that joining two records can be tried", () => {
  for (const now of times) {
    const all = makeLeads(now), by = Map.groupBy(all, (l) => l.name), twice = [...by.values()].filter((x) => x.length > 1);
    assert.equal(twice.length, 1); const [a, b] = twice[0]; assert.equal(twice[0].length, 2);
    assert.ok(open(a) && open(b)); assert.ok(a.phone && b.email && !b.phone && a.email !== b.email, "the second record has only an email address, another one"); assert.equal(a.course, b.course);
  }
});
test("whoever filled in the form came from somewhere a college can name, and the ticks follow the conversation", () => {
  const all = makeLeads(times[5]), via = new Set(all.map((l) => l.via).filter(Boolean)); assert.ok(via.size >= 3);
  for (const l of all) assert.ok(!l.via || (l.source === "form" && Object.hasOwn(PLACES, l.via)), l.name);
  for (const l of all) for (const [i, e] of l.events.entries()) {
    const heard = l.events.slice(i + 1).some((x) => x.dir === "in" && x.ch === "whatsapp");
    assert.equal(e.st ?? null, e.dir !== "out" ? null : e.ch === "whatsapp" ? (heard ? 3 : 2) : e.ch === "sms" ? 2 : null, `${l.name} ${e.ch}`);
  }
});
test("a caller who is waiting was missed, because a call that was picked up leaves nobody waiting", () => {
  let missed = 0;
  for (const now of times) for (const l of makeLeads(now)) for (const [i, e] of l.events.entries()) if (e.ch === "call" && e.dir === "in") {
    const last = i === l.events.length - 1; assert.equal(e.text === "Missed call", last, `${l.name}: ${e.text}`); missed += last;
  }
  assert.ok(missed);
});
test("every channel has been used by somebody, so none of them looks empty", () => {
  for (const now of times) { const used = new Set(makeLeads(now).flatMap((l) => l.events.map((e) => e.ch))); for (const ch of ["whatsapp", "call", "sms", "email", "chat", "video", "walkin", "form"]) assert.ok(used.has(ch), ch); }
});
