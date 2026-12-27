// Mark sheets and ID proofs: the most private thing a student hands over. They come from the student's own phone, are kept scrambled,
// can only be looked at, and the student can see everyone who opened them.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, BASE, raw, post, line } from "./client.mjs";

const o = await setup(), vikram = await o.who("vikram"), kavita = await o.who("kavita"), meera = await o.who("meera"), HOUR = 36e5;
let n = 0;
const enquire = async (name = "Paper Student " + ++n, more = {}) => {
  const { portal } = (await post(`/api/${o.id}/enquire`, { name, phone: "18888" + String(10000 + ++n), course: "BBA", question: "What do you need from me?", consent: true, ...more })).json, l = (await vikram("GET", "/state")).json.leads.find((x) => x.name === name);
  return { portal, l, own: await o.who(l.owner), me: (method, path, body) => raw(method, `/api/${o.id}/me${path}`, body && JSON.stringify(body), { "x-portal": portal }), send: async (kind, bytes) => { const r = await fetch(`${BASE}/api/${o.id}/me/paper/${kind}`, { method: "POST", headers: { "x-portal": portal, "content-type": "image/jpeg" }, body: bytes }); return { status: r.status, json: await r.json() }; } };
};
// A photo as a phone makes it: the picture's size, and a hidden block that says where it was taken.
const part = (code, body) => Buffer.concat([Buffer.from([0xff, code, (body.length + 2) >> 8, (body.length + 2) & 255]), body]);
const photo = ({ w = 1200, h = 1600, hidden = "Exif\0\0GPS 12.9716 77.5946 taken at home", ink = "the picture itself" } = {}) => Buffer.concat([Buffer.from([0xff, 0xd8]), part(0xe0, Buffer.from("JFIF\0 1.1")), part(0xe1, Buffer.from(hidden)), part(0xfe, Buffer.from("Comment by the camera")), part(0xc0, Buffer.from([8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0])), part(0xda, Buffer.from([1, 1, 0, 0, 63, 0])), Buffer.from(ink), Buffer.from([0xff, 0xd9])]);
const view = async (ask, id, kind) => ask("POST", `/lead/${id}/view`, { kind });

