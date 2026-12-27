// A parent's yes for a student under 18, undoing a move, and seats per course.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, raw, post } from "./client.mjs";
import { writing } from "../src/brief.js";

const o = await setup(), boss = await o.who("vikram"), list = async (who = boss) => (await who("GET", "/state")).json.leads;
test("nobody writes to a student under 18 before a parent has agreed, on their own phone", async () => {
  const { portal } = (await post(`/api/${o.id}/enquire`, { name: "Young Student", phone: "1777755555", course: "BBA", lang: "English", consent: true, minor: true })).json, page = (m, p, b) => raw(m, `/api/${o.id}${p}`, b && JSON.stringify(b), { "x-portal": portal });
  const l = (await list()).find((x) => x.name === "Young Student"), send = (channel) => boss("POST", `/lead/${l.id}/send`, { channel, text: "Hello, how can I help you with the course?" }); assert.equal(l.consent.minor, 1);
  const no = await send("sms"); assert.equal(no.status, 400); assert.match(no.json.error, /under 18/); assert.equal((await boss("POST", `/lead/${l.id}/due`, { due: Date.now() + 36e5 })).status, 400);
  assert.equal((await page("GET", "/me")).json.parent, 1); const { code } = (await page("POST", "/me/parent", {})).json, desk = (p, b) => post(`/api/${o.id}/desk${p}`, { code, ...b });
  assert.deepEqual((await desk("/open", {})).json, { name: "Young", course: "BBA", lang: "English", parent: true }); assert.equal((await desk("/enter", {})).status, 400, "it opens no page"); assert.equal((await desk("", { phone: "1777755556", consent: true })).status, 400);
  assert.equal((await desk("/parent", { name: "Meena Student", rel: "mother" })).status, 400, "the box has to be ticked"); assert.equal((await desk("/parent", { name: "Meena Student", rel: "mother", adult: true })).status, 200); assert.equal((await desk("/parent", { name: "Meena Student", rel: "mother", adult: true })).status, 404, "once");
  const after = (await list()).find((x) => x.id === l.id); assert.equal(after.consent.parent.rel, "mother"); assert.ok(!JSON.stringify(after).includes("Meena") && !after.consent.parent.who, "staff do not get the parent's name");
  assert.equal((await send("sms")).status, 200); assert.equal((await page("GET", "/me")).json.parent, 2); assert.equal((await page("POST", "/me/parent", {})).status, 400);
});
test("a move can be undone for a minute by whoever made it, with everything it cleared", async () => {
  const l = (await list()).find((x) => x.stage === "Counselling" && x.wait && x.due), other = await o.who("kavita"); await boss("POST", `/lead/${l.id}/stage`, { stage: "Enrolled" });
  const gone = (await list()).find((x) => x.id === l.id); assert.equal(gone.wait, null); assert.equal((await other("POST", `/lead/${l.id}/back`, {})).status, 400);
  assert.equal((await boss("POST", `/lead/${l.id}/back`, {})).status, 200); const back = (await list()).find((x) => x.id === l.id); for (const k of ["stage", "wait", "due", "unread", "since"]) assert.equal(back[k], l[k], k); assert.equal((await boss("POST", `/lead/${l.id}/back`, {})).status, 400);
});
test("the manager sets the seats, and everybody sees them", async () => {
  const a = await o.who("ananya"); assert.equal((await a("POST", "/seats", { seats: { BBA: 60 } })).status, 403); assert.deepEqual((await boss("POST", "/seats", { seats: { BBA: 60, MBA: 0, Magic: 5 } })).json.seats, { BBA: 60 }); assert.deepEqual((await a("GET", "/state")).json.seats, { BBA: 60 });
});
test("a student corrects their own details, and the old ones stay in the history", async () => {
  const { portal } = (await post(`/api/${o.id}/enquire`, { name: "Rong Spelling", phone: "1777766666", course: "BBA", lang: "English", consent: true })).json, page = (m, p, b) => raw(m, `/api/${o.id}${p}`, b && JSON.stringify(b), { "x-portal": portal });
  assert.equal((await page("POST", "/me/fix", { name: "x" })).status, 400); assert.equal((await page("POST", "/me/fix", { name: "Call 98765 43210" })).status, 400); assert.equal((await page("POST", "/me/fix", { name: "Right Spelling", course: "MBA", lang: "Hindi", city: "Mysuru", stage: "Enrolled", phone: "1777700000" })).status, 200);
  const l = (await list()).find((x) => x.name === "Right Spelling"); assert.equal(l.course, "MBA"); assert.equal(l.lang, "Hindi"); assert.equal(l.city, "Mysuru"); assert.equal(l.stage, "New", "only their own details");
  const about = (await page("GET", "/me/about")).json; assert.equal(about.name, "Right Spelling"); assert.equal(about.course, "MBA"); assert.match(about.phone, /66$/, "a number is not changed here");
  const { rows } = (await boss("GET", `/lead/${l.id}/history`)).json; assert.ok(rows.some((r) => r.was === "Rong Spelling" && r.now === "Right Spelling" && /student/i.test(r.who)));
});

test("everybody knows how many seats are left, also a counsellor who sees only their own students, and so does the AI", async () => {
  await boss("POST", "/seats", { seats: { BBA: 30 } }); const all = (await list()).filter((l) => l.course === "BBA"), won = all.filter((l) => l.stage === "Enrolled").length, a = await o.who("ananya"), left = async (who) => (await who("GET", "/state")).json.left;
  assert.deepEqual(await left(a), { BBA: 30 - won }); assert.deepEqual(await left(boss), { BBA: 30 - won });
  const l = all.find((x) => x.stage === "Applied" || x.stage === "Counselling" || x.stage === "New"); await boss("POST", `/lead/${l.id}/stage`, { stage: "Enrolled" }); assert.equal((await left(a)).BBA, 29 - won);
  const asked = writing({ name: "Riya Nair", course: "BBA", stage: "New", lang: "English", left: 7 }, [], []).at(-1).content; assert.match(asked, /Seats left in BBA: 7\./);
  assert.ok(!/Seats left/.test(writing({ name: "Riya Nair", course: "BBA", stage: "New", lang: "English" }, [], []).at(-1).content), "nothing is said when nobody has set the seats");
});
test("a team lead writes the replies everybody can use, and no contact detail can hide in one", async () => {
  const a = await o.who("ananya"), k = await o.who("kavita"), list = [["fees", "Hi {name}, the {course} fees can be paid in two parts."], ["bus", "College buses run on nine routes."]];
  assert.equal((await a("POST", "/replies", { list })).status, 403); assert.deepEqual((await k("POST", "/replies", { list: [...list, ["", "x"], ["Bad Name!", "Kept, with a tidy name"]] })).json.saved, [...list, ["bad-name", "Kept, with a tidy name"]]);
  assert.equal((await a("GET", "/state")).json.saved.length, 3); assert.equal((await k("POST", "/replies", { list: [["me", "Call me on 98765 43210"]] })).status, 400); assert.equal((await k("POST", "/replies", { list: [] })).status, 400, "at least one");
  assert.equal((await a("GET", "/state")).json.saved.length, 3, "a refused list changes nothing");
});
