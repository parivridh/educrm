import test from "node:test"; import assert from "node:assert/strict";
globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.document ??= { documentElement: { dataset: {} } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { orbits, near } = await import("../public/js/scenes.js");
const stages = ["New", "Contacted", "Counselling", "Applied", "Enrolled"], leads = [["a", "New"], ["b", "Applied"], ["c", "Enrolled"], ["d", "Not joining"], ["e", "Contacted"]].map(([id, stage]) => ({ id, stage, name: id }));

test("in the galaxy a student is nearer to the middle the closer they are to joining", () => {
  const r = Object.fromEntries(orbits(leads, stages).map((x) => [x.id, x.r]));
  assert.ok(r.a > r.e && r.e > r.b && r.b > r.c); assert.equal(r.d, undefined, "someone who left has no star");
});
test("pressing beside a star finds it, pressing empty sky finds nobody", () => {
  const list = [{ id: "a", x: 10, y: 10 }, { id: "b", x: 40, y: 12 }];
  assert.equal(near(list, 36, 14)?.id, "b"); assert.equal(near(list, 200, 90), null);
});
