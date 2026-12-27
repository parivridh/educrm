// Signing in with an authenticator app, easy PINs, and what happens after a data breach.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, login, signed, post, line } from "./client.mjs";
import { totp, base32 } from "../src/totp.js";
import { RIGHTS, ROLES } from "../public/js/rights.js";

const step = () => Math.floor(Date.now() / 30000), at = (secret, add = 0) => totp(secret, step() + add);
const open = async () => { const o = await setup(), t = (await login(o.id, o.dev, "ananya")).json.token; return { o, ask: (m, p, d) => signed(o.id, o.dev, t, m, p, d) }; };
const enter = async (o, user, extra = {}, pin = "246810") => { const { nonce } = (await post(`/api/${o.id}/challenge`, {})).json; return post(`/api/${o.id}/login`, { user, pin, ...extra, nonce, device: o.dev.id, sig: await o.dev.sign(`/login ${o.id} ${nonce} ${user}`) }); };

test("the codes are the ones every authenticator app makes", () => {
  const secret = base32(Buffer.from("12345678901234567890")); // the example from the standard, RFC 6238
  assert.equal(totp(secret, Math.floor(59 / 30)), "287082"); assert.equal(totp(secret, Math.floor(1111111109 / 30)), "081804"); assert.equal(totp(secret, Math.floor(2000000000 / 30)), "279037");
});
test("someone who linked their app signs in with its code, and each code works once", async () => {
  const { o, ask } = await open(), { secret, link } = (await ask("POST", "/app", {})).json; assert.match(secret, /^[A-Z2-7]{32}$/); assert.match(link, /^otpauth:\/\/totp\/EduCRM/);
  assert.equal((await ask("POST", "/app", { code: "000000" })).status, 400);
  const on = await ask("POST", "/app", { code: at(secret) }); assert.equal(on.status, 200); assert.match(on.json.spare, /^[a-z0-9]{5}-[a-z0-9]{5}$/);
  const first = await enter(o, "ananya"); assert.equal(first.json.step, "app"); assert.equal(first.json.token, undefined); assert.equal(first.json.demoCode, undefined);
  assert.equal((await enter(o, "ananya", { code: at(secret) })).status, 403, "the code that linked the app is used up");
  const good = at(secret, 1); assert.ok((await enter(o, "ananya", { code: good })).json.token); assert.equal((await enter(o, "ananya", { code: good })).status, 403, "and so is the one just used");
});
test("a lost phone: the spare code works once, and the manager can switch the app off", async () => {
  const { o, ask } = await open(), { secret } = (await ask("POST", "/app", {})).json, { spare } = (await ask("POST", "/app", { code: at(secret) })).json, boss = await o.who("vikram");
  assert.ok((await enter(o, "ananya", { code: spare })).json.token); assert.equal((await enter(o, "ananya")).json.step, "two", "the lost app is no longer asked for");
  const again = (await ask("POST", "/app", {})).json.secret; await ask("POST", "/app", { code: at(again) }); assert.equal((await boss("GET", "/state")).json.staff.find((s) => s.id === "ananya").app, true);
  assert.equal((await ask("POST", "/app/off", { user: "rohan" })).status, 403); assert.equal((await boss("POST", "/app/off", { user: "ananya" })).status, 200); assert.equal((await enter(o, "ananya")).json.step, "two");
});
test("guessing codes locks the account like guessing PINs does", async () => {
  const { o, ask } = await open(), { secret } = (await ask("POST", "/app", {})).json; await ask("POST", "/app", { code: at(secret) });
  for (let i = 0; i < 5; i++) assert.equal((await enter(o, "ananya", { code: "00000" + i })).status, 403);
  const r = await enter(o, "ananya", { code: at(secret, 1) }); assert.equal(r.status, 403); assert.match(r.json.error, /Too many/);
});
test("PINs that everybody tries first are refused", async () => {
  const { ask } = await open();
  for (const pin of ["123456", "654321", "111111", "123123"]) assert.equal((await ask("POST", "/pin", { old: "246810", pin })).status, 400, pin);
  assert.equal((await ask("POST", "/pin", { old: "246810", pin: "739104" })).status, 200);
});
test("everyone can see when and where they signed in last", async () => {
  const { o } = await open(), t = (await login(o.id, o.dev, "ananya")).json.token, me = (await signed(o.id, o.dev, t, "GET", "/state")).json.me;
  assert.equal(me.before.where, "Test"); assert.ok(Date.now() - me.before.ts < 60000);
});
test("after a breach the office knows whose files were opened, and tells each of them", async () => {
  const { o, ask } = await open(), boss = await o.who("vikram"), mine = (await ask("GET", "/state")).json.leads.slice(0, 3), from = Date.now() - 1000;
  for (const l of mine) await ask("GET", `/lead/${l.id}`);
  assert.equal((await ask("POST", "/breach", { who: "Ananya Rao", from, to: Date.now() })).status, 403);
  const r = (await boss("POST", "/breach", { who: "Ananya Rao", from, to: Date.now() + 1000 })).json; assert.deepEqual(r.students.map((s) => s.id).sort(), mine.map((l) => l.id).sort()); assert.ok(r.students.every((s) => s.roll && !s.name), "the report names nobody");
  assert.equal(r.report, r.found + 72 * 36e5); const text = "On Sunday one of our accounts was misused. Your number was never visible. We have closed the account. Questions: ask your counsellor.";
  const desk = await line(o, boss), told = (await boss("POST", "/breach/tell", { ids: mine.map((l) => l.id), text })).json; assert.equal(told.told + told.missed, 3); assert.ok(told.told > 0);
  assert.ok((await desk.until((m) => m.t === "audit" && m.row.action === "Told students about a data breach"))); desk.close();
  assert.equal((await boss("POST", "/breach/tell", { ids: [mine[0].id], text: "Call 98765 43210" })).status, 400);
});
test("the table of who may do what says exactly what the server does", async () => {
  const o = await setup(), boss = await o.who("vikram"), all = (await boss("GET", "/state")).json, id = all.leads.find((l) => l.owner !== "ananya" && l.stage === "Applied").id;
  for (const [i, role] of ROLES.entries()) {
    const ask = role === "manager" ? boss : await o.who(all.staff.find((s) => s.role === role).id);
    const other = await ask("GET", "/lead/" + id); assert.equal(other.status === 200, RIGHTS[0][i + 1] === "all", role + " opens another person's student");
    for (const row of RIGHTS) { const at = row[5]; if (!at) continue; const r = await ask("POST", at[0] === "/" ? at : `/lead/${id}/${at === "erase" && role === "manager" ? "nothing" : at}`, {}); assert.equal(r.status !== 403, !!row[i + 1], `${role}: ${row[0]} (${r.status})`); }
    assert.ok(!JSON.stringify((await ask("GET", "/state")).json).match(/"(phone|email)":"[^"H]/), "nobody is sent a number or an email");
  }
});
test("an unknown computer and the manager see the same four digits", async () => {
  const o = await setup(), boss = await o.who("vikram"), { device } = await import("./client.mjs"), d = await device(o.id), row = (await boss("GET", "/state")).json.devices.find((x) => x.id === d.id);
  assert.match(row.code, /^\d{4}$/); const door = await (await fetch(`${process.env.BASE}/api/${o.id}/door/${d.id}`)).json(); assert.equal(door.code, row.code);
});
test("quiet files get two days' notice before they are erased, and any sign of life saves them", async () => {
  const { quiet } = await import("../src/guard.js"), day = 864e5, now = Date.now(), l = (id, days, stage = "Contacted") => ({ id, stage, touched: now - days * day }), list = [l("old", 400), l("new", 10), l("in", 400, "Enrolled")];
  assert.equal(quiet(list, 0, {}, now).warn.length, 0, "off means off");
  const one = quiet(list, 12, {}, now); assert.deepEqual(one.warn.map((x) => x.id), ["old"]); assert.equal(one.erase.length, 0);
  assert.equal(quiet(list, 12, one.told, now + day).erase.length, 0); assert.equal(quiet(list, 12, one.told, now + day).warn.length, 0, "told once");
  assert.deepEqual(quiet(list, 12, one.told, now + 2 * day).erase.map((x) => x.id), ["old"]); assert.deepEqual(quiet([{ ...list[0], touched: now }], 12, one.told, now + 2 * day), { warn: [], erase: [], told: {} });
  const boss = await (await setup()).who("vikram"), r = await boss("POST", "/controls", { hours: { on: false, from: "09:00", to: "19:00" }, burst: 10, keep: 12 }); assert.equal(r.json.keep, 12);
  assert.equal((await boss("POST", "/controls", { hours: { on: false, from: "09:00", to: "19:00" }, burst: 10, keep: 7 })).status, 400);
});
