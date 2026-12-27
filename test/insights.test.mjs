// The rules behind the score, the badges and the small counters.
import test from "node:test";
import assert from "node:assert/strict";
import { answers, score, waitLevel, isCold, noNext, topics, initials, smsParts, whatsappWindow, lateHour, followUps, fill, stay, perThousand, halfHours, nextDay, dueToday, nextUp, reach, came, twinOf, narrow, week, pivot } from "../public/js/insights.js";
import { suited } from "../public/js/templates.js";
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

test("no ready time to call is at night, and moving a follow-up keeps its time of day", () => {
  const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), hour = (t) => new Date(t).getHours() + new Date(t).getMinutes() / 60;
  for (let h = 0; h < 24; h++) for (const [name, t] of followUps(at(28, h, 40))) assert.ok(hour(t) >= 9 && hour(t) <= 20, `${name} at ${h}:40 is ${hour(t)}`);
  assert.equal(nextDay(at(28, 15), at(28, 11)), at(29, 15)); assert.equal(nextDay(at(20, 15), at(28, 11)), at(29, 15), "a late one goes to tomorrow, not to the day after it was due");
  assert.equal(nextDay(at(28, 3), at(28, 11)), at(29, 10), "and never to three in the morning");
});
test("the times offered for a day are the half hours the office is open, and none that has passed", () => {
  const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), text = (l) => l.map((t) => new Date(t).toTimeString().slice(0, 5));
  const all = text(halfHours(at(29, 0), at(28, 12))); assert.equal(all[0], "09:30"); assert.equal(all.at(-1), "19:00"); assert.equal(all.length, 20);
  assert.equal(text(halfHours(at(28, 0), at(28, 16, 10)))[0], "16:30"); assert.deepEqual(halfHours(at(28, 0), at(28, 21)), []);
});

test("whoever tried to call comes before everyone who wrote, and someone on their page comes before both", () => {
  const a = { name: "Wrote first", wait: now - 5 * HOUR, wch: "whatsapp" }, b = { name: "Called", wait: now - HOUR, wch: "call" }, c = { name: "On the page", wait: now, wch: "chat", online: true }, d = { name: "Wrote later", wait: now - 2 * HOUR, wch: "email" };
  assert.deepEqual([a, b, c, d].sort(nextUp).map((l) => l.name), ["On the page", "Called", "Wrote first", "Wrote later"]);
});
test("a message to many says who gets it, who is left out and why, and what it costs", () => {
  const list = [lead({ phone: "Hidden", email: "Hidden" }), lead({ phone: "Hidden" }), lead({ email: "Hidden" }), lead({ phone: "Hidden", stop: now })];
  const wa = reach(list, "whatsapp", "", "marketing"); assert.equal(wa.go.length, 2); assert.deepEqual(wa.skipped, [["no phone number yet", 1], ["asked for no contact", 1]]); assert.equal(wa.cost.toFixed(2), "1.73");
  assert.equal(reach(list, "whatsapp", "", "utility").cost.toFixed(2), "0.23");
  const sms = reach(list, "sms", "a".repeat(161)); assert.equal(sms.go.length, 2); assert.equal(sms.cost, 1, "two people, two parts each, 25 paise a part");
  const mail = reach(list, "email", "Hello"); assert.equal(mail.go.length, 2); assert.deepEqual(mail.skipped, [["no email yet", 1], ["asked for no contact", 1]]); assert.equal(mail.cost, 0);
});
test("the ready message offered first fits where the student is", () => {
  assert.equal(suited(lead({ stage: "New", wait: now, wch: "call" })).id, "missed", "somebody who rang asked nothing yet");
  assert.equal(suited(lead({ stage: "Applied" })).id, "documents"); assert.equal(suited(lead({ wait: now })).id, "answer"); assert.equal(suited(lead({ stage: "New" })).id, "answer", "nobody has answered them yet"); assert.equal(suited(lead({ stage: "Counselling" })).id, "hello");
});
test("reports count students by the poster, fair or link they came from, and how many joined", () => {
  assert.deepEqual(came([lead({ via: "fair" }), lead({ via: "fair", stage: "Enrolled" }), lead({ via: "poster" }), lead({})]), [["Education fair", 2, 1], ["Poster", 1, 0]]);
});
test("only two open records with the same full name are offered as one student", () => {
  const a = lead({ id: "a", roll: "1" }), S = (...rest) => [a, ...rest.map((x, i) => lead({ id: "x" + i, ...x }))], none = new Set();
  assert.equal(twinOf(a, S({ name: "aarav  das" }), "Not joining", none).id, "x0"); assert.equal(twinOf(a, S({ name: "Aarav Das", stage: "Enrolled" }, { name: "Aarav Dash" }), "Not joining", none), undefined);
  assert.equal(twinOf(a, S({}), "Not joining", new Set(["a x0"])), undefined, "someone already said they are two people"); assert.equal(twinOf(lead({ id: "b", name: "Aarav" }), S({ name: "Aarav" }), "Not joining", none), undefined, "a first name alone says nothing");
});