test("a photo of a mark sheet arrives, loses its hidden location, and opens only for the people who look after the student", async () => {
  const s = await enquire(); assert.equal((await s.send("twelve", photo())).status, 200);
  const l = (await s.own("GET", "/state")).json.leads.find((x) => x.id === s.l.id); assert.equal(l.docs.twelve.s, 1); assert.equal(l.wch, "form", "the question they asked first is still waiting");
  const r = await view(s.own, s.l.id, "twelve"), back = Buffer.from(r.json.photo, "base64"); assert.equal(r.status, 200);
  assert.ok(back.includes("the picture itself")); assert.ok(back.subarray(0, 2).equals(Buffer.from([0xff, 0xd8])));
  for (const gone of ["GPS", "Exif", "Comment"]) assert.ok(!back.includes(gone), gone + " is taken out");
  const other = await o.who(["ananya", "rohan", "farah", "joseph"].find((x) => x !== s.l.owner));
  assert.equal((await view(other, s.l.id, "twelve")).status, 403); assert.equal((await view(meera, s.l.id, "twelve")).status, 403);
  for (const boss of [kavita, vikram]) assert.equal((await view(boss, s.l.id, "twelve")).status, 200);
  assert.equal((await view(s.own, s.l.id, "id")).status, 404, "nothing was sent for that one");
});
test("what only calls itself a photo is refused, and so is one that is too big", async () => {
  const s = await enquire();
  for (const [bad, why] of [[Buffer.from("<html><script>alert(1)</script>"), "a web page"], [Buffer.from("%PDF-1.7 and more"), "a PDF"], [Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "a cut off photo"], [photo({ w: 9000 }), "a giant"], [Buffer.concat([photo(), Buffer.alloc(700001)]), "too many bytes"], [Buffer.alloc(0), "nothing"]]) assert.ok([400, 413].includes((await s.send("twelve", bad)).status), why);
  assert.equal((await s.send("passport", photo())).status, 400, "a kind we never ask for");
  assert.equal((await s.me("GET", "")).json.papers.find((p) => p.kind === "twelve").s, undefined);
});
test("only a page that is surely the student's own may send papers", async () => {
  const first = await enquire("Real Owner", { phone: "1888877777" }); await post(`/api/${o.id}/enquire`, { name: "Real Owner", phone: "1888877777", consent: true });
  const guess = (await post(`/api/${o.id}/enquire`, { name: "Someone Else", phone: "1888877777", consent: true })).json.portal;
  const r = await fetch(`${BASE}/api/${o.id}/me/paper/twelve`, { method: "POST", headers: { "x-portal": guess }, body: photo() }); assert.equal(r.status, 403);
  assert.equal((await raw("GET", `/api/${o.id}/me`, undefined, { "x-portal": guess })).json.papers, undefined, "and it is not told what the college has");
  assert.equal((await raw("GET", `/api/${o.id}/me/seen`, undefined, { "x-portal": guess })).status, 403); assert.ok(first.portal);
});
test("the student sees who opened their file and when, and one press tells the manager that something is wrong", async () => {
  const s = await enquire(), desk = await line(o, vikram); await s.send("id", photo()); await s.own("GET", `/lead/${s.l.id}`); await view(s.own, s.l.id, "id"); await view(vikram, s.l.id, "id");
  const { seen } = (await s.me("GET", "/seen")).json; assert.equal(seen[0].who, "Vikram Sethi"); assert.equal(seen[0].kind, "id"); assert.equal(seen[0].role, "manager"); assert.ok(Math.abs(seen[0].ts - Date.now()) < 5000);
  assert.ok(seen.some((x) => x.kind === "id" && x.role === "counsellor") && seen.some((x) => !x.kind)); assert.ok(!JSON.stringify(seen).includes("device"), "no computer names");
  assert.equal((await s.me("POST", "/doubt", { ts: seen[0].ts })).status, 200);
  const m = await desk.until((x) => x.t === "audit" && /looks wrong/.test(x.row.action)); assert.ok(m.alert); assert.match(m.row.detail, /Vikram Sethi/); assert.equal(m.row.target, "student:" + s.l.id); desk.close();
  assert.equal((await s.me("POST", "/doubt", { ts: 5 })).status, 400, "only an opening that really happened");
});
test("every look at a paper is in the log, and looking at too many too fast locks the screen", async () => {
  const p = await setup(), boss = await p.who("vikram"), ananya = await p.who("ananya");
  const mine = (await ananya("GET", "/state")).json.leads.filter((l) => Object.values(l.docs || {}).some((d) => d.s)); assert.ok(mine.length, "the sample office has papers in it");
  const kind = Object.keys(mine[0].docs).find((k) => mine[0].docs[k].s), one = await view(ananya, mine[0].id, kind); assert.equal(one.status, 200); assert.ok(one.json.sample?.name, "drawn from sample data, never a real mark sheet");
  const log = (await boss("GET", "/state")).json.audit; assert.ok(log.some((r) => r.action === "Opened a document" && r.who === "Ananya Rao"));
  let last; for (let i = 0; i < 40 && last !== 423; i++) last = (await view(ananya, mine[0].id, kind)).status;
  assert.equal(last, 423); assert.ok((await boss("GET", "/state")).json.staff.find((u) => u.id === "ananya").locked);
});
test("a counsellor asks for papers, says one looks right, and asks again for another with a reason", async () => {
  const s = await enquire(); const ask = await s.own("POST", `/lead/${s.l.id}/papers`, { kinds: ["twelve", "id"], channel: "chat" }); assert.equal(ask.status, 200);
  let me = (await s.me("GET", "")).json; assert.deepEqual(me.papers.filter((p) => p.s === 0).map((p) => p.kind), ["twelve", "id"]); assert.match(me.chat.at(-1).text, /Class 12 mark sheet and ID proof/);
  await s.send("twelve", photo()); await s.send("id", photo());
  assert.equal((await s.own("POST", `/lead/${s.l.id}/paper`, { kind: "twelve", ok: true })).status, 200); assert.equal((await s.own("POST", `/lead/${s.l.id}/paper`, { kind: "id", ok: false, why: "Too blurry" })).status, 200);
  me = (await s.me("GET", "")).json; assert.equal(me.papers.find((p) => p.kind === "twelve").s, 2); assert.deepEqual([me.papers.find((p) => p.kind === "id").s, me.papers.find((p) => p.kind === "id").why], [3, "Too blurry"]);
  assert.equal((await s.send("twelve", photo())).status, 400, "a paper that was found right cannot be swapped quietly");
  assert.equal((await s.own("POST", `/lead/${s.l.id}/paper`, { kind: "id", ok: false, why: "<b>rude words</b>" })).status, 400, "only the listed reasons");
  const l = (await s.own("GET", "/state")).json.leads.find((x) => x.id === s.l.id); assert.equal(l.wait, null, "nothing is waiting any more");
});
test("a private link opens the student's own page once, and nobody in the office can read it", async () => {
  const st = (await vikram("GET", "/state")).json, l = st.leads.find((x) => x.phone && !x.stop && !x.docs && x.stage === "Contacted"), own = await o.who(l.owner);
  const r = await own("POST", `/lead/${l.id}/papers`, { kinds: ["twelve"], channel: "sms" }); assert.equal(r.status, 200); assert.match(r.json.link, /\/e\/[a-z0-9]{12}#d=[\w-]{20}$/, "a demo office shows what a simulated SMS would carry");
  const code = r.json.link.split("#d=")[1], events = (await own("GET", `/lead/${l.id}`)).json.events; assert.ok(!JSON.stringify(events).includes(code)); assert.match(events.at(-1).text, /private link/);
  const look = await post(`/api/${o.id}/desk/open`, { code }); assert.equal(look.json.link, true, "a mail scanner that only looks does not use it up");
  assert.equal((await post(`/api/${o.id}/desk`, { code, phone: "1888800001", consent: true })).status, 404, "and it cannot be used to change a number");
  const open = await post(`/api/${o.id}/desk/enter`, { code }); assert.equal(open.status, 200); assert.ok(open.json.portal);
  assert.equal((await post(`/api/${o.id}/desk/enter`, { code })).status, 404, "it works once");
  const me = (await raw("GET", `/api/${o.id}/me`, undefined, { "x-portal": open.json.portal })).json; assert.equal(me.papers.find((p) => p.kind === "twelve").s, 0); assert.ok(me.step >= 0, "this page is surely theirs");
  const up = await fetch(`${BASE}/api/${o.id}/me/paper/twelve`, { method: "POST", headers: { "x-portal": open.json.portal }, body: photo() }); assert.equal(up.status, 200);
});
test("erasing a student erases their papers, and joining two records keeps them", async () => {
  const a = await enquire("Joined Student"), b = await enquire("Joined Student", { phone: "1888866666" }); const two = (await vikram("GET", "/state")).json.leads.filter((l) => l.name === "Joined Student").sort((x, y) => x.created - y.created); assert.equal(two.length, 2);
  await b.send("ten", photo({ ink: "from the second record" })); assert.equal((await vikram("POST", "/join", { keep: two[0].id, other: two[1].id })).status, 200);
  const r = await view(vikram, two[0].id, "ten"); assert.equal(r.status, 200); assert.ok(Buffer.from(r.json.photo, "base64").includes("from the second record"));
  assert.equal((await vikram("POST", `/lead/${two[0].id}/erase`)).status, 200); assert.ok((await view(vikram, two[0].id, "ten")).status >= 400); assert.ok(a.portal);
  const s = await enquire(); await s.send("twelve", photo()); assert.equal((await s.me("POST", "/erase", {})).status, 200); assert.ok((await view(vikram, s.l.id, "twelve")).status >= 400);
});
