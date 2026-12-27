// The padlock at the top of the front page watches the pointer.
import test from "node:test";
import assert from "node:assert/strict";
import { aim, near } from "../public/js/iso.js";

test("a pupil turns towards the pointer and never leaves the white of the eye", () => {
  assert.deepEqual(aim(0, 0), [0, 0]);
  const [x, y] = aim(-400, 300); assert.ok(x < 0 && y > 0);
  for (let a = 0; a < 360; a += 15) { const [u, v] = aim(Math.cos(a) * 900, Math.sin(a) * 900); assert.ok((u / 7) ** 2 + (v / 9) ** 2 < 1, "inside the eye"); }
  assert.ok(Math.abs(aim(10, 0)[0]) < Math.abs(aim(60, 0)[0]), "a pointer right on the eye moves it less");
});
test("the machine eye comes on near the lock and does not flicker on the edge", () => {
  assert.equal(near(300, false), false); assert.equal(near(100, false), true);
  assert.equal(near(150, false), false); assert.equal(near(150, true), true); assert.equal(near(200, true), false);
});
