// What a college puts on its own website: the enquiry page inside a frame, and one line of code that shows the chat button.
// The staff app must never be shown inside another site, because a hidden frame could make somebody press what they cannot see.
import test from "node:test";
import assert from "node:assert/strict";
import { setup, BASE, raw } from "./client.mjs";

const o = await setup(), head = async (path) => { const r = await fetch(BASE + path); await r.text(); return r; };
const framed = (r) => (r.headers.get("content-security-policy") || "").match(/frame-ancestors ([^;]+)/)?.[1];

test("only the student's page can be shown inside a college's website", async () => {
  const student = await head(`/e/${o.id}`); assert.equal(student.status, 200);
  assert.equal(framed(student), "'self' https:"); assert.equal(student.headers.get("x-frame-options"), null);
  assert.match(student.headers.get("content-security-policy"), /script-src 'self';/, "every other rule stays"); assert.equal(student.headers.get("x-content-type-options"), "nosniff");
  for (const path of [`/w/${o.id}`, `/stage/${o.id}`, `/site/${o.id}`, "/review", "/"]) {
    const r = await head(path); assert.equal(framed(r), "'self'", path); assert.equal(r.headers.get("x-frame-options"), "SAMEORIGIN", path);
  }
});
test("the chat button is one small file that any website may load, and it calls nobody but this office", async () => {
  const r = await fetch(BASE + "/chat.js"), code = await r.text(); assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /javascript/);
  assert.equal(r.headers.get("cross-origin-resource-policy"), "cross-origin"); assert.ok(code.length < 5000, "small enough for any page");
  assert.ok(!/https?:\/\//.test(code), "no other address in it"); assert.ok(!/localStorage|document\.cookie|innerHTML\s*=\s*[^`\s]/.test(code), "it keeps nothing on the college's page");
  assert.equal((await head("/js/desk.js")).headers.get("cross-origin-resource-policy"), "same-origin", "the staff app is not for other websites");
});
test("the public page knows the courses and the office's own address, and nothing about anyone", async () => {
  const r = await raw("GET", `/api/${o.id}/public`); assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.json).sort(), ["courses", "langs", "mail"]);
  assert.ok(r.json.mail === "" || r.json.mail.includes("+" + o.id + "@"), "each office has an address of its own");
});