// ---------- what a student worries about, and why students are lost ----------
import { minds, parents, story, findings } from "../public/js/minds.js";
import { ask } from "../public/js/ask.js";
import { whatIf } from "../public/js/whatif.js";
const said = (dir, text, h, ch = "whatsapp") => ({ dir, text, ch, ts: now - h * HOUR, who: dir === "in" ? "Aarav Das" : "Ananya Rao" });

test("a worry stays open until somebody writes about that same thing or talks to them", () => {
  const t = [said("in", "Can I pay the first semester in two parts?", 50), said("in", "Is there a hostel?", 49), said("out", "Yes, hostel is optional and billed separately.", 40)];
  assert.deepEqual(minds(t).map((m) => [m.topic, m.open]), [["Fees", true], ["Hostel", false]]);
  assert.ok(minds([...t, said("out", "Outgoing call, 6 min 20 sec", 5, "call")]).every((m) => !m.open), "a call after the question counts as an answer");
  assert.ok(minds([...t, said("out", "Outgoing call, not answered", 5, "call")])[0].open, "a call nobody picked up does not");
  assert.equal(minds([...t, said("in", "And the hostel fees?", 2)]).find((m) => m.topic === "Hostel").open, true, "asked again, open again");
  assert.deepEqual(minds([said("sys", "Fees too high", 3, "note")]), [], "what staff write is not the student’s worry");
});
test("parents are noticed only when the student mentions them", () => {
  assert.ok(parents([said("in", "My father wants to speak to someone about placements.", 3)]));
  assert.ok(!parents([said("out", "Bring a parent along if you like.", 3), said("in", "Is the test online?", 2)]));
});
test("the story of a lost student names the longest wait and what was never answered", () => {
  const t = [said("in", "Is there a hostel?", 100), said("out", "Applications are open until 31 January.", 70), said("in", "Can I pay in two parts?", 60)], s = story(t, now - 10 * HOUR);
  assert.equal(Math.round(s.wait / HOUR), 50); assert.deepEqual(s.open, ["Hostel", "Fees"]); assert.equal(Math.round(s.first / HOUR), 30);
  assert.match(s.verdict, /hostel and fees/); assert.match(s.verdict, /nobody answered/i);
  assert.match(story([said("in", "Is there a hostel?", 9), said("out", "Yes, there is a hostel.", 8.5)], now, "Fees too high").verdict, /Every question was answered/);
  assert.match(story([], now).verdict, /never wrote/i);
});
test("the biggest problems come from the counts, and a quiet office has none", () => {
  const S = { stages: STAGES, lost: "Not joining", staff: [{ id: "a", name: "Ananya Rao", role: "counsellor" }], leads: [...Array(8)].map((_, i) => lead({ id: "l" + i, owner: "a", due: now + HOUR, stage: i < 6 ? "Contacted" : "Enrolled" })) };
  const f = findings(S, { minds: { l0: { open: ["Fees"] }, l1: { open: ["Fees", "Hostel"] }, l7: { open: ["Fees"] } }, reply: {} }, now);
  const q = f.find((x) => x.kind === "open"); assert.deepEqual(q.ids, ["l0", "l1"]); assert.match(q.title, /2 students/); assert.match(q.why, /fees \(2\)/i);
  const d = f.find((x) => x.kind === "drop"); assert.match(d.title, /Contacted/); assert.equal(d.ids.length, 6);
  assert.deepEqual(findings({ ...S, leads: [] }, { minds: {}, reply: {} }, now), []);
});
test("a question in plain words finds the right students and says what it understood", () => {
  const S = { stages: STAGES, lost: "Not joining", courses: ["BBA", "B.Com", "B.Tech"], langs: ["Hindi", "Kannada"], staff: [{ id: "f", name: "Farah Khan", role: "counsellor" }], leads: [
    lead({ id: "1", course: "BBA", city: "Kochi", wait: now - 50 * HOUR, owner: "f" }), lead({ id: "2", course: "BBA", city: "Pune", owner: "f", wait: now - HOUR }), lead({ id: "3", course: "B.Tech", city: "Kochi", stage: "Enrolled", owner: "x" }), lead({ id: "4", course: "B.Com", city: "Kochi", stage: "Not joining", owner: "x", wait: now })] };
  const ids = (q) => ask(q, S, now)?.ids;
  assert.deepEqual(ids("BBA students waiting"), ["1", "2"]); assert.deepEqual(ids("which bba students from kochi are waiting over 2 days?"), ["1"]);
  assert.deepEqual(ids("how many btech students enrolled"), ["3"]); assert.deepEqual(ids("Farah's students from Pune"), ["2"]); assert.deepEqual(ids("not joining"), ["4"]);
  assert.deepEqual(ids("students not enrolled from kochi"), ["1", "4"]);
  assert.equal(ask("Aarav Das", S, now), null, "a name is not a question"); assert.deepEqual(ask("bba waiting", S, now).said.split(", ").sort(), ["BBA", "waiting for a reply"]);
  assert.deepEqual(ask("bba students with red hair", S, now).skipped, ["red", "hair"], "what was not understood is said out loud");
});
test("moving one step moves only what follows it", () => {
  assert.deepEqual(whatIf([100, 50, 20, 10, 5], [0.5, 0.4, 0.5, 0.5]).map(Math.round), [100, 50, 20, 10, 5]);
  assert.deepEqual(whatIf([100, 50, 20, 10, 5], [0.5, 0.8, 0.5, 0.5]).map(Math.round), [100, 50, 40, 20, 10]);
});

