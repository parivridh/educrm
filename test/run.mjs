// `npm test`: starts private copies of the app with throwaway data and test-only secrets, tries to
// break in, checks WhatsApp and email against a stand-in provider, repeats the break-ins on an
// office box (one PC, no cloud), then cleans up after itself.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { get } from "node:https";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash, createHmac } from "node:crypto";
import { createServer as probe } from "node:net";

const port = () => new Promise((ok) => { const s = probe().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
const folder = mkdtempSync(join(tmpdir(), "educrm-test-")), running = new Set();
async function app(vars, name) {
  const p = await port(), base = `http://127.0.0.1:${p}`;
  const child = spawn(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "dev", "--local", "--ip", "127.0.0.1", "--port", String(p), "--inspector-port", String(await port()), "--persist-to", join(folder, name), "--log-level", "error", ...Object.entries({ EMAIL_URL: "", EMAIL_BOX: "", OFFICES_PER_HOUR: 1000, GATE: "off", MASTER_KEY: "only-for-tests-".repeat(3), ...vars }).flatMap(([k, v]) => ["--var", `${k}:${v}`])], { detached: true, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" } });
  running.add(child);
  for (let i = 0; i < 120; i++) { try { if ((await fetch(base + "/api/none")).status === 404) return { base, stop: () => { running.delete(child); try { process.kill(-child.pid); } catch {} return new Promise((ok) => child.once("exit", ok)); } }; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  throw new Error("The app did not start.");
}
// The same app on one PC, without Cloudflare: started the way a college would, with `npm run office`.
async function box(name, vars = {}) {
  const p = await port(), base = `https://127.0.0.1:${p}`, at = join(folder, name);
  const child = spawn(process.execPath, ["office-box/start.mjs"], { detached: true, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, OFFICES_PER_HOUR: "1000", BOX_FOLDER: at, BOX_PORT: String(p), ...vars } });
  running.add(child);
  for (let i = 0; i < 80 && !(await new Promise((ok) => get(base + "/api/about", { rejectUnauthorized: false }, (r) => ok(r.resume().statusCode === 200)).on("error", () => ok(false)))); i++) await new Promise((r) => setTimeout(r, 150));
  return { BASE: base, BOX: at, NODE_EXTRA_CA_CERTS: join(at, "certificate.crt") };
}
const only = process.argv[2] || ""; // `npm test box` runs just the files with "box" in their name
const check = (file, env) => !file.includes(only) || new Promise((ok) => spawn(process.execPath, ["--test", "--test-force-exit", "--test-reporter=spec", file], { stdio: "inherit", env: { ...process.env, ...env } }).once("exit", (code) => ok(code === 0)));

let good = false;
// The stand-in for Meta, for the Gmail script and for an AI model: remembers what it was sent, and can be told what to say or to fail.
// Each copy of the app has a model of its own, because their tests run at the same time.
const KEY = "a1".repeat(32), sent = [], models = {}; let fail = "";
const provider = createServer((req, res) => { let body = ""; req.on("data", (d) => (body += d)).on("end", () => {
  if (req.url.startsWith("/dns")) return res.end(JSON.stringify({ Status: 0, ...(!req.url.includes("nomail") && { Answer: [{ type: 15, data: "10 mail." }] }) }));
  if (req.url === "/sent") return res.end(JSON.stringify(sent));
  if (req.url === "/fail") { fail = body; return res.end(); } // only for the office it names, because other tests share this stand-in
  if (req.url === "/script") { const { mail, sig } = JSON.parse(body), ok = createHmac("sha256", KEY).update(JSON.parse(mail).office + "." + mail).digest("hex") === sig; return res.end(ok ? "checked" : "refused"); } // checks signatures the way gmail.gs does
  const [, model, what] = req.url.match(/^\/(model-\w)(?:\/(\w+))?$/) || [], m = model && (models[model] ||= { asked: [], says: "" });
  if (what === "asked") return res.end(JSON.stringify(m.asked));
  if (what === "says") { m.says = body; return res.end(); }
  if (m) { m.asked.push(JSON.parse(body)); res.statusCode = m.says ? 200 : 500; return res.end(JSON.stringify({ choices: [{ message: { content: m.says } }] })); }
  sent.push({ url: req.url, auth: req.headers.authorization, body, id: "wamid.out" + (sent.length + 1) }); res.statusCode = fail && (req.url.startsWith("/graph") || body.includes(fail)) ? 500 : 200; res.end(req.url === "/gmail" ? "sent" : req.url.startsWith("/graph") ? JSON.stringify({ messages: [{ id: sent.at(-1).id }] }) : "{}");
}); });
try {
  provider.listen(await port(), "127.0.0.1"); await new Promise((r) => provider.once("listening", r));
  const mock = `http://127.0.0.1:${provider.address().port}`;
  // The office with real channels is opened first, then named in the settings, exactly as a college would do it.
  const sha = (s) => createHash("sha256").update(s).digest("hex"), INVITE = "TAWG-TEST-ONLY-CODE-2345", REVIEW_KEY = "review-key-only-for-tests";
  const [open, first, inside, elsewhere, gated, alone] = await Promise.all([app({ AI_URL: mock + "/model-a", WEBHOOK_SECRET: "hook-secret", EMAIL_URL: mock + "/gmail", EMAIL_BOX: "college@gmail.com" }, "a"), app({}, "b"), box("c", { AI_URL: mock + "/model-c" }), box("d", { OFFICE_NETS: "10.9.8.0/24" }), app({ GATE: "on", APPLY_PER_DAY: 1000, INVITE_HASH: sha(INVITE.replaceAll("-", "")), INVITE_UNTIL: "2099-01-01", REVIEW_HASH: sha(REVIEW_KEY), DNS_URL: mock + "/dns" }, "e"), app({ EMAIL_URL: mock + "/script", EMAIL_BOX: "college@gmail.com" }, "f")]);
  writeFileSync(join(folder, "trust.crt"), readFileSync(inside.NODE_EXTRA_CA_CERTS, "utf8") + readFileSync(elsewhere.NODE_EXTRA_CA_CERTS, "utf8"));
  // Its manager chooses a PIN of their own before demo mode is switched off, because the demo PIN stops working then.
  process.env.BASE = first.base; const at = await import("./client.mjs");
  const o = await (await fetch(first.base + "/api/office", { method: "POST" })).json(), dev = await at.device(o.id, o.boot, true), token = (await at.login(o.id, dev, "vikram")).json.token;
  await at.signed(o.id, dev, token, "POST", "/pin", { old: at.PIN, pin: "864209" }); await first.stop();
  const live = await app({ LIVE_OFFICE: o.id, DEMO: "off", WEBHOOK_SECRET: "hook-secret", WHATSAPP_APP_SECRET: "app-secret", WHATSAPP_VERIFY_TOKEN: "verify-me", WHATSAPP_TOKEN: "meta-token", WHATSAPP_PHONE_ID: "555", WHATSAPP_URL: mock + "/graph", EMAIL_URL: mock + "/gmail" }, "b");
  const done = await Promise.all([check("test/access.test.mjs", { BASE: gated.base, INVITE, REVIEW_KEY }), check("test/insights.test.mjs", {}), check("test/site.test.mjs", {}), check("test/gaze.test.mjs", {}), check("test/sky.test.mjs", {}), check("test/scene.test.mjs", {}), check("test/side.test.mjs", {}), check("test/trail.test.mjs", {}), check("test/sample.test.mjs", {}), check("test/link.test.mjs", { BASE: alone.base, KEY }), check("test/speed.test.mjs", {}), check("test/sash.test.mjs", {}), check("test/changes.test.mjs", { BASE: open.base }), check("test/board.test.mjs", { BASE: open.base }), check("test/controls.test.mjs", { BASE: open.base }), check("test/yearly.test.mjs", { BASE: open.base }), check("test/security.test.mjs", { BASE: open.base }), check("test/gateway.test.mjs", { BASE: open.base }), check("test/website.test.mjs", { BASE: open.base }), check("test/website.test.mjs", inside), check("test/everyday.test.mjs", { BASE: open.base }), check("test/fees.test.mjs", { BASE: open.base }), check("test/mail.test.mjs", { BASE: open.base, MOCK: mock }), check("test/desk.test.mjs", { BASE: open.base }), check("test/student.test.mjs", { BASE: open.base }), check("test/papers.test.mjs", { BASE: open.base }), check("test/signin.test.mjs", { BASE: open.base }), check("test/signin.test.mjs", inside), check("test/keys.test.mjs", {}), check("test/rules.test.mjs", { BASE: open.base }), check("test/family.test.mjs", { BASE: open.base }), check("test/papers.test.mjs", inside), check("test/ai.test.mjs", { BASE: open.base, MODEL: mock + "/model-a" }), check("test/channels.test.mjs", { BASE: live.base, MOCK: mock, OFFICE: o.id, DEVICE: dev.saved, SECRET_PIN: "864209" }), check("test/security.test.mjs", inside), check("test/ai.test.mjs", { ...inside, MODEL: mock + "/model-c" }), check("test/box.test.mjs", { ...inside, ELSEWHERE: elsewhere.BASE, NODE_EXTRA_CA_CERTS: join(folder, "trust.crt") })]);
  good = done.every(Boolean);
} finally {
  for (const c of running) try { process.kill(-c.pid); } catch {}
  provider.close(); await new Promise((r) => setTimeout(r, 400)); rmSync(folder, { recursive: true, force: true });
}
process.exit(good ? 0 : 1);
