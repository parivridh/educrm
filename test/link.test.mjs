// Email connects itself: the Gmail script hands over its own key, and the server believes it only after asking that script.
// Nobody copies a secret from one screen to another.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { raw, post, device, login, signed } from "./client.mjs";
const { KEY } = process.env, hmac = (k, t) => createHmac("sha256", k).update(t).digest("hex"); // KEY: what the stand-in script holds
const office = async () => { const o = (await post("/api/office", {})).json, dev = await device(o.id, o.boot, true), { token } = (await login(o.id, dev, "vikram")).json; return { id: o.id, ask: (m, p, d) => signed(o.id, dev, token, m, p, d) }; };
const hand = (key) => raw("POST", "/hooks/key", JSON.stringify({ key }));
const write = (id, key) => { const body = JSON.stringify({ id: "m" + Math.random(), from: '"Judge Four" <four@example.org>', subject: "Q", text: "Is there a bus?" }); return raw("POST", `/hooks/${id}/email`, body, { "x-signature": hmac(key, id + "." + body) }); };

test("until the script has introduced itself, email is off", async () => {
  const o = await office(), s = (await o.ask("GET", "/state")).json; assert.equal(s.real.email, false); assert.equal(s.mail, ""); assert.equal((await write(o.id, KEY)).status, 404);
});
test("a stranger cannot pass off a key of their own", async () => {
  assert.equal((await hand("b".repeat(64))).status, 401); assert.equal((await hand("short")).status, 400); assert.equal((await hand(["x"])).status, 400);
  assert.equal((await (await office()).ask("GET", "/state")).json.real.email, false);
});
test("the real script is believed, and every office can use email", async () => {
  const r = await hand(KEY); assert.equal(r.status, 200); assert.ok(!r.text.includes(KEY), "the key is never sent back");
  const o = await office(), s = (await o.ask("GET", "/state")).json; assert.equal(s.real.email, true); assert.equal(s.mail, `college+${o.id}@gmail.com`); assert.ok(!JSON.stringify(s).includes(KEY));
  assert.equal((await write(o.id, KEY)).status, 200); assert.equal((await write(o.id, "b".repeat(64))).status, 401);
  assert.ok((await o.ask("GET", "/state")).json.leads.some((l) => l.name === "Judge Four"));
  assert.equal((await hand("b".repeat(64))).status, 401); assert.equal((await write((await office()).id, KEY)).status, 200, "a wrong key later changes nothing");
});
test("nobody outside can ask the front desk for the key", async () => {
  for (const [p, h] of [["/hooks/key", { "x-office-desk": "mailkey" }], ["/api/access/mailkey", {}], ["/api/access/link", {}]]) assert.ok(!(await raw("POST", p, "{}", h)).text.includes(KEY));
});
test("the script makes its own key, hands it to the site alone and never prints it", () => {
  const posts = [], said = [], props = {}, g = {
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({ ...props }), setProperty: (k, v) => (props[k] = v) }) }, Utilities: { getUuid: () => crypto.randomUUID() },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create() {} }) }) }) }, LockService: { getScriptLock: () => ({ tryLock: () => false }) },
    UrlFetchApp: { fetch: (url, x) => (posts.push({ url, x }), { getResponseCode: () => 200 }) }, console: { log: (t) => said.push(t) },
  };
  vm.runInNewContext(readFileSync("integrations/gmail.gs", "utf8"), g); g.start();
  assert.match(props.SECRET, /^[a-f0-9]{64}$/); assert.equal(posts.length, 1); assert.equal(posts[0].url, "https://educrm.parivridhalt.workers.dev/hooks/key"); assert.equal(JSON.parse(posts[0].x.payload).key, props.SECRET);
  assert.ok(said.length && !said.join().includes(props.SECRET));
});