test("how many counsellors: more students, longer talks or more talks never need fewer people", async () => {
  const { need, asking, team } = await import("../public/js/insights.js");
  assert.equal(need({ enquiries: 800, talks: 4, minutes: 8 }), 4); // 25,600 minutes of talking, and one person has 7,500 a month
  assert.equal(need({ enquiries: 1, talks: 1, minutes: 2 }), 1, "never nobody");
  for (const k of ["enquiries", "talks", "minutes"]) { let last = 0; for (let i = 1; i < 60; i++) { const n = need({ enquiries: 600, talks: 4, minutes: 8, [k]: i * 7 }); assert.ok(n >= last && Number.isInteger(n)); last = n; } }
  assert.equal(asking({ seats: 240, oneIn: 8, months: 3 }), 640);
  assert.deepEqual([1, 5, 6, 20, 21, 50, 51].map(team), ["1 to 5", "1 to 5", "6 to 20", "6 to 20", "21 to 50", "21 to 50", "More than 50"]);
});

test("without an AI, rough words are still tidied by plain rules, and nothing is added", async () => {
  const { tidy } = await import("../public/js/insights.js");
  assert.equal(tidy("hostel is avlbl, il send u the fees tmrw", "Meera"), "Hi Meera, hostel is available, I'll send you the fees tomorrow.");
  assert.equal(tidy("Hi Meera, see you soon!", "Meera"), "Hi Meera, see you soon!");
  assert.equal(tidy("  can u   call me ?", ""), "Can you call me?");
  assert.equal(tidy("called, no ans", "Meera", true), "Called, no answer.");
});
test("the pipeline knows how many move on, who is likely to join, and the best next move for each student", async () => {
  const { flow, likely, moves } = await import("../public/js/insights.js"), now = Date.UTC(2026, 11, 27, 6), H = 36e5, ST = ["New", "Contacted", "Counselling", "Applied", "Enrolled"], LOST = "Not joining";
  const s = (id, stage, more) => ({ id, name: id, stage, touched: now, n: {}, phone: "Hidden", ...more });
  const all = [s("a", "New"), s("b", "New"), s("c", "Contacted"), s("d", "Applied"), s("e", "Enrolled"), s("gone", LOST)];
  assert.deepEqual(flow(all, ST), [{ stage: "New", here: 2, reached: 5, on: 60 }, { stage: "Contacted", here: 1, reached: 3, on: 67 }, { stage: "Counselling", here: 0, reached: 2, on: 100 }, { stage: "Applied", here: 1, reached: 2, on: 50 }, { stage: "Enrolled", here: 1, reached: 1, on: null }]);
  assert.equal(flow([], ST)[0].on, null, "nothing is worked out from nobody");
  assert.equal(likely([s("a", "New"), s("b", "New"), s("e", "Enrolled"), s("gone", LOST)], ST, LOST, now), 1.4, "20% and 20% and one who has already joined");
  const list = moves([
    s("quiet", "Counselling", { touched: now - 5 * 24 * H }), s("met", "Contacted", { n: { walkin: 1 } }), s("late", "Applied", { due: now - 3 * H }), s("asked", "New", { wait: now - 2 * H, wch: "whatsapp" }), s("rang", "Counselling", { wait: now - H, wch: "call" }),
    s("fine", "Applied", { due: now + 9 * H }), s("done", "Enrolled", { wait: 0 }), s("left", LOST, { wait: now }), s("stop", "Contacted", { stop: now, touched: now - 9 * 24 * H }), s("spoke", "New", { n: { whatsapp: 2, system: 4 } }), s("fresh", "New", { n: { form: 1, system: 1 } }),
  ], ST, LOST, now);
  assert.deepEqual(list.map((m) => [m.id, m.kind]), [["rang", "call"], ["asked", "reply"], ["late", "due"], ["met", "stage"], ["spoke", "stage"], ["quiet", "chase"]]);
  assert.deepEqual(list.filter((m) => m.kind === "stage").map((m) => [m.to, m.why]), [["Counselling", "They visited the office"], ["Contacted", "You have already spoken"]]);
});
test("a student is stuck once they pass the time a stage should take, and never after they enrol", () => {
  const at = (stage, d) => stay(lead({ stage, since: now - d * 24 * HOUR }), STAGES, now);
  assert.deepEqual([at("New", 0.5).stuck, at("New", 2).stuck], [false, true]);
  assert.deepEqual([at("Counselling", 6).stuck, at("Counselling", 8).stuck], [false, true]);
  assert.equal(at("Contacted", 5).days, 5); assert.equal(at("Contacted", 5).limit, 3);
  assert.equal(at("Enrolled", 90).stuck, false); assert.equal(at("Not joining", 90).stuck, false);
});
test("the cost of a thousand applicants adds up from what each message costs", () => {
  const r = perThousand({ wa: 10, sms: 2 });
  assert.equal(r.rows.find((x) => x[0] === "WhatsApp replies")[2], 1035); // the first 1,000 replies are free
  assert.equal(r.total, 1535); assert.equal(r.each, 1.54);
  assert.equal(perThousand({ wa: 1, sms: 0 }).total, 0);
});
test("a student who is waiting for a reply is counted as waiting, not as a follow-up for today too", () => {
  assert.equal(dueToday(lead({ due: now }), now), true); assert.equal(dueToday(lead({ due: now, wait: now - HOUR }), now), false);
});

