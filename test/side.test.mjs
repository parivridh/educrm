// The menu on the left: which smaller pages each role is offered, and who was opened last.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.document ??= { documentElement: { dataset: {} }, addEventListener() {} }; globalThis.location ??= { search: "", pathname: "/w/x" }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { under, recent } = await import("../public/js/side.js");

const all = (role) => ["students", "channels", "reports", "security"].flatMap((t) => under(role, t).map((x) => `${t}:${x.part || x.view}`));

test("a menu offers a role only the pages it may open", () => {
  assert.ok(all("manager").includes("reports:cost")); assert.ok(all("manager").includes("security:log"));
  assert.ok(!all("lead").some((x) => x.startsWith("security:") || x === "reports:cost")); assert.ok(all("lead").includes("reports:team"));
  assert.ok(all("counsellor").every((x) => x.startsWith("students:"))); assert.deepEqual(all("finance"), []);
});
test("the last three students opened are kept, newest first and nobody twice", () => {
  let r = []; for (const id of ["a", "b", "a", "c", "d"]) r = recent(r, id);
  assert.deepEqual(r, ["d", "c", "a"]); assert.deepEqual(recent(r, ""), r);
});
test("the search for a readable number finds real ones and is not fooled by a record's own id", async () => {
  const { readable, ALL } = await import("../public/js/protect.js");
  assert.equal(readable({ audit: [{ target: "student:d6205056611e" }, { hash: "9".repeat(64) }] }), 0);
  assert.equal(readable({ a: ["call +91 98765 43210"], b: "ravi@example.com", c: "student: 9876543210" }), 3);
  assert.equal(new Set(ALL.map((x) => x[0])).size, ALL.length, "no protection is listed twice");
});
