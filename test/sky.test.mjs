// The calendar's sky: hours to places and back, colours, and faces that do not cover each other.
import test from "node:test";
import assert from "node:assert/strict";
import { spot, hourAt, sky, stack, left, onDate } from "../public/js/sky.js";

test("a face let go where it stood keeps its hour, and nothing can be planned in the past", () => {
  for (const h of [7, 9.25, 13.5, 18, 21]) assert.equal(hourAt(spot(h).x), h);
  assert.equal(hourAt(spot(9).x, 18.1), 18.25, "the next quarter hour from now");
  assert.equal(hourAt(-40), 7); assert.equal(hourAt(400), 21);
  const d = new Date(onDate(new Date(2027, 0, 5, 23, 59), 18.25)); assert.deepEqual([d.getDate(), d.getHours(), d.getMinutes()], [5, 18, 15]);
});
test("the sun is highest in the middle of the day, and it is dark at night", () => {
  assert.ok(spot(14).y < spot(8).y && spot(14).y < spot(20).y); assert.ok(spot(22).y > spot(21).y, "after nine it is below the ground");
  assert.equal(sky(13).night, 0); assert.equal(sky(23).night, 1); assert.equal(sky(3).night, 1);
  for (let h = -3; h < 30; h += 0.1) for (const c of sky(h).colours) assert.match(c, /^#[0-9a-f]{6}$/);
});
test("students due at the same time stand in a stack, and the ones that do not fit are counted", () => {
  const s = stack([{ h: 10 }, { h: 10 }, { h: 10.25 }, { h: 10.25 }, { h: 15 }]);
  assert.deepEqual(s.map((x) => x.lane), [0, 1, 2, 3, 0]); assert.deepEqual(s.map((x) => x.over), [false, false, false, true, false]);
});
test("the countdown reads the way a person says it", () => {
  assert.equal(left(20000), "now"); assert.equal(left(48 * 60000), "in 48 min"); assert.equal(left(125 * 60000), "in 2 h 5 min"); assert.equal(left(26 * 3600000), "in 1 day");
});