test("a question about seats is answered with the real number, and never with a guess", () => {
  const l = { name: "Riya Nair", course: "BBA" }, q = "How many seats are left in this course?";
  assert.match(answers(q, l, { BBA: 7 })[0], /^There are 7 seats left in BBA\./); assert.match(answers(q, l, { BBA: 1 })[0], /^There is 1 seat left in BBA\./); assert.match(answers(q, l, { BBA: 0 })[0], /BBA is full/);
  for (const none of [{}, undefined, { MBA: 4 }]) assert.match(answers(q, l, none)[0], /^I will check how many seats are left in BBA/);
  assert.match(answers(q, { ...l, course: "Not decided" }, { BBA: 7 })[0], /which course/i);
});
test("reports can be narrowed by day, course, counsellor, stage and where a student came from", () => {
  const day = (n) => new Date(2026, 11, n, 15).getTime(), list = [lead({ course: "BBA", owner: "a", source: "whatsapp", created: day(10) }), lead({ course: "BBA", owner: "b", stage: "Enrolled", source: "form", created: day(12) }), lead({ course: "BCA", owner: "a", source: "form", created: day(14) })];
  assert.equal(narrow(list, {}).length, 3); assert.equal(narrow(list, { course: "BBA" }).length, 2); assert.equal(narrow(list, { owner: "a", source: "form" }).length, 1);
  assert.equal(narrow(list, { from: "2026-12-12" }).length, 2, "the first day counts"); assert.equal(narrow(list, { from: "2026-12-12", to: "2026-12-12" }).length, 1, "so does the last"); assert.equal(narrow(list, { stage: "Enrolled" }).length, 1);
});
test("this week is set against the week before", () => {
  const at = (d) => lead({ created: now - d * 24 * HOUR }), r = week([at(1), at(2), at(6), at(8), at(9), at(20)], now);
  assert.deepEqual([r.now, r.before, r.change], [3, 2, 50]); assert.equal(week([at(1)], now).change, null, "nothing to compare with");
});
test("a custom report counts students by any two things, and its totals agree", () => {
  const list = [lead({ course: "BBA", stage: "Enrolled" }), lead({ course: "BBA", stage: "New", wait: now }), lead({ course: "BCA", stage: "New" })], by = { course: (l) => l.course, stage: (l) => l.stage };
  const t = pivot(list, by.course, by.stage, ["students", "joined", "rate", "waiting"], STAGES);
  assert.deepEqual(t.cols, ["New", "Enrolled"], "columns keep the order of the pipeline"); assert.deepEqual(t.rows.map((r) => r.name), ["BBA", "BCA"], "the biggest first");
  const bba = t.rows[0]; assert.equal(bba.cells[t.cols.indexOf("New")][0], 1); assert.deepEqual(bba.total, [2, 1, 50, 1]); assert.deepEqual(t.total, [3, 1, 33, 1]);
  const flat = pivot(list, by.course, null, ["students"]); assert.deepEqual(flat.cols, []); assert.deepEqual(flat.rows[0].total, [2]);
  assert.ok(!JSON.stringify(t).includes("Aarav"), "a report holds counts and never a name");
});
