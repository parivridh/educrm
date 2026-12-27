// Nothing in the code may open a door: no key, no token, no password.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const KEYS = { "Google key": /AIza[0-9A-Za-z_-]{35}/, "OpenAI or Anthropic key": /\bsk-(ant-)?[A-Za-z0-9_-]{24,}/, "GitHub token": /\bgh[pousr]_[A-Za-z0-9]{30,}/, "Meta token": /\bEAA[A-Za-z0-9]{60,}/, "private key": /-----BEGIN [A-Z ]*PRIVATE KEY-----/, "AWS key": /\bAKIA[0-9A-Z]{16}\b/, "master key": /MASTER_KEY\s*[=:]\s*["']?[A-Za-z0-9+/_-]{20,}/ };
test("there is no key or password anywhere in the code", () => {
  const files = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter((f) => /\.(m?js|gs|json|jsonc|md|html|css|svg|txt|example|yml)$/.test(f)); assert.ok(files.length > 60);
  for (const f of files) { const text = readFileSync(f, "utf8"); for (const [name, re] of Object.entries(KEYS)) assert.ok(!re.test(text) || (name === "private key" && f === "office-box/certificate.mjs" && !/PRIVATE KEY-----\s*[A-Za-z0-9+/]{40}/.test(text)), `${name} in ${f}`); }
});
