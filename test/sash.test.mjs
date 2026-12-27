// Side panels the person can drag wider or narrower.
import test from "node:test";
import assert from "node:assert/strict";
import { fit, first, PANELS } from "../public/js/sash.js";

test("a dragged panel follows the hand, but never gets too narrow to read or too wide for the page", () => {
  for (const [k, p] of Object.entries(PANELS)) {
    assert.equal(fit(k, p.usual + 20), p.usual + 20);
    assert.equal(fit(k, 9999), p.max);
    assert.equal(fit(k, p.min - 5), p.min);
    assert.ok(p.min < p.usual && p.usual < p.max);
  }
});
test("dragging the menu or the student list nearly shut leaves a strip of icons; the other panels stop", () => {
  assert.equal(fit("nav", 90), PANELS.nav.thin); assert.equal(fit("nav", -300), PANELS.nav.thin); assert.equal(fit("ib", 0), PANELS.ib.thin);
  assert.equal(fit("cd", 0), PANELS.cd.min); assert.equal(fit("hm", 0), PANELS.hm.min);
});
test("a saved width that is not a number is ignored", () => {
  for (const bad of [null, "", "wide", NaN, undefined]) assert.equal(fit("nav", bad), PANELS.nav.usual);
  assert.equal(fit("nav", "260"), 260);
});
test("on a computer the menu starts as a slim strip, until the person sizes it", () => {
  assert.equal(first("nav", null, 1024), PANELS.nav.thin); assert.equal(first("nav", null, 1270), PANELS.nav.usual, "room for the whole menu");
  assert.equal(first("nav", "216", 1024), 216); assert.equal(first("ib", null, 1024), PANELS.ib.usual); assert.equal(first("nav", null, 390), PANELS.nav.usual, "a phone has its own menu");
});
