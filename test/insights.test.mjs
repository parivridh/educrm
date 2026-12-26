// The rules behind the score, the badges and the small counters.
import test from "node:test";
import assert from "node:assert/strict";
import { score, waitLevel, isCold, noNext, topics, initials, smsParts, whatsappWindow, lateHour, followUps, fill } from "../public/js/insights.js";
const STAGES = ["New", "Contacted", "Counselling", "Applied", "Enrolled"], now = Date.now(), HOUR = 36e5;
const lead = (x) => ({ name: "Aarav Das", course: "BCA", stage: "New", touched: now, n: {}, ...x });

test("a student who is further along and waiting scores higher than a quiet one", () => {
  const hot = score(lead({ stage: "Counselling", wait: now, n: { walkin: 1 } }), STAGES), cold = score(lead({ touched: now - 9 * 24 * HOUR }), STAGES);
  assert.equal(hot.label, "Hot"); assert.equal(cold.label, "Cold"); assert.ok(hot.why.length >= 3 && cold.why[0].includes("quiet"));
});
test("waiting turns amber after an hour and red after four", () => {
  assert.deepEqual([0, now, now - 2 * HOUR, now - 5 * HOUR].map((w) => waitLevel(w, now)), ["", "fresh", "amber", "red"]);
});
test("cold and no-next-step only apply to open students", () => {
  assert.ok(isCold(lead({ touched: now - 4 * 24 * HOUR }), "Not joining", now)); assert.ok(!isCold(lead({ stage: "Enrolled", touched: 0 }), "Not joining", now));
  assert.ok(noNext(lead({}), "Not joining")); assert.ok(!noNext(lead({ due: now }), "Not joining"));
});
test("topics, initials and SMS parts", () => {
  assert.deepEqual(topics("What are the hostel fees?"), ["Fees", "Hostel"]); assert.equal(initials("sneha fernandes"), "SF");
  assert.equal(smsParts("a".repeat(160)), 1); assert.equal(smsParts("a".repeat(161)), 2); assert.equal(smsParts("ನ".repeat(71)), 2); assert.equal(smsParts(""), 0);
});
test("the WhatsApp window closes a day after their last message", () => {
  assert.equal(whatsappWindow([], now), null);
  assert.equal(whatsappWindow([{ ch: "whatsapp", dir: "in", ts: now - 2 * HOUR }], now).open, true);
  assert.equal(whatsappWindow([{ ch: "whatsapp", dir: "in", ts: now - 25 * HOUR }], now).open, false);
});
test("follow-up times are all ahead of us, and saved replies are filled in", () => {
  for (let h = 0; h < 24; h++) { const t = new Date(); t.setHours(h, 30, 0, 0); for (const [name, at] of followUps(t.getTime())) assert.ok(at > t.getTime(), `${name} at ${h}`); }
  assert.ok(lateHour(new Date().setHours(23)) && !lateHour(new Date().setHours(11)));
  assert.equal(fill("Hi {name}, about {course}", lead({ course: "Not decided" })), "Hi Aarav, about your course");
  assert.equal(fill("Hi {name}", lead({ guest: 1 })), "Hi there");
});
