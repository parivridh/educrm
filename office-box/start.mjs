// `npm run office`: runs the whole CRM on one PC inside the college. No cloud account and no internet are needed.
// The engine is workerd, the open-source program Cloudflare itself runs. This file is the door in front of it:
// it speaks HTTPS to the office network and tells the app which address each visitor really has.
import { spawn } from "node:child_process";
import { randomBytes, X509Certificate } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:https";
import { request } from "node:http";
import { createServer as probe } from "node:net";
import { hostname, networkInterfaces } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { makeCertificate } from "./certificate.mjs";
import { think, answer, written } from "../src/brief.js";

const app = dirname(dirname(fileURLToPath(import.meta.url)));
const folder = resolve(process.env.BOX_FOLDER || join(app, "office-data")), port = Number(process.env.BOX_PORT || 8443);
const file = (name, make) => { const p = join(folder, name); if (!existsSync(p)) writeFileSync(p, make(), { mode: 0o600 }); return readFileSync(p, "utf8"); };
mkdirSync(folder, { recursive: true, mode: 0o700 });

// The office network is whatever this PC is plugged into, unless IT names the networks itself.
const cards = Object.values(networkInterfaces()).flat().filter((c) => !c.internal), mine = cards.map((c) => c.address).filter((a) => !a.startsWith("fe80"));
const nets = process.env.OFFICE_NETS || ["127.0.0.1", "::1", ...cards.map((c) => (c.family === "IPv4" ? c.cidr : c.address))].join(" ");

const key = file("key.txt", () => randomBytes(32).toString("base64url")).trim();
const names = ["localhost", hostname(), "127.0.0.1", ...mine];
const good = () => { try { const c = new X509Certificate(readFileSync(join(folder, "certificate.crt"))); return new Date(c.validTo) > Date.now() + 30 * 864e5 && names.every((n) => c.checkIP(n) || c.checkHost(n)); } catch { return false; } };
if (!good()) { const c = makeCertificate(names); writeFileSync(join(folder, "certificate.crt"), c.cert); writeFileSync(join(folder, "certificate.key"), c.key, { mode: 0o600 }); }

// The engine listens only to this PC. Everyone else has to come through the door below.
const inner = await new Promise((ok) => { const s = probe().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
// Any setting listed in the README can be given to this program too, for example DEMO=off npm run office.
const given = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(DEMO|OFFICES_PER_HOUR|LIVE_OFFICE|WEBHOOK_SECRET|WHATSAPP_\w+|EMAIL_URL|TURN_\w+|AI_URL|AI_MODEL)$/.test(k)));
const settings = { ...given, MASTER_KEY: key, OFFICE_NETS: nets, DEMO_DAYS: "0", WHERE: "box" };
writeFileSync(join(folder, "settings.env"), Object.entries(settings).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join("\n") + "\n", { mode: 0o600 });
const engine = spawn(createRequire(import.meta.url)("workerd").default, ["serve", "--experimental", join(app, "office-box", "wrangler.jsonc"), "-s", `http=127.0.0.1:${inner}`, "--data-dir", join(folder, "data"), "--env-file", join(folder, "settings.env")], { cwd: app, stdio: ["ignore", "ignore", "pipe"] });
engine.stderr.on("data", (d) => { const t = String(d); if (!/ignoring "observability"|became the default|Listening on/.test(t)) process.stderr.write(t); });
engine.once("exit", (code) => { console.error("The engine stopped.", code ?? ""); process.exit(1); });
for (const s of ["SIGINT", "SIGTERM"]) process.once(s, () => { engine.removeAllListeners("exit"); engine.once("exit", () => process.exit(0)); engine.kill(); });

// The visitor's address is written here from the connection itself, so a browser cannot claim another one.
const forward = (req) => {
  const h = { ...req.headers, "cf-connecting-ip": req.socket.remoteAddress.replace(/^::ffff:/, "") };
  if (h.origin === `https://${h.host}`) h.origin = `http://${h.host}`; // same site; the engine behind the door speaks plain HTTP
  return { host: "127.0.0.1", port: inner, method: req.method, path: req.url, headers: h };
};
// The engine may reach the internet, but no other PC in the building. So when someone wants an AI summary, it hands the
// question to this door, which asks the college's own model and passes the answer on.
async function summary(r, res) {
  let text = "", a; for await (const part of r.setEncoding("utf8")) text += part;
  const { ask, name, draft, write } = JSON.parse(text);
  if (ask) try { const said = (await think(process.env, ask)).text; a = write ? written(said, name) : { ...answer(said, name, draft), sent: ask[1].content }; } catch (e) { console.error("The AI did not answer.", e.message); }
  delete r.headers["content-length"]; delete r.headers["transfer-encoding"];
  res.writeHead(r.statusCode, r.headers); res.end(ask ? JSON.stringify(a?.summary || a?.text ? a : { off: "none" }) : text);
}
const door = createServer({ cert: readFileSync(join(folder, "certificate.crt")), key: readFileSync(join(folder, "certificate.key")) }, (req, res) => {
  const to = forward(req); delete to.headers.connection; // it could name the address header, and have it dropped on the way
  const out = request(to, (r) => {
    delete r.headers["strict-transport-security"];
    if (/\/(brief|write)$/.test(req.url)) return summary(r, res).catch(() => res.destroy());
    res.writeHead(r.statusCode, r.headers); r.pipe(res);
  });
  out.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  req.pipe(out);
});
// A live line. The two ends are joined only after the engine has agreed to it, so nobody can slip further requests through.
door.on("upgrade", (req, socket, head) => {
  const out = request(forward(req)), stop = () => { socket.destroy(); out.destroy(); };
  const say = (r, extra) => `HTTP/1.1 ${r.statusCode} ${r.statusMessage}\r\n${extra}\r\n\r\n`;
  socket.on("error", stop); out.on("error", stop);
  out.on("response", (r) => { r.resume(); socket.end(say(r, "connection: close\r\ncontent-length: 0")); });
  out.on("upgrade", (r, back, first) => {
    back.on("error", stop); socket.on("close", () => back.destroy());
    socket.write(say(r, Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join("\r\n")));
    socket.write(first); back.write(head); back.pipe(socket).pipe(back);
  });
  out.end();
});
door.listen(port, () => console.log(`
EduCRM is running inside this building.

  Open on any office computer:  ${(mine.filter((a) => !a.includes(":")).slice(0, 3).map((a) => `https://${a}:${port}`).join("  or  ")) || `https://localhost:${port}`}
  The browser warns once, because the certificate was made on this PC. Install ${join(folder, "certificate.crt")} on the office computers to stop that.

  Student data:    ${join(folder, "data")}
  Encryption key:  ${join(folder, "key.txt")}   Keep a copy away from this PC. Without it the numbers cannot be read again.
`));
