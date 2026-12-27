// Pages open quickly: every file a page needs is asked for at once, not one after another.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import { runInNewContext } from "node:vm";

const JS = new URL("../public/js/", import.meta.url), text = (f) => read(new URL(f, JS), "utf8");
function needs(file, seen = new Set()) {
  if (seen.has(file)) return seen; seen.add(file);
  for (const [, next] of text(file).matchAll(/^(?:import|export)\b[^;]*?from\s*"\.\/([^"]+)"/gm)) needs(next, seen);
  return seen;
}
const asked = (pathname, search = "") => {
  const got = []; runInNewContext(text("ahead.js"), { location: { pathname, search }, addEventListener: (_, then) => then(), document: { createElement: () => ({}), head: { append: (...l) => got.push(...l) } } });
  assert.ok(got.every((l) => l.rel === "modulepreload")); return got.map((l) => l.href.replace("/js/", "")).sort();
};
const PAGES = { "/": ["home.js"], "/w/x": ["door.js", "desk.js"], "/e/x": ["student.js"], "/site/x": ["site.js"], "/poster/x": ["site.js"], "/stage/x": ["stage.js"], "/apply": ["apply.js"], "/review": ["apply.js"], "/privacy": ["privacy.js"] };
for (const [path, first] of Object.entries(PAGES)) test(`${path} asks for all its files at once`, () => {
  assert.deepEqual(asked(path), [...new Set(first.flatMap((f) => [...needs(f)]))].sort());
});
