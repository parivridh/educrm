// The back arrow: it goes through the pages, tabs and students a person has opened, together with the browser's own arrow.
import test from "node:test";
import assert from "node:assert/strict";
import { trail } from "../public/js/trail.js";
const browser = () => { const all = [null]; let i = 0; return { get state() { return all[i]; }, pushState(s) { all.splice(++i, 9e9, structuredClone(s)); }, replaceState(s) { all[i] = structuredClone(s); }, go(n) { i += n; }, get length() { return all.length; } }; };

test("back and forward are offered only when there is somewhere to go", () => {
  const h = browser(), t = trail(h, "ananya"); t.begin({ tab: "home" }); assert.deepEqual([t.back, t.forward], [false, false]);
  t.visit({ tab: "inbox", lead: "a" }); t.visit({ tab: "inbox", lead: "b" }); assert.deepEqual([t.back, t.forward], [true, false]);
  h.go(-1); assert.deepEqual(t.place, { tab: "inbox", lead: "a" }); assert.deepEqual([t.back, t.forward], [true, true]);
  h.go(-1); assert.deepEqual([t.place.tab, t.back, t.forward], ["home", false, true]);
  t.visit({ tab: "calendar" }); assert.deepEqual([t.back, t.forward], [true, false]); // a new way ends the old one
});
test("opening the same thing twice is one step", () => {
  const h = browser(), t = trail(h, "ananya"); t.begin({ tab: "home" }); t.visit({ tab: "home" }); assert.equal(h.length, 1); assert.equal(t.back, false);
});
test("a reload keeps the way back, and the next person to sign in does not get it", () => {
  const h = browser(), t = trail(h, "ananya"); t.begin({ tab: "home" }); t.visit({ tab: "inbox", lead: "a" });
  const again = trail(h, "ananya"); assert.deepEqual(again.begin({ tab: "home" }), { tab: "inbox", lead: "a" }); assert.equal(again.back, true);
  const other = trail(h, "rohan"); assert.equal(other.place, null); assert.equal(other.begin({ tab: "home" }), null); assert.equal(other.back, false);
});
