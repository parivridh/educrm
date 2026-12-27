// Nobody opens an office by just asking. A stranger applies, is checked, and waits for a person to say yes. A judge brings an invitation.
import test from "node:test";
import assert from "node:assert/strict";
import { raw, post, device, login } from "./client.mjs";

const KEY = process.env.REVIEW_KEY, CODE = process.env.INVITE, boss = { "x-review": KEY };
let n = 0;
const form = (extra = {}) => ({ name: "Meera Iyer", email: `meera${++n}@northhill.ac.in`, college: "North Hill College", site: "https://www.northhill.ac.in", role: "Admissions head", team: "6 to 20", why: "We lose student lists when counsellors leave and want to test the masking.", agree: true, ...extra });
const apply = (extra) => post("/api/access/apply", form(extra));
const list = async () => (await raw("GET", "/api/access/list", undefined, boss)).json.list;
const decide = (ref, yes, why, h = boss) => post("/api/access/decide", { ref, yes, why }, h);
const open = (pass) => post("/api/office", pass === undefined ? {} : { pass });

test("asking for an office without a pass is refused", async () => {
  assert.equal((await raw("GET", "/api/about")).json.gate, true);
  for (const pass of [undefined, "", "x", null, {}, ["a"], 5]) { const r = await open(pass); assert.equal(r.status, 403, JSON.stringify(pass)); assert.ok(!r.json.id && !r.json.boot); }
  assert.equal((await post("/api/office", {}, { "x-office-create": "1", "x-office-id": "abcdefghjkmn" })).status, 403);
});
test("an application needs a work email, a real reason and a promise", async () => {
  for (const bad of [{ email: "meera@gmail.com" }, { email: "m@mailinator.com" }, { email: "nope" }, { email: "a@nomail.ac.in", site: "nomail.ac.in" }, { why: "just looking" }, { agree: false }, { agree: "false" }, { site: "not a site" }, { college: "" }, { name: "" }, { role: "Hacker" }]) {
    const r = await apply(bad); assert.equal(r.status, 400, JSON.stringify(bad)); assert.ok(r.json.error);
  }
});
test("it waits for a person, and only opens one office once approved", async () => {
  const a = (await apply()).json; assert.match(a.ref, /^EDU-[A-Z2-9]{6}$/);
  assert.equal((await post("/api/access/status", { token: a.token })).json.status, "waiting");
  assert.equal((await open(a.token)).status, 403, "waiting is not a yes");
  const row = (await list()).find((x) => x.ref === a.ref);
  assert.equal(row.name, "Meera Iyer"); assert.ok(row.checks.length >= 4 && row.checks.every(([t, v]) => t && [true, false, null].includes(v)));
  assert.equal(row.checks.find(([t]) => /website/.test(t))[1], true);
  assert.equal((await decide(a.ref, true)).status, 200);
  assert.equal((await post("/api/access/status", { token: a.token })).json.status, "approved");
  const two = await Promise.all([open(a.token), open(a.token)]);
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 403], "one yes, one office");
  const o = two.find((r) => r.status === 200).json, dev = await device(o.id, o.boot);
  assert.equal((await login(o.id, dev, "ananya")).status, 200);
  const s = (await post("/api/access/status", { token: a.token })).json; assert.equal(s.status, "used"); assert.equal(s.office, o.id);
});
test("the reviewer sees the number an applicant worked out, and only if it is a number", async () => {
  for (const [need, kept] of [[7, 7], ["<b>9</b>", undefined], [-3, undefined], [1e9, undefined], [undefined, undefined]]) {
    const a = await apply({ need }); assert.equal(a.status, 200);
    assert.equal((await list()).find((x) => x.ref === a.json.ref).need, kept);
  }
});
test("a refusal says why and opens nothing", async () => {
  const a = (await apply({ email: "x@else.example" })).json;
  assert.equal((await list()).find((x) => x.ref === a.ref).checks.find(([t]) => /website/.test(t))[1], false);
  assert.equal((await decide(a.ref, false)).status, 400, "a refusal needs a reason");
  await decide(a.ref, false, "We could not confirm the college.");
  const s = (await post("/api/access/status", { token: a.token })).json;
  assert.deepEqual([s.status, s.why], ["refused", "We could not confirm the college."]);
  assert.equal((await open(a.token)).status, 403);
});
test("one email applies once, and a stranger cannot read or decide anything", async () => {
  const f = form(), a = await post("/api/access/apply", f);
  assert.equal((await post("/api/access/apply", { ...f, email: f.email.toUpperCase() })).status, 409);
  for (const h of [{}, { "x-review": "guess" }]) { const r = await raw("GET", "/api/access/list", undefined, h); assert.equal(r.status, 403); assert.ok(!r.text.includes("Meera")); assert.equal((await decide(a.json.ref, true, "", h)).status, 403); }
  assert.equal((await post("/api/access/status", { token: "A".repeat(32) })).status, 404);
  assert.equal((await post("/api/access/status", { token: a.json.ref })).status, 404, "the number on the application is not a key");
  assert.ok(!JSON.stringify(await list()).includes(a.json.token), "not even the reviewer sees an applicant's key");
});
test("an invitation goes straight in, however it is typed", async () => {
  assert.equal((await post("/api/access/check", { pass: CODE })).status, 200);
  for (const c of [CODE, CODE.toLowerCase(), CODE.replaceAll("-", " ")]) assert.equal((await open(c)).status, 200, c);
  assert.equal((await open(CODE.slice(0, -1) + "Z")).status, 403);
});
test("on a live demo a guest knocks with a name, and still waits for a person to say yes", async () => {
  const door = (body = {}, h = boss) => post("/api/access/door", body, h), knock = (door, extra = {}) => post("/api/access/knock", { door, name: "Rohan Mehta", college: "TAWG Creatology", ...extra });
  assert.equal((await door({}, {})).status, 403, "only the reviewer opens the door");
  assert.equal((await knock("0".repeat(16))).status, 403, "no door is open yet");
  const { code, until } = (await door()).json; assert.match(code, /^[\w-]{16,}$/); assert.ok(until > Date.now() && until < Date.now() + 3 * 36e5);
  assert.equal((await door()).json.code, code, "asking again shows the same link");
  assert.equal((await knock(code, { name: "" })).status, 400);
  const g = (await knock(code)).json; assert.match(g.ref, /^EDU-/);
  assert.equal((await open(g.token)).status, 403, "a knock alone opens nothing");
  const row = (await list()).find((x) => x.ref === g.ref); assert.equal(row.name, "Rohan Mehta"); assert.equal(row.guest, true);
  await decide(g.ref, true); assert.equal((await open(g.token)).status, 200); assert.equal((await open(g.token)).status, 403, "one yes, one office");
  assert.equal((await door({ shut: true })).status, 200); assert.equal((await knock(code)).status, 403, "a shut door stays shut");
});
test("guessing invitations and review keys is stopped", async () => {
  let last; for (let i = 0; i < 40; i++) last = await post("/api/access/check", { pass: "TAWG-AAAA-AAAA-AAAA-" + i });
  assert.equal(last.status, 429);
  for (let i = 0; i < 40; i++) last = await raw("GET", "/api/access/list", undefined, { "x-review": "guess" + i });
  assert.equal(last.status, 429);
});
