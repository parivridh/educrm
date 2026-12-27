// The sample college website loads the stylesheet of the app too. A class of the site that the app hides or
// lifts out of the page would leave the whole site blank, which happened once.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../public/" + f, import.meta.url), "utf8");

test("no class the sample website is built from is restyled by the app", () => {
  const used = new Set([...read("js/site.js").matchAll(/class="([^"$]+)"/g)].flatMap((m) => m[1].split(/\s+/))), app = read("app.css"), root = [...read("js/site.js").matchAll(/document\.body\.(?:className|innerHTML) = .*?class="(\w+)/g)].map((m) => m[1]);
  assert.ok(used.size > 10);
  for (const c of [...root, ...[...used].filter((c) => /^ws/.test(c))]) assert.ok(!new RegExp(`(^|[},\\s])\\.${c}[{,:\\s.]`, "m").test(app), `.${c} is styled in app.css too`);
});
