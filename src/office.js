// One Office = one college. It owns its own private database (SQLite inside a
// Durable Object), so two colleges can never see each other's rows.
import { DurableObject } from "cloudflare:workers";
import nodeCrypto from "node:crypto";
import { normalise, providerPayload, leaksContact, longNumber, redact, leaksInPieces, cleanPhone, maskPhone, maskEmail, fmtDuration, stopWord, startWord, tongue, UNNAMED, CHANNELS, MACHINE, REPLIES } from "./gateway.js";
import * as providers from "./providers.js";
import { FREE, ready, question, think, answer, writing, written } from "./brief.js";
import { desk } from "./access.js";
import { papers, MOST, TABLE as PAPERS, LOOKED } from "./papers.js";
import { guard, KEEPS, match4 } from "./guard.js";
import { plan, CHOICES, START } from "./rules.js";
import { story, NAMES as WORRIES } from "../public/js/minds.js";
import { PAPERS as KINDS } from "../public/js/papers.js";
import { template, blanks, PLACES, AGREE } from "../public/js/templates.js";
import { BOARD, STAFF, STAGES, LOST, REASONS, COURSES, LANGS, INBOUND, TRY, DEMO_PIN, makeLeads, atWork } from "./seed.js";

const SEC = 1e3, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const SESSION_LIFE = 8 * HOUR, RANK = ["counsellor", "lead", "manager"];
const FRESH = 7 * SEC, AHEAD = 2 * SEC; // a signed request works once and only for this long, which is shorter than the office stays in memory
// Every change to a student, with what it was before. Phone numbers and emails are only ever noted as changed.
// Which students a person may know about. A counsellor: their own. A fee can be recorded once a student has applied.
const FEE_STAGES = ["Applied", "Enrolled"], sees = (role, user, l) => (role === "counsellor" ? l.owner === user : role === "lead" || role === "manager");
const HISTORY = "CREATE TABLE IF NOT EXISTS history(lead TEXT, ts INT, id INT, who TEXT, field TEXT, was TEXT, now TEXT, PRIMARY KEY(lead, ts, id)) WITHOUT ROWID";
// One-time codes. With one, a student types their own number, on their own phone. Staff never do.
const DESK = "CREATE TABLE IF NOT EXISTS desk(hash TEXT PRIMARY KEY, lead TEXT, who TEXT, exp INT) WITHOUT ROWID", DESK_LIFE = 30 * MIN, NUDGE_AGAIN = 5 * MIN;
// WhatsApp's own number for each message sent, to match its reports. And the scrambled second number or email of a student whose two
// records were joined, so that they are recognised when they write from it.
const SENT = "CREATE TABLE IF NOT EXISTS sent(mid TEXT PRIMARY KEY, lead TEXT, ts INT, id INT) WITHOUT ROWID", ALSO = "CREATE TABLE IF NOT EXISTS also(ix TEXT PRIMARY KEY, lead TEXT) WITHOUT ROWID";
const TRACKED = { name: "Name", course: "Course", lang: "Language", city: "City", stage: "Stage", lost: "Why not joining", owner: "Counsellor", due: "Follow-up", stop: "Contact stopped", fee: "Fee", phone_enc: "Phone number", email_enc: "Email" };
const BURSTS = [5, 10, 15, 25], AWAYS = [5, 10, 15, 30], EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const BURST_LIMIT = 15; // different student files in one minute
const FORM_ONLY = "Filled in the enquiry form";
// Quiet snooping: eight students opened in half an hour, and hardly any of them helped. Only what reaches the student counts as
// help, because a note or a new follow-up could be made just to look busy.
const LOOK = { span: 30 * MIN, opened: 8, share: 0.2 }, OPENED = "Opened a student", SNOOP = "Opened many students, helped few";
const helps = (r) => /^(Sent a message|Rang a student)/.test(r.action) || (/ through the gateway$/.test(r.action) && r.detail !== UNANSWERED);
const UNANSWERED = "Not answered";
const NAMES = "CREATE INDEX IF NOT EXISTS ln ON leads(name COLLATE NOCASE)"; // finds a second record of the same person
// So that a student can read who opened their file, straight from the log and without going through all of it.
const YEAR = 365 * DAY;
const LOOKS = `action IN ('${OPENED}', '${LOOKED}')`, OPENINGS = `CREATE INDEX IF NOT EXISTS ao ON audit(target) WHERE ${LOOKS}`;
const WRITTEN = ["whatsapp", "sms", "email", "chat", "form"], QUIET = 12 * HOUR; // the automatic reply goes out once in this time
const ROBOT = /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounces?|notifications?)[@+.-]/i; // machines are never answered by a machine
const OFFICE_LOCK = "The office is locked for now";
const GENESIS = "0".repeat(64), CHECK = 50000, PAGE = 2000; // entries read by one check of the log, and by one step further back

const sha = (s) => nodeCrypto.createHash("sha256").update(s).digest("hex");
const token = () => nodeCrypto.randomBytes(24).toString("base64url");
const uid = () => nodeCrypto.randomBytes(6).toString("hex");
const same = (a, b) => a.length === b.length && nodeCrypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const closed = (stage) => stage === "Enrolled" || stage === LOST;
const letters = (t) => String(t || "").toLowerCase().replace(/[^a-z]/g, "");
const match = (list, v) => letters(v) && list.find((x) => letters(x) === letters(v)); // "b com" is "B.Com"
// A call that nobody picked up is counted on its own, because nobody has talked yet.
const counts = (e) => (["call", "video"].includes(e.ch) && /^missed|not answered$/i.test(e.text) ? "missed" : e.ch);
// The words themselves come from our own list, never from whoever sent the form.
const agreedTo = (k) => (Object.hasOwn(AGREE, String(k)) ? AGREE[k] : AGREE.en);
// What staff may read about a consent: when, how, and which parent agreed, but never the parent's name.
const agreed = (l) => { const c = JSON.parse(l.consent || "{}"); return c.parent ? { ...c, parent: { rel: c.parent.rel, when: c.parent.when } } : c; };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, NAME = /^\p{L}[\p{L}\p{M} .'’-]+$/u;
// The username is made from the name: Ananya Rao signs in as ananya.rao.
const handle = (name) => name.toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu, ".").replace(/^\.|\.$/g, "");
class Refuse extends Error { constructor(status, error, extra) { super(error); this.status = status; this.extra = extra; } }

// Home and office routers hand out changing IPv6 addresses inside one /64, so compare that.
export function network(ip) {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const h = head ? head.split(":") : [], t = tail ? tail.split(":") : [];
  const full = ip.includes("::") ? [...h, ...Array(8 - h.length - t.length).fill("0"), ...t] : h;
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

// True when an address belongs to one of the office's networks: one address, an IPv4 range such as 192.168.1.0/24, or an IPv6 /64.
const v4 = (ip) => ip.split(".").reduce((n, x) => n * 256 + Number(x), 0);
export const within = (ip, nets) => nets.some((n) => {
  if (n.includes(":") || ip.includes(":")) return n.includes(":") && ip.includes(":") && network(ip.replace(/\/\d+$/, "")) === network(n.replace(/\/\d+$/, ""));
  const [base, bits = 32] = n.split("/"), size = 2 ** (32 - bits);
  return Math.floor(v4(ip) / size) === Math.floor(v4(base) / size);
});

export class Office extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.seen = new Map(); // signatures already used, to stop replays
    this.hits = new Map(); // rate limits
    this.warned = new Map(); // when a copied login was last reported
    this.view = new Map(); // which student each signed-in screen has open
    this.news = []; // timeline entries not yet sent to the screens
    this.m = new Map();
    // An address that was never created reads nothing and writes nothing.
    if (this.one("SELECT 1 FROM sqlite_master WHERE name='meta'")) for (const r of this.all("SELECT k, v FROM meta")) this.m.set(r.k, r.v);
    this.use = JSON.parse(this.meta("use") || "null");
    // Offices opened before roll numbers get the column once.
    if (this.m.size && !this.m.has("roll")) { try { this.sql.exec("ALTER TABLE leads ADD COLUMN roll TEXT"); } catch { /* already there */ } this.meta("roll", 0); }
    // The same for the time a student entered their stage.
    if (this.m.size && !this.m.has("fee")) { try { this.sql.exec("ALTER TABLE leads ADD COLUMN fee INT"); } catch { /* already there */ } this.meta("fee", 1); }
    if (this.m.size && !this.m.has("since")) { try { this.sql.exec("ALTER TABLE leads ADD COLUMN since INT"); } catch { /* already there */ } this.meta("since", 1); }
    // And for what became of a sent message, and which poster brought a student.
    if (this.m.size && !this.m.has("via")) { for (const q of ["ALTER TABLE events ADD COLUMN st INT", "ALTER TABLE leads ADD COLUMN via TEXT"]) try { this.sql.exec(q); } catch { /* already there */ } this.meta("via", 1); }
    // And for the documents a student has sent.
    if (this.m.size && !this.m.has("docs")) { try { this.sql.exec("ALTER TABLE leads ADD COLUMN docs TEXT"); } catch { /* already there */ } this.meta("docs", 1); }
    // Offices opened while there was still an accounts role: the manager records fees now, so that account is closed like any other.
    if (this.m.size && !this.m.has("nofin")) { try { this.sql.exec("DELETE FROM sessions WHERE user IN (SELECT id FROM users WHERE role='finance')"); this.sql.exec("UPDATE users SET role='left', locked=1, lock_reason='This account is closed' WHERE role='finance'"); } catch { /* the lobby has no staff */ } this.meta("nofin", 1); }
    if (this.m.size) this.sql.exec(`${HISTORY};${DESK};${SENT};${ALSO}`);
    if (this.m.size && this.m.get("id") !== "lobby") this.sql.exec(`${NAMES};${PAPERS};${OPENINGS}`); // the lobby has no students
    this.steps = new Map(); // the last move of each student, for a minute, so that it can be undone
    this.papers = papers(this, Refuse, LOOKS);
    this.guard = guard(this, Refuse, LOOKS);
  }

  // Every table keeps one copy of each row and as few indexes as possible: the free plan counts each written copy.
  migrate() {
    this.sql.exec(`
      CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;
      CREATE TABLE users(id TEXT PRIMARY KEY, name TEXT, role TEXT, langs TEXT, focus TEXT, pin TEXT, fails INT DEFAULT 0, locked INT DEFAULT 0, lock_reason TEXT, load INT DEFAULT 0) WITHOUT ROWID;
      CREATE TABLE devices(id TEXT PRIMARY KEY, label TEXT, pubkey TEXT, status TEXT, founder INT, net TEXT, created INT) WITHOUT ROWID;
      CREATE TABLE challenges(nonce TEXT PRIMARY KEY, exp INT) WITHOUT ROWID;
      CREATE TABLE sessions(hash TEXT PRIMARY KEY, user TEXT, device TEXT, net TEXT, exp INT) WITHOUT ROWID;
      CREATE TABLE tickets(hash TEXT PRIMARY KEY, session TEXT, exp INT) WITHOUT ROWID;
      CREATE TABLE leads(id TEXT PRIMARY KEY, name TEXT, phone_enc TEXT, phone_ix TEXT, phone_mask TEXT, email_enc TEXT, email_ix TEXT, email_mask TEXT,
        course TEXT, lang TEXT, city TEXT, source TEXT, stage TEXT, owner TEXT, why TEXT, consent TEXT, pid TEXT, due INT, created INT, touched INT,
        unread INT, erased INT, wait INT, wch TEXT, ask TEXT, n TEXT, wa INT, em INT, lost TEXT, stop INT, guest INT, roll TEXT, since INT, fee INT, via TEXT, docs TEXT) WITHOUT ROWID;
      CREATE INDEX lp ON leads(phone_ix); CREATE INDEX le ON leads(email_ix); CREATE INDEX lo ON leads(owner); ${NAMES};
      CREATE TABLE events(lead TEXT, ts INT, id INT, ch TEXT, dir TEXT, who TEXT, text TEXT, sim INT, pid TEXT, st INT, PRIMARY KEY(lead, ts, id)) WITHOUT ROWID;
      CREATE TABLE portals(hash TEXT PRIMARY KEY, lead TEXT, name TEXT, course TEXT, first INT, gave TEXT, stop INT, created INT) WITHOUT ROWID;
      CREATE TABLE inbox(id TEXT PRIMARY KEY, ts INT) WITHOUT ROWID;
      CREATE TABLE audit(seq INTEGER PRIMARY KEY, ts INT, who TEXT, role TEXT, device TEXT, action TEXT, target TEXT, detail TEXT, level TEXT, prev TEXT, hash TEXT);
      CREATE INDEX al ON audit(seq) WHERE level!='info';
      ${HISTORY}; ${DESK}; ${SENT}; ${ALSO}; ${PAPERS}; ${OPENINGS};
    `);
  }

  one(q, ...a) { return this.all(q, ...a)[0]; }
  all(q, ...a) { const c = this.sql.exec(q, ...a), r = c.toArray(); this.count(0, c.rowsRead, c.rowsWritten); return r; }
  run(q, ...a) { this.all(q, ...a); }
  insert(table, row) { const k = Object.keys(row); this.run(`INSERT INTO ${table}(${k}) VALUES(${k.map(() => "?")})`, ...Object.values(row)); return row; }
  // Running meter of what the host would bill, kept per day (the free allowance resets at midnight UTC).
  count(req, read, written) {
    const d = new Date().toISOString().slice(0, 10);
    if (this.use?.d !== d) this.use = { d, req: 0, read: 0, written: 0 };
    this.use.req += req; this.use.read += read; this.use.written += written;
  }
  // Settings are few, so they stay in memory and are written through.
  meta(k, v) {
    if (v === undefined) return this.m.get(k);
    this.m.set(k, String(v));
    this.run("INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, String(v));
  }

  // ---------- keys and encryption ----------
  // With MASTER_KEY set, the key never sits next to the data. Without it (local demo) a random key is stored per office,
  // and that office keeps it, so setting MASTER_KEY later does not lock anyone out.
  key(purpose) {
    this.keys ||= {};
    if (!this.keys[purpose]) {
      let root = this.meta("devkey") || this.env.MASTER_KEY;
      if (!root) this.meta("devkey", (root = token()));
      this.keys[purpose] = Buffer.from(nodeCrypto.hkdfSync("sha256", root, this.meta("id"), purpose, 32));
    }
    return this.keys[purpose];
  }
  seal(text) {
    if (!text) return "";
    const iv = nodeCrypto.randomBytes(12), c = nodeCrypto.createCipheriv("aes-256-gcm", this.key("contact"), iv);
    const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
  }
  open(blob) {
    if (!blob) return "";
    const b = Buffer.from(blob, "base64"), d = nodeCrypto.createDecipheriv("aes-256-gcm", this.key("contact"), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  }
  index(v) { return v ? nodeCrypto.createHmac("sha256", this.key("index")).update(v).digest("hex") : ""; }
  pinHash(user, pin) { return nodeCrypto.createHmac("sha256", this.key("pin")).update(user + ":" + pin).digest("hex"); }

  // ---------- tamper-evident audit log ----------
  log(actor, action, target = "", detail = "", level = "info", ts = Date.now()) {
    this.tail ||= this.one("SELECT seq, hash FROM audit ORDER BY seq DESC LIMIT 1") || { seq: 0, hash: GENESIS };
    const row = { seq: this.tail.seq + 1, ts, who: actor.name, role: actor.role || "", device: actor.device || "", action, target, detail, level, prev: this.tail.hash };
    row.hash = sha(this.auditText(row));
    this.insert("audit", row);
    this.tail = row;
    if (level === "high" && action.startsWith("Blocked")) this.meta("blocked", this.blocked + 1);
    this.push((a) => a.role === "manager", () => ({ t: "audit", row: this.named(row), alert: level === "high", blocked: this.blocked, use: this.use }));
    this.watch(row);
    return row;
  }
  get blocked() { return Number(this.meta("blocked") || 0); }
  // The log stores a student's record number, not their name, so erasing a student also clears them from the log.
  named(r) { return { ...r, helped: helps(r), on: r.target.startsWith("student:") ? this.one("SELECT name FROM leads WHERE id=?", r.target.slice(8))?.name || "Erased student" : r.target }; }
  auditText(r) { return JSON.stringify([r.seq, r.ts, r.who, r.role, r.device, r.action, r.target, r.detail, r.level, r.prev]); }
  // Walks the whole chain and names the first entry that is not as it was written. An entry that was changed and then
  // sealed again fits itself, but not the entry after it. Every entry could be sealed again, and the last ones cut off.
  // Then only somebody who remembers an old seal can tell, so a manager's browser does, and sends it along as `seen`.
  newest(limit) { return this.all("SELECT * FROM audit ORDER BY seq DESC LIMIT ?", limit).reverse(); }
  verifyLog(seen, rows = this.newest(CHECK)) {
    const first = rows.length < CHECK ? 1 : rows[0].seq;
    let n = first - 1, prev = first === 1 ? GENESIS : rows[0].prev;
    for (const r of rows) {
      if (r.seq !== ++n) return { ok: false, at: n, how: "removed" };
      if (r.hash !== sha(this.auditText(r))) return { ok: false, at: n, how: "changed" };
      if (r.prev !== prev) return { ok: false, at: Math.max(n - 1, 1), how: "changed" };
      prev = r.hash;
    }
    const seq = Number(seen?.seq) || 0;
    if (seq >= first && rows[seq - first]?.hash !== seen.hash) return { ok: false, at: seq, how: "rebuilt" };
    return { ok: true, count: rows.length, from: first };
  }
  // The manager's screen starts with the newest entries. Whatever was blocked comes as a list of its own, so that nobody can
  // push it out of sight by filling the log with other things.
  // When the manager is next asked whether the college would hire EduCRM again.
  born() { return this.one("SELECT ts FROM audit ORDER BY seq LIMIT 1")?.ts || Date.now(); }
  hireDue() { return (JSON.parse(this.meta("yearly") || "[]").at(-1)?.ts || this.born()) + YEAR; }
  recentLog() { return { audit: this.newest(150).reverse().map((r) => this.named(r)), alerts: this.all("SELECT * FROM audit WHERE level!='info' ORDER BY seq DESC LIMIT 80").map((r) => this.named(r)) }; }

  // ---------- quiet snooping ----------
  // Fast theft locks an account by itself. Slow theft looks like work, except that nobody gets helped, so that is what is compared.
  get lately() { return (this.work ||= this.newest(200)); }
  watch(row) {
    const look = row.action === OPENED && row.role !== "manager";
    if (this.work) this.work.push(row); else if (!look) return; // read back from the log only when it is needed
    this.work = this.lately.filter((r) => row.ts - r.ts < LOOK.span);
    if (!look) return;
    const mine = this.work.filter((r) => r.who === row.who), opened = new Set(mine.filter((r) => r.action === OPENED).map((r) => r.target)), helped = [...opened].filter((t) => mine.some((r) => r.target === t && helps(r))).length;
    if (opened.size >= LOOK.opened && helped <= opened.size * LOOK.share && !mine.some((r) => r.action === SNOOP)) this.log({ name: row.who, role: row.role, device: row.device }, SNOOP, "", `${opened.size} opened and ${helped} helped in half an hour`, "warn");
  }

  // ---------- live updates ----------
  // Screens are sent the change itself, so they never have to ask again. Outgoing messages are free;
  // this is why one action costs one request however many people are watching.
  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch {} }
  // Every screen that may still be sent something. A locked person's screens stay connected, so that they open again the
  // moment a manager unlocks them, but until then nothing goes to them. A line also ends when its login does.
  screens() {
    const now = Date.now(), list = [];
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      if (a.exp < now) this.hangUp(ws); else if (!a.shut) list.push([ws, a]);
    }
    return list;
  }
  push(test, make) {
    let msg;
    for (const [ws, a] of this.screens()) if (test(a, ws)) this.send(ws, (msg ||= typeof make === "function" ? make() : make));
  }
  shut(id, shut) { for (const ws of this.ctx.getWebSockets("u:" + id)) ws.serializeAttachment({ ...ws.deserializeAttachment(), shut }); }
  // Message text only goes to screens that have this student open, because opening is what gets logged.
  touch(l, { was, redo } = {}) {
    const news = this.news.filter((e) => e.lead === l.id); this.news = [];
    const mine = this.safe(l, true), others = this.safe(l, false), ev = news.map(({ lead, pid, ...e }) => e);
    // What passed through the gateway, for the live feed: the channel and the direction, never the words.
    const flow = news.filter((e) => e.dir !== "sys").map(({ ts, id, ch, dir, sim, who }) => ({ ts, id, ch, dir, sim, ...(who === MACHINE && { auto: 1 }) }));
    for (const [ws, a] of this.screens()) {
      if (a.student) {
        if (a.student !== l.id) continue;
        const first = !a.met && news.some((e) => e.dir === "out" && e.who !== MACHINE && e.pid && e.pid === a.pid);
        if (first || a.owner !== l.owner) ws.serializeAttachment({ ...a, owner: l.owner, met: a.met || first });
        if (was || l.erased) this.send(ws, { t: "you" });
        if (first) this.send(ws, { t: "me", me: this.mine(this.one("SELECT * FROM portals WHERE hash=?", a.pid), l) }); // the first reply also says who the counsellor is
        else for (const e of news) if (e.pid && e.pid === a.pid) this.send(ws, { t: "msg", m: { id: e.id, ts: e.ts, dir: e.dir, text: e.text } });
      } else if (sees(a.role, a.user, l)) this.send(ws, l.erased ? { t: "gone", id: l.id } : { t: "lead", lead: a.user === l.owner ? mine : others, ...(flow.length && { flow }), ...(a.open === l.id && (redo ? { redo } : { ev })) });
      else if (a.user === was) this.send(ws, { t: "gone", id: l.id });
    }
  }
  // Many students at once go out as one message per screen.
  touchAll(list) {
    this.news = [];
    for (const [ws, a] of this.screens()) {
      const leads = a.role ? list.filter((l) => sees(a.role, a.user, l)).map((l) => this.safe(l, a.user === l.owner)) : [];
      if (leads.length) this.send(ws, { t: "leads", leads });
      if (a.student && list.some((l) => l.id === a.student)) this.send(ws, { t: "you" });
    }
  }
  bosses(a) { return a.role === "manager" || a.role === "lead"; }
  staffRow(u) { return { id: u.id, name: u.name, username: handle(u.name), role: u.role, langs: JSON.parse(u.langs), focus: JSON.parse(u.focus), app: this.guard.linked(u.id), until: this.meta("until:" + u.id) || "", locked: u.locked, paused: u.lock_reason === OFFICE_LOCK, lock_reason: u.lock_reason, fails: u.fails, online: this.online(u.id) }; }
  online(id, except) { return this.ctx.getWebSockets("u:" + id).some((w) => w !== except && !w.deserializeAttachment()?.shut); }
  get staffed() { return this.ctx.getWebSockets().some((w) => { const a = w !== this.closing && w.deserializeAttachment(); return a?.role && !a.shut; }); }
  tellStaff(id) { this.push(this.bosses, () => ({ t: "staff", u: this.staffRow(this.user(id)) })); }
  tellDevices() { this.push((a) => a.role === "manager", () => ({ t: "devices", devices: this.devices() })); }
  devices() { return this.all("SELECT id,label,status,founder,net,created FROM devices").sort((a, b) => b.created - a.created).map((d) => ({ ...d, code: match4(d.id), near: within(d.net, this.nets), seen: Number(this.meta("seen:" + d.id)) || 0 })); }

  recent(key, per) { const now = Date.now(), list = (this.hits.get(key) || []).filter((t) => now - t < per); this.hits.set(key, list); return list; }
  limit(key, max, per) {
    const list = this.recent(key, per);
    list.push(Date.now());
    if (list.length > max) throw new Refuse(429, "Too many requests. Please wait a minute.");
  }
  // No staff screen has a box for a phone number or an email, so a request that carries one was made by hand.
  noNumbers(me, b, target = "") {
    if (!b.phone && !b.email) return;
    this.log(me, "Blocked: tried to type in a student's number or email", target, "", "high");
    throw new Refuse(400, "Only the student can type their number, on their own phone.");
  }

  // ---------- requests ----------
  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get("x-office-count")) {
      try { this.limit("new" + network(request.headers.get("x-office-ip")), Number(this.env.OFFICES_PER_HOUR || 40), HOUR); } catch (e) { return new Response(JSON.stringify({ error: e.message }), { status: e.status }); }
      return new Response("{}");
    }
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
    try {
      const ctx = { ip: network(request.headers.get("x-office-ip")), request, url };
      const order = request.headers.get("x-office-desk");
      if (order) { let b; try { b = JSON.parse((await request.text()).slice(0, 5000)) || {}; } catch { throw new Refuse(400, "Unreadable request."); } return reply((await desk(this, this.env, Refuse, ctx.ip)[order](b, request.headers.get("x-review"))) ?? { ok: true }); }
      if (this.env.EMAIL_BOX && !this.env.WEBHOOK_SECRET) await this.mailKey();
      if (request.headers.get("x-office-create")) return reply(await this.create(request.headers.get("x-office-id"), ctx, await request.json().catch(() => ({}))));
      if (!this.meta("id")) throw new Refuse(404, "This office does not exist, or its demo has expired.");
      this.count(1, 0, 0);
      if (this.use.req % 50 === 0) this.meta("use", JSON.stringify(this.use));
      const path = url.pathname.replace(/^\/(api|hooks)\/[a-z0-9]{12}/, "");
      if (url.pathname.startsWith("/hooks/")) { const r = await this.hook(path.slice(1), ctx); return r instanceof Response ? r : reply(r || { ok: true }); }
      if (path === "/live") return this.live(ctx);
      if (request.method === "POST" && path.startsWith("/me/paper/")) { // a photo, not words
        const bytes = Buffer.from(await request.arrayBuffer()); if (bytes.length > MOST) throw new Refuse(413, "This photo is too big. Please take it again.");
        return reply((await this.student("POST", path, bytes, ctx)) ?? { ok: true });
      }
      const raw = request.method === "GET" ? "" : await request.text();
      if (raw.length > 20000) throw new Refuse(413, "Request too large.");
      let body = {};
      if (raw) try { body = JSON.parse(raw) || {}; } catch { throw new Refuse(400, "Unreadable request."); }
      return reply((await this.route(request.method, path, body, raw, ctx)) ?? { ok: true });
    } catch (e) {
      if (e instanceof Refuse) return reply({ error: e.message, ...e.extra }, e.status);
      console.error(e);
      return reply({ error: "Something went wrong on the server." }, 500);
    }
  }

  // One inbox serves every office, so its key lives in the lobby. An office keeps it in memory only.
  async mailKey() {
    if (Date.now() - (this.asked || 0) < MIN) return;
    this.asked = Date.now();
    try {
      const r = await this.env.OFFICE.get(this.env.OFFICE.idFromName("lobby")).fetch("https://lobby/", { method: "POST", headers: { "x-office-desk": "mailkey", "x-office-ip": "0.0.0.0" }, body: "{}" });
      const { key } = await r.json(); if (key) this.env = { ...this.env, WEBHOOK_SECRET: key };
    } catch (e) { console.error("The email key could not be read.", e.message); }
  }

  async create(id, ctx, { name } = {}) {
    if (this.meta("id")) throw new Refuse(409, "Already exists.");
    this.migrate();
    this.meta("id", id);
    this.meta("roll", 0); this.meta("since", 1); this.meta("fee", 1); this.meta("via", 1); this.meta("docs", 1); this.meta("keep", 12); this.meta("rules", JSON.stringify({ ...START, since: Date.now() })); // a new office has every column already
    this.meta("nets", JSON.stringify([ctx.ip]));
    this.meta("bait", uid());
    const boot = token();
    this.meta("boot", sha(boot));
    const pin = this.demo ? this.seed() : this.firstManager(name);
    if (this.days) this.meta("ends", Date.now() + this.days * DAY);
    await this.daily();
    return { id, boot, pin, username: handle(this.staff().find((u) => u.role === "manager").name) };
  }
  get days() { return Number(this.env.DEMO_DAYS ?? 14); } // how long a demo office lives; 0 keeps it for good
  get stays() { return !this.days || (!!this.env.LIVE_OFFICE && this.env.LIVE_OFFICE === this.meta("id")); } // the office with real channels stays
  // The office has one alarm clock. It rings when the next rule is due, once a day for files that went quiet, and when a demo ends.
  async daily(next = this.due().next) {
    const s = this.ctx.storage; if (!this.stays && !this.meta("ends")) this.meta("ends", (await s.getAlarm()) || Date.now() + this.days * DAY); // opened before this was written down
    const at = Math.min(next || Infinity, this.guard.keep ? Number(this.meta("swept") || Date.now()) + DAY : Infinity, this.stays ? Infinity : Number(this.meta("ends")));
    if (at < Infinity) await s.setAlarm(Math.max(at, Date.now() + SEC));
  }
  async soon(at) { const set = await this.ctx.storage.getAlarm(); if (!set || set > at) await this.ctx.storage.setAlarm(at); }
  async alarm() {
    if (this.stays || Date.now() < Number(this.meta("ends") || 0)) {
      if (this.guard.keep && Date.now() - Number(this.meta("swept") || 0) >= DAY) { this.meta("swept", Date.now()); await this.guard.sweep(); }
      const { move, chase, visit } = this.due();
      for (const l of move) this.passOn(l);
      for (const l of chase) await this.nudge(l, "hello");
      for (const l of visit) await this.nudge(l, "visit");
      return this.daily();
    }
    this.ctx.getWebSockets().forEach((w) => w.close(1000, "Expired"));
    await this.ctx.storage.deleteAll();
    this.m.clear();
  }

  // ---------- what the office does by itself ----------
  get seats() { return JSON.parse(this.meta("seats") || "{}"); }
  // Seats nobody has taken yet, for each course whose seats the manager has set. Counted over the whole office, so a counsellor
  // who sees only their own students can still answer the question.
  left(seats = this.seats) {
    if (!Object.keys(seats).length) return {};
    const won = Object.fromEntries(this.all("SELECT course, COUNT(*) n FROM leads WHERE erased=0 AND stage='Enrolled' GROUP BY course").map((r) => [r.course, r.n]));
    return Object.fromEntries(Object.entries(seats).map(([c, n]) => [c, Math.max(0, n - (won[c] || 0))]));
  }
  get rules() { return JSON.parse(this.meta("rules") || "{}"); } // an office that opened before there were rules has none switched on
  get marks() { return JSON.parse(this.meta("marks") || "{}"); }
  mark(kind, id, v = Date.now()) { const m = this.marks, old = Date.now() - 60 * DAY; m[kind] = Object.fromEntries([...Object.entries(m[kind] || {}).filter(([, x]) => (x.at || x) > old), ...(v ? [[id, v]] : [])]); this.meta("marks", JSON.stringify(m)); }
  due(now = Date.now()) {
    const r = this.rules; if (!Object.values(r).some((x) => x.on)) return { move: [], chase: [], visit: [], next: 0 };
    return plan(r, this.all("SELECT * FROM leads WHERE erased=0 AND stage IN ('New','Contacted','Counselling','Applied')"), this.marks, now, this.staff().filter((u) => u.role === "counsellor" && !u.locked && this.online(u.id)).map((u) => u.id));
  }
  // Nobody answered this new student, so somebody else gets them.
  passOn(l, any) {
    const to = this.user(this.allocate(l, true, (u) => u.id !== l.owner && (any || this.online(u.id))).owner), was = l.owner, before = this.user(was)?.name || "nobody"; if (!to) return null;
    this.mark("moved", l.id); this.event(l, "system", "sys", MACHINE, `Nobody answered for ${this.rules.first?.after || 30} minutes. Moved from ${before} to ${to.name}`);
    this.trace(l, MACHINE, { owner: to.id }); this.change(l, { owner: to.id, why: "nobody had answered them" });
    this.log({ name: MACHINE, role: "system" }, "Passed on a student who was waiting", "student:" + l.id, `${before} to ${to.name}`);
    this.touch(l, { was }); this.push((a) => a.user === to.id, { t: "moved", id: l.id, name: l.name, by: MACHINE }); return { from: before, to: to.name };
  }
  // A ready message in the counsellor's name: by email where there is one, because that costs nothing, otherwise by WhatsApp.
  async nudge(l, tpl) {
    this.mark(tpl === "visit" ? "visited" : "asked", l.id); const ch = l.email_enc ? "email" : "whatsapp", who = this.user(l.owner)?.name || "Your counsellor", text = template(tpl, l, who);
    try { this.mayContact(l, ch); const real = await this.deliver(l, ch, text, who, ch === "whatsapp" ? tpl : undefined); this.event(l, ch, "out", MACHINE, text, { sim: !real }); this.posted(real, l); this.change(l, {}); }
    catch (e) { if (!(e instanceof Refuse)) throw e; return null; }
    if (tpl === "visit") this.mark("visits", l.id, 0);
    this.log({ name: MACHINE, role: "system" }, tpl === "visit" ? "Reminded a student of their visit" : "Wrote to a student who went quiet", "student:" + l.id, ch === "email" ? "By email, free" : "By WhatsApp"); this.touch(l); return { by: ch };
  }

  // A real office starts empty, with one manager whose PIN is shown once.
  firstManager(name) {
    const id = uid(); let pin; do pin = String(nodeCrypto.randomInt(1e6)).padStart(6, "0"); while (pin === DEMO_PIN);
    this.insert("users", { id, name: NAME.test(String(name).trim()) ? String(name).trim().slice(0, 40) : "Manager", role: "manager", langs: "[]", focus: "[]", pin: this.pinHash(id, pin), fails: 0, locked: 0 });
    this.log({ name: "System" }, "Office opened", "", "Empty, with one manager");
    return pin;
  }
  // A demo office is full of made-up students, and everyone in it has the same PIN.
  seed() {
    const now = Date.now();
    for (const s of STAFF) this.insert("users", { id: s.id, name: s.name, role: s.role, langs: JSON.stringify(s.langs), focus: JSON.stringify(s.focus), pin: this.pinHash(s.id, DEMO_PIN), fails: 0, locked: 0 });
    const did = []; let papered = 0, seen = 0; this.meta("seats", JSON.stringify(Object.fromEntries(COURSES.map((c, i) => [c, [8, 6, 10, 5, 4, 5][i] || 6]))));
    for (const s of makeLeads(now).sort((a, b) => a.created - b.created)) {
      const l = this.newLead({ ...s, consent: { when: s.created, how: "Sample record" } }, s.created), last = s.events.at(-1);
      for (const e of s.events) this.event(l, e.ch, e.dir, e.dir === "out" ? this.user(l.owner).name : l.name, e.text, { sim: !["form", "walkin", "chat"].includes(e.ch), ts: e.ts, st: e.st });
      for (const e of s.events) if (e.dir === "out" && now - e.ts < 48 * HOUR) did.push([e.ts - 2 * MIN, l, OPENED, ""], [e.ts, l, ...(e.ch === "call" ? ["Call through the gateway", e.text.replace(/^.*?, /, "")] : e.ch === "video" ? ["Video session through the gateway", e.text.replace(/^.*?, /, "")] : [`Sent a message on ${e.ch}`, ""])]);
      // Through the working day somebody looks at a file every forty minutes, to prepare the next step.
      const looked = now - (25 + 40 * seen++) * MIN; if (atWork(looked) && looked > s.created + HOUR) did.push([looked, l, OPENED, ""]);
      const waiting = last.dir === "in" && s.stage !== "Enrolled";
      this.change(l, { ...(s.page && { pid: uid() }), stage: s.stage, since: s.stage === "New" ? s.created : s.events[Math.ceil(s.events.length / 2)]?.ts || last.ts, due: s.due, fee: s.fee, touched: last.ts, unread: waiting ? 1 : 0, wait: waiting ? last.ts : null, wch: waiting ? last.ch : null, ask: waiting ? this.veil(last.text) : null, ...(s.lost && s.stage !== "Enrolled" && { stage: LOST, lost: s.lost, due: null, unread: 0, wait: null, ask: null }) });
      if (["Counselling", ...FEE_STAGES].includes(s.stage) && !s.lost) this.papers.sample(l, papered++, s.stage === "Enrolled", last.ts, waiting);
      if (papered === 1 && !l.erased && JSON.parse(l.consent).how) this.change(l, { consent: JSON.stringify({ ...JSON.parse(l.consent), minor: 1, parent: { rel: "mother", when: s.created + HOUR } }) }); // one sample student is under 18
    }
    // What staff did in those conversations is in the log too, so that its questions have answers from the first minute.
    for (const [ts, l, action, detail] of did.sort((a, b) => a[0] - b[0])) { const u = this.user(l.owner); if (u) this.log({ name: u.name, role: u.role, device: "Office PC, Chrome" }, action, "student:" + l.id, detail, "info", ts); }
    this.meta("board", JSON.stringify(BOARD(now, uid)));
    this.log({ name: "System" }, "Office opened", "", "Sample data loaded");
    this.news = [];
  }

  user(id) { return this.one("SELECT * FROM users WHERE id=?", id); }
  // Whoever the sign-in page means: by username, or by id for the shortcuts of the demo.
  called(v) { const name = v.toLowerCase(); return this.user(v) || this.staff().find((u) => handle(u.name) === name); }
  staff() { return this.all("SELECT * FROM users WHERE role!='left'").sort((a, b) => a.name.localeCompare(b.name)); }
  // Adds one line to a student's timeline. `change` then saves the student, and `touch` tells the screens.
  event(l, ch, dir, who, text, { sim = false, ts = Date.now(), pid = null, st = null } = {}) {
    this.lastId = Math.max((this.lastId || 0) + 1, Date.now() * 100);
    const row = this.insert("events", { lead: l.id, ts, id: this.lastId, ch, dir, who, text: this.veil(text), sim: sim ? 1 : 0, pid, st });
    this.news.push({ ...row, text });
    const n = JSON.parse(l.n), k = counts({ ch, text }); n[k] = (n[k] || 0) + 1; l.n = JSON.stringify(n);
  }
  tally(l) { const n = {}; for (const e of this.said("SELECT ch, text FROM events WHERE lead=?", l.id)) { const k = counts(e); n[k] = (n[k] || 0) + 1; } l.n = JSON.stringify(n); }
  veil(text) { return text ? "e1:" + this.seal(text) : text; }
  words(text) { return typeof text === "string" && text.startsWith("e1:") ? this.open(text.slice(3)) : text; }
  said(q, ...a) { return this.all(q, ...a).map((r) => ({ ...r, text: this.words(r.text) })); }
  // Changes to a name or a course that wait for a manager's eye. `full` adds what a screen needs to show them.
  edits(full) {
    const ok = new Set(JSON.parse(this.meta("edits-ok") || "[]")), bosses = new Set(this.staff().filter((u) => u.role === "manager").map((u) => u.name));
    return this.all("SELECT h.lead, h.ts, h.id, h.who, h.field, h.was, h.now FROM history h JOIN leads l ON l.id=h.lead WHERE h.field IN ('Name','Course') AND h.ts>? AND l.erased=0 ORDER BY h.ts DESC LIMIT 200", Date.now() - 7 * DAY)
      .filter((r) => !ok.has(r.id) && !bosses.has(r.who) && this.one("SELECT 1 FROM users WHERE name=?", r.who)).map((r) => ({ ...r, was: this.words(r.was), now: this.words(r.now), ...(full && { roll: this.one("SELECT roll FROM leads WHERE id=?", r.lead)?.roll }) }));
  }
  // Notes what a change replaces. Called before the change is made.
  trace(l, who, set) {
    const show = (k, v) => (k === "phone_enc" || k === "email_enc" ? "Hidden" : k === "owner" ? this.user(v)?.name || "" : String(v ?? ""));
    for (const [k, field] of Object.entries(TRACKED)) {
      if (!(k in set) || (set[k] ?? "") === (l[k] ?? "")) continue;
      this.lastId = Math.max((this.lastId || 0) + 1, Date.now() * 100);
      this.insert("history", { lead: l.id, ts: Date.now(), id: this.lastId, who, field, was: this.veil(show(k, l[k])), now: this.veil(show(k, set[k])) });
    }
  }
  change(l, set) {
    const before = this.carrier(l);
    set = { ...(set.stage && set.stage !== l.stage && { since: Date.now() }), ...set, n: l.n };
    this.run(`UPDATE leads SET ${Object.keys(set).map((k) => k + "=?")} WHERE id=?`, ...Object.values(set), l.id);
    Object.assign(l, set);
    this.carry(before, this.carrier(l));
  }
  // Each counsellor's number of open students is kept as a running count, so nothing has to be counted again.
  carrier(l) { return !closed(l.stage) && !l.erased ? l.owner : null; }
  carry(from, to) {
    if (from === to) return;
    if (from) this.run("UPDATE users SET load=load-1 WHERE id=?", from);
    if (to) this.run("UPDATE users SET load=load+1 WHERE id=?", to);
  }

  // ---------- lead allocation: someone who can answer now, then language, course and the lightest load ----------
  allocate(lead, now = true, fits = () => true) {
    const ranked = this.all("SELECT * FROM users WHERE role='counsellor' AND (locked=0 OR lock_reason=?)", OFFICE_LOCK).filter(fits).map((u) => {
      const here = now && this.online(u.id), lang = JSON.parse(u.langs).includes(lead.lang), focus = JSON.parse(u.focus).includes(lead.course), n = u.load;
      return { u, score: (here ? 6 : 0) + (lang ? 3 : 0) + (focus ? 2 : 0) - n * 0.6, why: [here && "at their desk", lang && `speaks ${lead.lang}`, focus && `handles ${lead.course}`, `${n} open student${n === 1 ? "" : "s"}`].filter(Boolean).join(", ") };
    }).sort((a, b) => b.score - a.score);
    return ranked[0] ? { owner: ranked[0].u.id, why: ranked[0].why } : { owner: null, why: "No counsellor is free" };
  }

  // Given at the first enquiry and kept for good, also after joining: year, college, running number, such as 26EDU-0042.
  get college() { return String(this.env.COLLEGE_CODE || "EDU").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "EDU"; }
  rollNumber(ts) {
    const no = +this.meta("roll") + 1; this.meta("roll", no);
    return `${String(new Date(ts + 5.5 * 36e5).getUTCFullYear()).slice(2)}${this.college}-${String(no).padStart(4, "0")}`;
  }

  newLead(l, ts = Date.now()) {
    const a = l.to ? { owner: l.to, why: "You are testing real email" } : this.twin(l.name) || this.allocate(l, l.source !== "import"), phone = cleanPhone(l.phone), email = (l.email || "").toLowerCase().trim();
    this.carry(null, a.owner);
    return this.insert("leads", {
      id: uid(), name: redact(l.name), phone_enc: this.seal(phone), phone_ix: this.index(phone), phone_mask: maskPhone(phone), email_enc: this.seal(email), email_ix: this.index(email), email_mask: maskEmail(email), stop: null, guest: null,
      course: l.course || "Not decided", lang: l.lang || "English", city: l.city || "", source: l.source, stage: "New", owner: a.owner, why: a.why, consent: JSON.stringify(l.consent || {}), via: l.via || null,
      roll: this.rollNumber(ts), pid: null, due: l.due ?? ts + 15 * MIN, created: ts, touched: ts, since: ts, unread: 0, erased: 0, wait: null, wch: null, ask: null, n: "{}", wa: null, em: null, lost: null,
    });
  }
  // Somebody with the same full name is already here, perhaps the same student with a second number. One counsellor gets both.
  twin(name) {
    const l = / /.test(name.trim()) && name !== UNNAMED && this.one("SELECT l.owner, l.roll FROM leads l JOIN users u ON u.id=l.owner WHERE l.name=? COLLATE NOCASE AND l.erased=0 AND u.role='counsellor' AND u.locked=0 ORDER BY l.created LIMIT 1", name.trim());
    return l ? { owner: l.owner, why: `Same name as ${l.roll}, so the same counsellor` } : null;
  }
  findLead({ phone, email }) {
    phone = cleanPhone(phone); email = (email || "").toLowerCase().trim();
    const by = (col, v) => { const ix = v && this.index(v); return ix && (this.one(`SELECT * FROM leads WHERE ${col}=? AND erased=0`, ix) || this.one("SELECT l.* FROM also a JOIN leads l ON l.id=a.lead WHERE a.ix=? AND l.erased=0", ix)); };
    return by("phone_ix", phone) || by("email_ix", email) || null;
  }

  // Hides a number the student typed, also when it arrives over several messages.
  hide(l, text) {
    const before = this.said("SELECT text FROM events WHERE lead=? AND ts>? AND dir='in'", l.id, Date.now() - 30 * MIN).slice(-6).map((e) => e.text);
    return leaksInPieces([...before, text]) ? "[number hidden]" : redact(text);
  }
  // A student who was not joining, and writes again, is back on their counsellor's list. One who had stopped contact may
  // be answered again, but only if it is surely them: anyone can type a number into the form, and staff can add a walk-in.
  back(l, sure = true) {
    const set = {};
    if (l.stage === LOST) { this.event(l, "system", "sys", "EduCRM", "Back in touch", { ts: Date.now() + 2 }); Object.assign(set, { stage: "Contacted", lost: null }); }
    if (l.stop && sure) { this.event(l, "system", "sys", "EduCRM", "Got in touch again, so you may reply", { ts: Date.now() + 3 }); set.stop = null; }
    return set;
  }
  // Every inbound message from every channel ends up here. A student is waiting from their first
  // unanswered message until someone replies.
  // `say` is what the office answers by itself, if anything. Whoever called this sends it with `machine`.
  receive(msg, { sim = false, pid = null, set = {}, note, to, night } = {}) {
    const now = Date.now(), written = ["whatsapp", "sms", "email", "chat"].includes(msg.channel), stop = written && stopWord(msg.text, msg.channel), start = written && startWord(msg.text, msg.channel);
    let l = this.findLead(msg.from); const fresh = !l;
    l ||= this.newLead({ ...msg.from, name: (msg.from.name || UNNAMED).slice(0, 60), source: msg.channel, to, consent: { when: now, how: "Contacted us first on " + msg.channel } });
    const text = this.hide(l, msg.text), spoke = msg.meta?.duration > 0 && !msg.meta.missed; // a call that was picked up leaves nobody waiting
    // A form or the front desk gives the name that was typed, which may not be the student on file.
    this.event(l, msg.channel, "in", ["form", "walkin"].includes(msg.channel) ? redact(msg.from.name) : l.name, text, { sim, pid });
    if (stop) {
      const first = !l.stop; first ? this.halt(l, l.name, "Wrote STOP. Nobody can contact them now") : this.change(l, { touched: now });
      if (first) this.log({ name: "A student", role: "student" }, "Withdrew consent to be contacted", "student:" + l.id, `Wrote STOP on ${msg.channel}`);
      this.touch(l);
      return { l, fresh, say: first && REPLIES.stop[stop] };
    }
    const again = start && l.stop; if (again) this.log({ name: "A student", role: "student" }, "Agreed to be contacted again", "student:" + l.id, `Wrote START on ${msg.channel}`);
    if (!fresh && note) this.event(l, "system", "sys", "EduCRM", note, { ts: now + 1 });
    set = { ...set, ...this.back(l, !["form", "walkin"].includes(msg.channel)) };
    this.change(l, { touched: now, wch: msg.channel, ...(spoke ? { unread: 0, wait: null, ask: null, ...(l.stage === "New" && !fresh && { stage: "Contacted" }) } : { unread: l.unread + 1, wait: l.wait || now, ask: this.veil(text.slice(0, 160)) }), ...(fresh ? set : { ...set, ...(pid && { guest: 1 }), consent: l.consent }) });
    this.touch(l);
    if (l.stage === "New" && this.rules.first?.on) this.ctx.waitUntil(this.soon(l.wait + this.rules.first.after * MIN));
    if (fresh) this.push((a) => a.role && sees(a.role, a.user, l), () => ({ t: "fresh", id: l.id, name: l.name, course: l.course, owner: this.user(l.owner)?.name, source: msg.channel }));
    return { l, fresh, say: again ? REPLIES.start[start] : !ROBOT.test(msg.from.email || "") && this.away(l, msg.channel, night) };
  }
  // Nobody is at the desk, and nobody has told this student so in the last twelve hours.
  get auto() { return this.meta("auto") !== "0"; }
  away(l, ch, night) {
    return this.auto && !l.stop && WRITTEN.includes(ch) && (night || !this.staffed) && !this.one("SELECT 1 FROM events WHERE lead=? AND ts>? AND who=? AND dir='out' LIMIT 1", l.id, Date.now() - QUIET, MACHINE) && REPLIES.closed[tongue(l.lang)];
  }
  // Sends what the office answers by itself. The student still counts as waiting, because no person has answered yet.
  async machine(l, ch, text, { sim = false, pid = null } = {}) {
    if (!text) return; let real = ch === "chat";
    if (!sim && !real) try { real = await this.deliver(l, ch, text); } catch { return; } // a person answers later anyway
    l = this.one("SELECT * FROM leads WHERE id=? AND erased=0", l.id); if (!l) return; // it may have changed while the message was on its way
    this.event(l, ch, "out", MACHINE, text, { sim: !real, pid }); this.posted(real, l);
    this.change(l, {}); this.touch(l);
  }
  // Remembers WhatsApp's number for the message that was just written to the timeline.
  posted(mid, l) { const e = this.news.at(-1); if (typeof mid === "string" && e?.lead === l.id && !this.one("SELECT 1 FROM sent WHERE mid=?", mid)) this.insert("sent", { mid, lead: l.id, ts: e.ts, id: e.id }); }
  // What became of messages: delivered, read, or not delivered. It only ever moves forward.
  seen_(lead, list, st) {
    const ids = list.filter((e) => this.all("UPDATE events SET st=? WHERE lead=? AND ts=? AND id=? AND COALESCE(st,0)<3 AND COALESCE(st,0)!=? RETURNING id", st, lead, e.ts, e.id, st).length).map((e) => e.id);
    if (ids.length) this.push((a) => a.role && a.open === lead, { t: "seen", id: lead, ids, st });
  }

  // Real providers call this. Off until the secrets are set; each call must carry a valid signature.
  async hook(channel, ctx) {
    const env = this.env, id = this.meta("id"), h = ctx.request.headers;
    if (channel === "whatsapp" && this.real.whatsapp) {
      if (ctx.request.method === "GET") {
        const answer = providers.handshake(env, ctx.url.searchParams);
        if (answer === null) throw new Refuse(403, "Wrong verify token.");
        return new Response(answer, { headers: { "content-type": "text/plain" } });
      }
      const raw = await ctx.request.text();
      if (!providers.signedByMeta(env, raw, h.get("x-hub-signature-256"))) this.forged(channel, ctx.ip);
      let list, reports; try { const b = JSON.parse(raw); list = providers.whatsappMessages(b); reports = providers.whatsappReports(b); } catch { throw new Refuse(400, "Unreadable message."); }
      for (const m of list) if (this.once(m.id)) { const { l, say } = this.receive(normalise("whatsapp", m.payload), { set: { wa: Date.now() } }); await this.machine(l, "whatsapp", say); }
      for (const r of reports) { const e = this.one("SELECT * FROM sent WHERE mid=?", r.id); if (e) this.seen_(e.lead, [e], r.st); }
      return;
    }
    if (!env.WEBHOOK_SECRET) throw new Refuse(404, "Webhooks are switched off.");
    const raw = await ctx.request.text();
    if (!providers.signedByUs(env, id, raw, h.get("x-signature"))) this.forged(channel, ctx.ip);
    let msg, p; try { p = JSON.parse(raw); msg = normalise(channel, p); } catch { throw new Refuse(400, "Unreadable message."); }
    if (!p.id || this.once(channel + p.id)) {
      const t = this.tester, to = channel === "email" && t && Date.now() - t.ts < 5 * MIN && this.user(t.id)?.role === "counsellor" ? t.id : undefined;
      const { l, say } = this.receive(msg, { set: channel === "email" ? { em: 2 } : {}, to }); // 2: they really wrote from this address
      if (channel === "email") this.mailed = { id: l.id, ts: Date.now() };
      await this.machine(l, channel, say);
    }
  }
  // A message whose signature does not fit is dropped before anyone reads it. The log says so, but a flood of them cannot fill it.
  refusedMessage(channel) {
    this.meta("blocked", this.blocked + 1); this.meta("refused", this.refused + 1);
    this.push((a) => !!a.role, { t: "refused", ch: channel, ts: Date.now() });
    this.log({ name: "Outside sender" }, "Blocked: a forged message", "", `${channel}: the signature did not match, so nothing was read or saved`, "warn");
  }
  forged(channel, ip) {
    try { this.limit("forged" + ip, 20, 5 * MIN); this.refusedMessage(channel); } catch { /* enough of these are in the log */ }
    throw new Refuse(401, "Bad signature.");
  }
  get refused() { return Number(this.meta("refused") || 0); }
  // Providers repeat a message until it is acknowledged, so each one is taken once.
  once(id) {
    if (this.one("SELECT 1 FROM inbox WHERE id=?", id)) return false;
    this.run("DELETE FROM inbox WHERE ts<?", Date.now() - 7 * DAY);
    this.insert("inbox", { id, ts: Date.now() });
    return true;
  }
  // Each office stops at the free daily allowance, and one person cannot use it all up in a few minutes.
  askable(me, id) {
    if (!this.ai) return { off: "none" };
    if ((this.use.ai || 0) >= (this.demo ? FREE / 10 : FREE)) return { off: "used" };
    this.limit("ai" + me.id, 40, 10 * MIN);
    if (this.view.get(me.session) !== id) this.opens(me, id);
  }
  async model(ask) {
    try {
      const r = await think(this.env, ask);
      this.use.ai = (this.use.ai || 0) + r.units; this.meta("use", JSON.stringify(this.use));
      return r.text;
    } catch (e) { console.error("The AI did not answer.", e.message); if (/remotely/.test(e.message)) this.aiOff = true; return ""; }
  }
  get ai() { return ready(this.env) && !this.aiOff; }
  get real() { return providers.live(this.env, this.meta("id")); }
  // Sends for real where the channel is connected and the student really used it. Returns false when it is only simulated. A ready
  // message (`tpl`) may also go to a student who agreed to be contacted but never wrote on WhatsApp, though never from a demo office.
  async deliver(l, ch, text, who = "", tpl, link) {
    const agreed = tpl && !this.demo && JSON.parse(l.consent).when && JSON.parse(l.consent).how !== "Sample record";
    if (ch === "whatsapp" && this.real.whatsapp && (l.wa || agreed)) {
      if (!tpl && Date.now() - l.wa > providers.WHATSAPP_WINDOW) throw new Refuse(400, "WhatsApp only allows a free reply within 24 hours of the student’s last message. Choose a ready message, or use SMS, email or a call.");
      const mid = await providers.sendWhatsApp(this.env, this.open(l.phone_enc), text, tpl && { name: tpl, blanks: blanks(tpl, l, who, link) });
      if (!mid) throw new Refuse(502, "WhatsApp did not accept this message. It was not sent.");
      return mid;
    }
    // A college's own office never marks a message as sent when WhatsApp would not take it.
    if (ch === "whatsapp" && this.real.whatsapp && !this.demo && !tpl) throw new Refuse(400, "They have not written to us on WhatsApp yet, so it takes only a ready message. You can also use SMS, email or a call.");
    if (ch === "email" && this.real.email && l.em && l.email_enc) {
      const main = this.env.LIVE_OFFICE === this.meta("id");
      if (!main && l.em !== 2) return false; // a demo office only ever answers people who wrote to it, so it cannot mail a stranger
      if (!main && this.one("SELECT COUNT(*) n FROM events WHERE ch='email' AND dir='out' AND sim=0 AND ts>?", Date.now() - DAY).n >= 20) throw new Refuse(429, "This demo office has sent its 20 real emails for today.");
      if (!(await providers.sendEmail(this.env, this.meta("id"), this.open(l.email_enc), this.subject(l), `${text}\n\n${who && who + "\n"}Admissions`))) throw new Refuse(502, "The email could not be sent. Please try again.");
      return true;
    }
    return ch === "chat" || ch === "note";
  }

  // Answers under the student's own subject, so that both sides keep one conversation.
  subject(l) {
    const last = this.said("SELECT text FROM events WHERE lead=? AND ch='email' AND dir='in' ORDER BY ts DESC, id DESC LIMIT 1", l.id)[0]?.text || "", line = last.includes("\n") ? last.split("\n")[0].trim().slice(0, 120) : "";
    return !line || /hidden\]/.test(line) ? "Your admission enquiry" : /^re:/i.test(line) ? line : "Re: " + line;
  }

  // ---------- identity: device + network + person ----------
  get demo() { return this.env.DEMO !== "off"; }
  // A college lists its networks in OFFICE_NETS, where only IT can change them. A demo office uses the network it was opened on.
  get fixedNets() { return (this.env.OFFICE_NETS || "").split(/[\s,]+/).filter(Boolean); }
  get nets() { return this.fixedNets.length ? this.fixedNets : JSON.parse(this.meta("nets")); }
  onNetwork(ctx) { return within(ctx.ip, this.nets) && ctx.request.headers.get("x-demo-outside") !== "1"; }
  async verify(device, text, sig) {
    try {
      const k = await crypto.subtle.importKey("jwk", JSON.parse(device.pubkey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, Buffer.from(sig, "base64url"), new TextEncoder().encode(text));
    } catch { return false; }
  }

  async auth(method, path, raw, ctx) {
    const h = ctx.request.headers, t = h.get("authorization")?.replace("Bearer ", "") || "", ts = Number(h.get("x-ts")), sig = h.get("x-sig") || "", now = Date.now();
    const s = this.one("SELECT * FROM sessions WHERE hash=? AND exp>?", sha(t), now);
    if (!s) throw new Refuse(401, "Please sign in again.");
    const user = this.user(s.user), device = this.one("SELECT * FROM devices WHERE id=?", s.device), me = { ...user, device: device?.label, session: s.hash, deviceId: s.device };
    if (device?.status !== "approved") throw new Refuse(403, "This device is no longer registered.", { gate: "device" });
    // Each request is signed by a key that the browser never gives out, so a stolen login is useless elsewhere.
    if (!(now - ts < FRESH && ts - now < AHEAD)) throw new Refuse(401, "Request signature refused.", { now });
    // What was signed is remembered, not the signature: one signature can be written in many ways.
    const text = `${method} ${path} ${ts} ${sha(raw)}`, once = s.hash + " " + text, again = () => this.seen.has(once) && this.suspect(me, "The same signed request came twice", "warn");
    again();
    if (!(await this.verify(device, text, sig))) this.suspect(me, "The request was not signed by this device", "high");
    again();
    for (const [k, v] of this.seen) if (now - v > FRESH + AHEAD) this.seen.delete(k);
    this.seen.set(once, now);
    if (!this.onNetwork(ctx)) {
      this.log(me, "Blocked: outside the office network", "", ctx.ip, "high");
      this.signOut(user.id, (h) => h === s.hash);
      throw new Refuse(403, "You are not on the office network.", { gate: "network" });
    }
    if (user.locked) throw new Refuse(423, user.lock_reason, { gate: "locked" });
    if (this.shut_(user)) {
      this.signOut(user.id, () => true);
      throw new Refuse(403, this.shut_(user), { gate: "network" });
    }
    return me;
  }

  // A working login with a wrong or repeated signature means that somebody copied it. Logged once a minute, so it cannot flood the log.
  suspect(me, how, level) {
    const now = Date.now(), key = me.session + level;
    if (now - (this.warned.get(key) || 0) > MIN) { this.warned.set(key, now); this.log(me, "Blocked: a copied login was used", "", how, level); }
    throw new Refuse(401, "Request signature refused.");
  }
  // Ends the logins that fit the test, and closes their screens.
  signOut(user, test) {
    for (const { hash } of this.all("SELECT hash FROM sessions WHERE user=?", user)) if (test(hash)) this.run("DELETE FROM sessions WHERE hash=?", hash);
    for (const ws of this.ctx.getWebSockets("u:" + user)) if (test(ws.deserializeAttachment()?.session)) this.hangUp(ws);
  }
  hangUp(ws) { this.send(ws, { t: "out" }); ws.close(4001, "Signed out"); }
  checkPin(pin) {
    if (!/^\d{6}$/.test(String(pin))) throw new Refuse(400, "A PIN needs 6 digits.");
    // One digit six times, two or three digits over and over, or counting up or down: what everybody tries first.
    const steps = [...String(pin)].slice(1).map((d, i) => d - String(pin)[i]);
    if (/^(\d{1,3})\1+$/.test(String(pin)) || steps.every((x) => x === 1) || steps.every((x) => x === -1)) throw new Refuse(400, "This PIN is one of the first that people try. Choose another one.");
    if (!this.demo && String(pin) === DEMO_PIN) throw new Refuse(400, "Everyone knows this PIN. Choose another one.");
  }
  // A new PIN also ends every other login of that person.
  newPin(id, pin, keep) {
    this.checkPin(pin);
    this.run("UPDATE users SET pin=?, fails=0 WHERE id=?", this.pinHash(id, String(pin)), id);
    this.signOut(id, (h) => h !== keep);
  }
  lock(me, action, target, detail) {
    this.log(me, action, target, detail, "high");
    if (me.role !== "manager") this.bar(me.id, action); // managers are blocked and logged; nobody else could unlock them
  }
  bar(id, reason) {
    this.run("UPDATE users SET locked=1, lock_reason=? WHERE id=?", reason, id);
    this.push((a) => a.user === id, { t: "locked", reason });
    this.shut(id, true);
    this.tellStaff(id);
    this.presence(id, false);
  }
  free(id) {
    this.run("UPDATE users SET locked=0, lock_reason=NULL WHERE id=?", id);
    this.shut(id, false);
    this.push((a) => a.user === id, { t: "unlocked" });
    this.tellStaff(id);
    this.presence(id, this.online(id));
  }

  myLead(me, id) {
    const l = this.one("SELECT * FROM leads WHERE id=?", String(id));
    if (!l) throw new Refuse(404, "Student not found.");
    if (me.role === "counsellor" && l.owner !== me.id) {
      this.log(me, "Blocked: opened a student assigned to someone else", "student:" + l.id, "", "high");
      throw new Refuse(403, "This student is assigned to another counsellor. Your manager has been told.");
    }
    return l;
  }
  need(me, ...roles) {
    if (!roles.includes(me.role)) { this.log(me, "Blocked: tried a " + roles[0] + " action", "", "", "high"); throw new Refuse(403, "Your role cannot do this."); }
  }
  // Opening a student, in full or as a summary, is checked and logged. How many different ones in the last minute?
  get hours() { return { days: EVERY_DAY, ...JSON.parse(this.meta("hours") || '{"on":false,"from":"09:00","to":"19:00"}') }; }
  get idleFor() { return Number(this.meta("away")) || AWAYS[2]; } // minutes until a screen that was left alone signs out
  get burst() { return Number(this.meta("burst")) || BURST_LIMIT; }
  // Outside office hours only the manager gets in. Times are Indian time.
  shut_(u) {
    const h = this.hours, at = new Date(Date.now() + 5.5 * HOUR), day = at.toISOString().slice(0, 10), now = at.toISOString().slice(11, 16), until = this.meta("until:" + u.id);
    if (until && day > until) return "Your access ended. Ask your manager if you still work here.";
    if (!h.on || u.role === "manager") return "";
    if (!h.days.includes(at.getUTCDay())) return "The office is closed today. Ask your manager if you need to get in.";
    return now < h.from || now >= h.to ? `The office is closed. Sign in between ${h.from} and ${h.to}, or ask your manager.` : "";
  }
  opens(me, id) {
    const now = Date.now(), n = new Set(this.lately.filter((r) => r.who === me.name && r.action === OPENED && now - r.ts < MIN).map((r) => r.target)).size;
    if (me.role !== "manager" && n >= this.burst) {
      this.lock(me, "Blocked: opened too many students too fast", "student:" + id, `${n} files in one minute`);
      throw new Refuse(423, "Too many student files opened too fast.", { gate: "locked" });
    }
    this.log(me, OPENED, "student:" + id);
    this.view.set(me.session, id);
  }
  // The only shape in which a student ever leaves the server, for any role. Staff know a student by name and
  // roll number: not one digit of the number or one letter of the email is sent, only whether there is one.
  // The student's last message is shown in the list only to their own counsellor.
  safe(l, own) {
    return { id: l.id, name: l.name, roll: l.roll || l.id.slice(0, 6).toUpperCase(), phone: l.phone_mask ? "Hidden" : "", email: l.email_mask ? "Hidden" : "", course: l.course, lang: l.lang, city: l.city, source: l.source, stage: l.stage, lost: l.lost, pin: Number(this.meta("pin:" + l.id)) || 0, plan: this.plan(l.id), owner: l.owner, why: l.why, due: l.due, created: l.created, touched: l.touched, since: l.since || l.touched, fee: l.fee || null, via: l.via || null, docs: l.docs ? JSON.parse(l.docs) : undefined, unread: l.unread, wait: l.wait, wch: l.wch, ask: own ? this.words(l.ask) : "", n: JSON.parse(l.n), chat: !!l.pid, guest: !!l.guest, stop: l.stop, consent: agreed(l), online: this.studentOnline(l.id, l.pid) };
  }
  // What to cover at the next follow-up. Each thing only points at a document, a worry or a message, so no words are kept twice.
  plan(id, list) { if (list) this.meta("plan:" + id, list.length ? JSON.stringify(list) : ""); return list || JSON.parse(this.meta("plan:" + id) || "[]"); }
  studentOnline(id, pid) { return this.ctx.getWebSockets("s:" + id).some((w) => w !== this.closing && w.deserializeAttachment()?.pid === pid); }

  // Everything a screen needs to start. After this, only changes are sent.
  // Reminders are kept for a day, the newest one for each counsellor. Whether a student has been answered since is read from the student.
  nudges() { const now = Date.now(); return JSON.parse(this.meta("nudges") || "[]").filter((n) => now - n.ts < DAY && this.user(n.to)); }
  state(u, device) {
    const c = u.role === "counsellor", boss = u.role === "manager";
    const leads = (c ? this.all("SELECT * FROM leads WHERE owner=? AND erased=0", u.id) : this.all("SELECT * FROM leads WHERE erased=0")).filter((l) => sees(u.role, u.id, l)).sort((a, b) => b.touched - a.touched);
    return {
      me: { id: u.id, name: u.name, role: u.role, device, before: this.guard.before(u.id), app: this.guard.linked(u.id) }, leads: leads.map((l) => this.safe(l, l.owner === u.id)),
      staff: this.staff().map((x) => (c ? { id: x.id, name: x.name, role: x.role } : this.staffRow(x))),
      nudges: this.nudges().filter((n) => !c || n.to === u.id), stages: STAGES, lost: LOST, reasons: REASONS, courses: COURSES, seats: this.seats, left: this.left(), saved: JSON.parse(this.meta("replies") || "null") || undefined, langs: LANGS, now: Date.now(), away: this.idleFor, demo: this.demo, real: this.real, mail: providers.mailbox(this.env, this.meta("id")), ai: this.ai,
      files: c ? [{ id: this.meta("bait"), name: "Student numbers backup", note: "Full list, 2026" }] : [],
      ...(boss && {
        ...this.recentLog(), auditTotal: this.tail?.seq || this.one("SELECT MAX(seq) n FROM audit").n,
        devices: this.devices(), nets: this.nets, controls: { hours: this.hours, burst: this.burst, keep: this.guard.keep }, reviewed: Number(this.meta("reviewed")) || 0, edits: this.edits().length, breach: this.guard.breach, two: this.demo, box: this.env.WHERE === "box", blocked: this.blocked, use: this.use, hire: this.hireDue(), trap: JSON.parse(this.meta("sprung") || "null"),
      }),
    };
  }

  async route(method, path, b, raw, ctx) {
    const now = Date.now(), str = (v, n = 200) => String(v ?? "").trim().slice(0, n);

    // ----- open to anyone: the enquiry page and the door -----
    if (method === "GET" && path === "/public") return { courses: COURSES, langs: LANGS, mail: providers.mailbox(this.env, this.meta("id")) };
    if (method === "POST" && path === "/enquire") {
      this.limit("enq" + ctx.ip, 30, 5 * MIN); // a whole admissions fair may share one Wi-Fi
      if (this.demo && this.one("SELECT COUNT(*) n FROM leads").n > 2000) throw new Refuse(429, "This demo office is full.");
      const phone = cleanPhone(b.phone), email = str(b.email, 120).toLowerCase();
      if (!str(b.name)) throw new Refuse(400, "Please enter your name.");
      this.checkContact(phone, email, b.consent);
      const from = { name: str(b.name, 60), phone, email, course: COURSES.includes(b.course) ? b.course : "Not decided", lang: LANGS.includes(b.lang) ? b.lang : "English", city: redact(str(b.city, 40)), via: Object.hasOwn(PLACES, str(b.from, 12)) ? str(b.from, 12) : null };
      // Never tell a visitor that a number is already known, and never show them the earlier chat:
      // each enquiry gets its own chat, and only sees what was said in it.
      const portal = token(), pid = sha(portal), question = str(b.question, 500);
      const { l, fresh, say } = this.receive({ channel: "form", from, text: question || FORM_ONLY }, {
        pid, note: "New enquiry with a number or email we already have. Check it is the same student",
        set: { pid, ...(email && { em: 1 }), consent: JSON.stringify({ when: now, how: "Ticked the box on the enquiry form", purpose: "Admission counselling only", words: agreedTo(b.words), ...(b.minor === true && { minor: 1 }) }) },
      });
      this.insert("portals", { hash: pid, lead: l.id, name: redact(from.name), course: from.course, first: fresh ? 1 : 0, gave: JSON.stringify({ phone: maskPhone(phone), email: maskEmail(email), lang: from.lang, city: from.city }), stop: null, created: now });
      this.log({ name: "A student", role: "student" }, fresh ? "New enquiry" : "Repeat enquiry joined to the same student", "student:" + l.id, fresh ? l.why : "", "info");
      await this.machine(l, "chat", say, { pid });
      return { portal };
    }
    if (path.startsWith("/me")) return this.student(method, path, b, ctx);
    if (method === "POST" && (path === "/desk" || path === "/desk/open" || path === "/desk/enter" || path === "/desk/parent")) {
      // The student's half of the front desk: their own phone, holding the code from the counsellor's screen.
      this.limit("desk" + ctx.ip, 120, 5 * MIN);
      const d = this.one("SELECT * FROM desk WHERE hash=? AND exp>?", sha(str(b.code) || "-"), now), l = d && this.one("SELECT * FROM leads WHERE id=? AND erased=0", d.lead);
      if (!l || l.stop) throw new Refuse(404, "This code has been used or is too old. Please ask at the desk for a new one.");
      if (d.who === "parent:") {
        // A parent, on their own phone. They read what they agree to, say who they are, and the college may write from then on.
        if (path === "/desk/open") return { name: l.name.split(" ")[0], course: l.course, lang: l.lang, parent: true };
        const name = str(b.name, 60), rel = ["mother", "father", "guardian"].includes(b.rel) ? b.rel : "";
        if (path !== "/desk/parent" || !NAME.test(name) || !rel || b.adult !== true) throw new Refuse(400, "Please type your full name, say who you are, and tick the box.");
        this.run("DELETE FROM desk WHERE hash=?", d.hash);
        this.event(l, "system", "sys", "EduCRM", `Their ${rel} agreed, so you may write and call now`);
        this.change(l, { consent: JSON.stringify({ ...JSON.parse(l.consent), parent: { rel, when: now, who: this.seal(name) } }) });
        this.log({ name: "A parent", role: "parent" }, "Agreed for a student under 18", "student:" + l.id, `Their ${rel}`);
        this.push((a) => a.student === l.id, { t: "you" }); this.touch(l); return;
      }
      if (path === "/desk/parent") throw new Refuse(404, "This code is for something else.");
      const link = d.who.startsWith("link:"); // sent to their own phone or mailbox, so it opens their page and nothing has to be typed
      if (path === "/desk/open") return { name: l.name.split(" ")[0], course: l.course, lang: l.lang, ...(link && { link }) };
      if (link !== (path === "/desk/enter")) throw new Refuse(404, "This code is for something else.");
      if (link) return { portal: this.papers.enter(l, d.hash, ctx.request.headers.get("x-portal")) };
      const phone = cleanPhone(b.phone), email = str(b.email, 120).toLowerCase();
      this.checkContact(phone, email, b.consent);
      this.run("DELETE FROM desk WHERE hash=?", d.hash);
      return { portal: this.ownNumber(l, d.who, phone, email, b.here === true, b.words) };
    }

    if (method === "GET" && path.startsWith("/door/")) {
      const d = this.one("SELECT * FROM devices WHERE id=?", path.slice(6));
      return { now, device: d?.status || "unknown", ...(d?.status === "pending" && { code: match4(d.id) }), founder: !!d?.founder && this.demo && !this.fixedNets.length, network: this.onNetwork(ctx), // Only a demo office says who works here, so that visitors can try each role.
        ...(d?.status === "approved" && this.demo ? { staff: this.staff().sort((a, b) => RANK.indexOf(a.role) - RANK.indexOf(b.role)).map((u) => ({ id: u.id, name: u.name, username: handle(u.name), role: u.role, locked: u.locked })), pin: DEMO_PIN } : { staff: [], pin: "" }) };
    }
    if (method === "POST" && path === "/device") {
      this.limit("dev" + ctx.ip, 20, 5 * MIN);
      const k = b.pubkey || {};
      if (k.kty !== "EC" || k.crv !== "P-256" || !k.x || !k.y) throw new Refuse(400, "Bad device key.");
      const founder = !!b.boot && this.meta("boot") === sha(str(b.boot));
      if (founder) this.meta("boot", "used");
      const id = uid(), label = str(b.label, 40) || "Unknown device";
      this.insert("devices", { id, label, pubkey: JSON.stringify({ kty: k.kty, crv: k.crv, x: String(k.x), y: String(k.y) }), status: founder ? "approved" : "pending", founder: founder ? 1 : 0, net: ctx.ip, created: now });
      this.log({ name: "Unregistered device", device: label }, founder ? "First office device registered" : "Blocked: unregistered device tried to get in", label, this.onNetwork(ctx) ? "On the office network" : "Outside the office network", founder ? "info" : "high");
      this.tellDevices();
      return { id };
    }
    if (method === "POST" && path === "/challenge") {
      this.limit("ch" + ctx.ip, 300, MIN); // everyone signs in at nine; wrong PINs are limited per person
      this.run("DELETE FROM challenges WHERE exp<?", now);
      const nonce = token();
      this.insert("challenges", { nonce, exp: now + 2 * MIN });
      return { nonce };
    }
    if (method === "POST" && (path === "/login" || path === "/relocate")) {
      const c = this.one("SELECT * FROM challenges WHERE nonce=? AND exp>?", str(b.nonce), now);
      this.run("DELETE FROM challenges WHERE nonce=?", str(b.nonce));
      const d = this.one("SELECT * FROM devices WHERE id=?", str(b.device));
      if (!c || !d || d.status !== "approved" || !(await this.verify(d, `${path} ${this.meta("id")} ${b.nonce} ${b.user || ""}`, str(b.sig)))) throw new Refuse(403, "This device is not registered with the office.", { gate: "device" });
      if (path === "/relocate") {
        if (!d.founder || !this.demo || this.fixedNets.length) throw new Refuse(403, "The office networks are fixed. Only IT can change them.");
        this.meta("nets", JSON.stringify([ctx.ip]));
        this.log({ name: "First office device", device: d.label }, "Office network changed", ctx.ip, "Demo offices only", "high");
        return;
      }
      if (!this.onNetwork(ctx)) {
        this.log({ name: this.called(str(b.user))?.name || "Unknown", device: d.label }, "Blocked: outside the office network", "", ctx.request.headers.get("x-demo-outside") === "1" ? "Simulated home network" : ctx.ip, "high");
        throw new Refuse(403, "You are not on the office network.", { gate: "network" });
      }
      const u = this.called(str(b.user)), wrong = "Wrong username or PIN.";
      if (!u || u.role === "left") { this.log({ name: "Unknown", device: d.label }, "Wrong username", "", "", "warn"); throw new Refuse(403, wrong); }
      if (this.shut_(u)) {
        this.log({ ...u, device: d.label }, this.shut_(u).startsWith("Your access") ? "Blocked: access has ended" : "Blocked: outside office hours", "", "", "warn");
        throw new Refuse(403, this.shut_(u), { gate: "network" });
      }
      if (u.fails >= 5) throw new Refuse(403, "Too many wrong tries. Ask your manager to reset this account.");
      if (!this.demo && str(b.pin) === DEMO_PIN) throw new Refuse(403, "The demo PIN does not work here. Ask your manager for a new one.");
      if (!same(u.pin, this.pinHash(u.id, str(b.pin)))) {
        this.run("UPDATE users SET fails=fails+1 WHERE id=?", u.id);
        this.log({ ...u, device: d.label }, "Wrong PIN", "", `${u.fails + 1} of 5`, u.fails >= 2 ? "high" : "warn");
        this.tellStaff(u.id);
        throw new Refuse(403, wrong);
      }
      // Whoever linked an authenticator app types its code next. A wrong code counts like a wrong PIN.
      const app = this.guard.linked(u.id);
      if (app && !b.code) return { step: "app" };
      if (app && !this.guard.enters(u, str(b.code, 20), d.label)) { this.run("UPDATE users SET fails=fails+1 WHERE id=?", u.id); this.tellStaff(u.id); throw new Refuse(403, "That code does not match. Wait for the next one and try again."); }
      if (u.fails) this.run("UPDATE users SET fails=0 WHERE id=?", u.id);
      // Demo offices ask for two more things after the PIN: a manager's Allow and a one-time code from a phone.
      // Both phones are drawn on the sign-in screen. The server checks them, so skipping the screen does not help.
      if (this.demo && !app) {
        const key = `two:${d.id}:${u.id}`;
        const p = JSON.parse(this.meta(key) || "null");
        if (b.allow) {
          if (!p || p.exp < now) throw new Refuse(403, "That code has run out. Sign in again.");
          this.meta(key, JSON.stringify({ ...p, ok: true }));
          this.log({ ...u, device: d.label }, "Manager allowed the sign-in");
          return { ok: true };
        }
        if (!b.code) {
          const code = String(nodeCrypto.randomInt(1e6)).padStart(6, "0");
          this.meta(key, JSON.stringify({ code, exp: now + MIN, ok: u.role === "manager", tries: 0 }));
          return { step: "two", needsOk: u.role !== "manager", demoCode: code, seconds: 60 };
        }
        if (!p || p.exp < now || p.tries >= 3) throw new Refuse(403, "That code has run out. Sign in again.");
        if (!p.ok) throw new Refuse(403, "Your manager has not allowed this yet.");
        if (!same(p.code, str(b.code))) {
          this.meta(key, JSON.stringify({ ...p, tries: p.tries + 1 }));
          this.log({ ...u, device: d.label }, "Wrong sign-in code", "", `${p.tries + 1} of 3`, "warn");
          throw new Refuse(403, "Wrong code.");
        }
        this.meta(key, "");
      }
      const t = token();
      this.run("DELETE FROM sessions WHERE exp<?", now);
      this.insert("sessions", { hash: sha(t), user: u.id, device: d.id, net: ctx.ip, exp: now + SESSION_LIFE });
      this.meta("seen:" + d.id, now);
      this.guard.came(u.id, d.label);
      if (u.role === "counsellor" && this.rules.first?.on) this.ctx.waitUntil(this.soon(now + 5 * SEC)); // somebody is here now, so a student who waits can move
      this.log({ ...u, device: d.label }, "Signed in");
      return { token: t, user: { id: u.id, name: u.name, role: u.role } };
    }

    // ----- everything below needs a registered device, the office network and a person -----
    const me = await this.auth(method, path, raw, ctx);

    if (method === "GET" && path === "/state") return this.state(me, me.device);
    if (method === "GET" && path === "/ice") return { ice: await providers.iceServers(this.env) };
    if (method === "POST" && path === "/ticket") {
      const t = token();
      this.run("DELETE FROM tickets WHERE exp<?", now);
      this.insert("tickets", { hash: sha(t), session: me.session, exp: now + 30 * SEC });
      return { ticket: t };
    }
    if (method === "POST" && path === "/logout") {
      this.signOut(me.id, (h) => h === me.session);
      this.log(me, "Signed out", "", b.idle ? "Away for too long" : "");
      return;
    }

    // ----- the traps -----
    if (path === "/export") {
      this.lock(me, "Blocked: tried to export the student list", "All students", "Nothing left the server");
      throw new Refuse(me.role === "manager" ? 403 : 423, "Bulk export is blocked for everyone. This attempt has been recorded.", me.role === "manager" ? {} : { gate: "locked" });
    }
    if (method === "POST" && path === "/incident") {
      const kinds = { print: "Blocked: tried to print student data", save: "Blocked: tried to save the page", screenshot: "Screenshot key pressed" };
      const where = /^[a-f0-9]{12}$/.test(b.where) ? "student:" + b.where : str(b.where, 60);
      if (Object.hasOwn(kinds, b.kind)) { this.lock(me, kinds[b.kind], where, ""); return; }
      this.limit("incident" + me.id, 20, 5 * MIN); // enough to notice, too few to flood the log
      if (b.kind === "copy") this.log(me, "Blocked: tried to copy student data", where, "", "warn");
      if (b.kind === "mark") {
        const times = this.recent("mark" + me.id, 10 * MIN); times.push(Date.now());
        if (times.length > 2) this.lock(me, "Blocked: kept taking their name off the screen", where, `${times.length} times`);
        else this.log(me, "Blocked: took their name off the screen", where, "It was put back at once", "high");
      }
      return;
    }
    if (method === "GET" && path.startsWith("/file/")) {
      // The only shared file is a trap. It holds nothing, and honest work never needs it.
      if (path.slice(6) !== this.meta("bait")) throw new Refuse(404, "Not found.");
      const trap = { who: me.name, ts: now };
      this.meta("sprung", JSON.stringify(trap));
      this.lock(me, "Blocked: opened the trap file", "Student numbers backup", "The file is fake and empty");
      this.push((a) => a.role === "manager", { t: "trap", trap });
      throw new Refuse(423, "Blocked: opened the trap file", { gate: "locked" });
    }

    const m = path.match(/^\/lead\/([a-f0-9]{12})(?:\/(\w+))?$/);
    if (m) return this.leadAction(method, me, m[1], m[2], b, str, ctx.url.origin);

    if (method === "POST" && path === "/walkin") {
      // Someone at the front desk gets a roll number at once. Their phone number is theirs to type.
      this.noNumbers(me, b);
      if (str(b.name).length < 2) throw new Refuse(400, "Please enter the student’s name.");
      this.limit("walk" + me.id, 30, 5 * MIN);
      const { l } = this.receive({ channel: "walkin", from: { name: str(b.name, 60), course: match(COURSES, b.course), lang: match(LANGS, b.lang) }, text: str(b.note, 500) || "Visited the front desk" }, { set: { consent: "{}" } });
      this.log(me, "Added a walk-in", "student:" + l.id);
      return { id: l.id, name: l.name, roll: l.roll, owner: this.user(l.owner)?.name, mine: me.role !== "counsellor" || l.owner === me.id, code: this.desk(l, me) };
    }
    if (method === "POST" && path === "/pin") {
      this.limit("pin" + me.id, 5, 5 * MIN);
      if (!same(this.user(me.id).pin, this.pinHash(me.id, str(b.old)))) { this.log(me, "Wrong PIN", "", "While changing it", "warn"); throw new Refuse(400, "The old PIN is wrong."); }
      this.newPin(me.id, b.pin, me.session);
      this.log(me, "Changed their PIN");
      return;
    }
    if (method === "POST" && path === "/app") return this.guard.link(me, str(b.code, 12).replace(/\D/g, ""));
    if (method === "POST" && path === "/app/off") { this.need(me, "manager"); const u = this.user(str(b.user)); if (!u) throw new Refuse(404, "Unknown person."); return this.guard.unlink(me, u); }
    if (method === "POST" && path === "/mail" && this.demo) {
      // Somebody is testing real email: look in the inbox now, and hand what arrives to them.
      if (!this.real.email) throw new Refuse(404, "Email is not connected.");
      this.limit("mail" + me.id, 40, 10 * MIN);
      const since = this.tester?.id === me.id && Date.now() - this.tester.ts < 5 * MIN ? this.tester.since : Date.now();
      this.tester = { id: me.id, ts: Date.now(), since };
      await providers.checkInbox(this.env, this.meta("id"));
      const got = this.mailed, l = got && got.ts >= since && this.one("SELECT * FROM leads WHERE id=? AND erased=0", got.id);
      return { lead: l && sees(me.role, me.id, l) ? l.id : null };
    }
    if (method === "POST" && path === "/simulate" && this.demo) {
      // Builds the exact payload a provider would post and sends it through the same gateway.
      const mine = this.all("SELECT * FROM leads WHERE erased=0 AND phone_ix!='' AND email_ix!='' AND stage!='Enrolled'" + (me.role === "counsellor" ? " AND owner=?" : ""), ...(me.role === "counsellor" ? [me.id] : []));
      const l = mine.find((x) => x.id === b.lead) || mine[Math.floor(Math.random() * mine.length)];
      if (!l) throw new Refuse(400, "No student to simulate.");
      if (!["whatsapp", "sms", "email", "call", "chat", "video"].includes(b.channel)) throw new Refuse(400, "Unknown channel.");
      const given = str(b.text, 500), said = this.said("SELECT text FROM events WHERE lead=? AND dir='in'", l.id).map((e) => e.text).join("\n"), unasked = INBOUND.filter((t) => !said.includes(t)), left = unasked.length ? unasked : INBOUND; // nobody asks the same thing twice
      const missed = b.channel === "call" && b.how === "missed", say = given ? { text: given } : { text: left[Math.floor(Math.random() * left.length)], ...(!said.includes(TRY[b.channel]?.text || "\0") && TRY[b.channel]) };
      // The sender signs what it sends, and the office works the signature out again before it reads a word.
      const signed = (body) => nodeCrypto.createHmac("sha256", this.key("try")).update(body).digest("hex");
      let body = JSON.stringify(providerPayload(b.channel, { phone: this.open(l.phone_enc), email: this.open(l.email_enc), name: l.name, ...say, missed })); const seal = signed(body);
      if (b.forge === true) body = body.replace(/\}$/, ',"changed":"on the way"}');
      if (!same(signed(body), seal)) { this.refusedMessage(b.channel); return { refused: 401, seal: seal.slice(0, 12), found: signed(body).slice(0, 12) }; }
      const got = this.receive(normalise(b.channel, JSON.parse(body)), { sim: true, night: b.how === "night" });
      await this.machine(got.l, b.channel, got.say, { sim: true });
      return { id: l.id, name: l.name, seal: seal.slice(0, 12), said: missed ? "" : say.text && b.channel !== "call" ? say.text : say.heard || "", answer: got.say || "" };
    }

    if (method === "GET" && path === "/channels") {
      // What came in and went out on each channel, how long people usually wait there, and the newest messages that passed through.
      // A counsellor's page covers their own students. No message text leaves.
      const own = me.role === "counsellor", files = new Map(this.all("SELECT id, name, roll FROM leads WHERE erased=0" + (own ? " AND owner=?" : ""), ...(own ? [me.id] : [])).map((l) => [l.id, l]));
      const count = Object.fromEntries(CHANNELS.map((c) => [c, { in: 0, out: 0, waits: [] }])), asked = new Map(), list = [];
      for (const e of this.all("SELECT lead, ts, id, ch, dir, who, sim FROM events WHERE dir!='sys' ORDER BY lead, ts, id")) {
        const c = count[e.ch]; if (!c || !files.has(e.lead)) continue; list.push(e);
        if (e.ts > now - 30 * DAY) c[e.dir]++;
        if (e.dir === "in") { if (WRITTEN.includes(e.ch) && !asked.has(e.lead)) asked.set(e.lead, e); }
        else if (e.who !== MACHINE) { const a = asked.get(e.lead); if (a) count[a.ch].waits.push(e.ts - a.ts); asked.delete(e.lead); }
      }
      const flow = list.sort((a, b) => b.ts - a.ts || b.id - a.id).slice(0, 14).map((e) => ({ ts: e.ts, id: e.id, ch: e.ch, dir: e.dir, sim: e.sim, ...(e.who === MACHINE && { auto: 1 }), lead: e.lead, name: files.get(e.lead).name, roll: files.get(e.lead).roll }));
      return { channels: Object.fromEntries(Object.entries(count).map(([k, { waits, ...c }]) => [k, { ...c, wait: waits.sort((a, b) => a - b)[Math.floor(waits.length / 2)] ?? null }])), flow, refused: this.refused, auto: this.auto, rules: this.rules, did: Object.fromEntries(Object.entries(this.marks).map(([k, v]) => [k, Object.keys(v).length])) };
    }
    if (method === "POST" && path === "/join") {
      // Two records of one student, who called from one number and wrote from another. Everything moves into the record that is kept.
      const keep = this.myLead(me, b.keep), other = this.myLead(me, b.other), call = (n) => n.trim().toLowerCase().split(/\s+/)[0], noName = (l) => l.name === UNNAMED;
      if (keep.id === other.id || keep.erased || other.erased) throw new Refuse(400, "Choose two records.");
      if (call(keep.name) !== call(other.name) && !noName(keep) && !noName(other)) throw new Refuse(400, "These are two different names. Join only the records of one student.");
      this.join(me, keep, other);
      return { id: keep.id };
    }

    // ----- team lead and manager -----
    if (method === "POST" && path === "/auto") {
      this.need(me, "lead", "manager");
      this.meta("auto", b.on === true ? 1 : 0);
      this.log(me, b.on === true ? "Switched the closed-office reply on" : "Switched the closed-office reply off");
      return { auto: this.auto };
    }
    if (method === "POST" && path === "/seats") {
      this.need(me, "manager");
      const set = {}; for (const c of COURSES) { const n = Math.floor(Number(b.seats?.[c])); if (n > 0 && n < 100000) set[c] = n; }
      this.meta("seats", JSON.stringify(set)); this.log(me, "Changed the number of seats", "", Object.entries(set).map(([c, n]) => `${c} ${n}`).join(", ") || "None set");
      this.push((a) => !!a.role, { t: "seats", seats: set, left: this.left(set) }); return { seats: set };
    }
    if (method === "POST" && path === "/replies") {
      // The replies counsellors bring up with one key. A team lead words them, everybody can use them.
      this.need(me, "lead", "manager");
      const list = (Array.isArray(b.list) ? b.list : []).slice(0, 30).map((x) => [str(x?.[0], 24).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, ""), str(x?.[1], 600)]).filter(([k, t]) => k && t);
      if (!list.length) throw new Refuse(400, "Keep at least one saved reply.");
      if (new Set(list.map(([k]) => k)).size < list.length) throw new Refuse(400, "Two saved replies have the same name.");
      if (list.some(([k, t]) => leaksContact(k) || leaksContact(t))) throw new Refuse(400, "A saved reply cannot hold a phone number or an email.");
      this.meta("replies", JSON.stringify(list)); this.log(me, "Changed the saved replies", "", list.map(([k]) => k).join(", "));
      this.push((a) => !!a.role, { t: "replies", saved: list }); return { saved: list };
    }
    if (method === "POST" && path === "/rules") {
      this.need(me, "lead", "manager");
      const old = this.rules, set = { since: old.since || now };
      for (const k of ["first", "chase", "visit"]) {
        const on = b[k]?.on === true, after = Number(b[k]?.after ?? CHOICES[k]?.[1]); if (CHOICES[k] && !CHOICES[k].includes(after)) throw new Refuse(400, "Choose one of the times.");
        set[k] = { on, ...(CHOICES[k] && { after }) }; if (on && !old[k]?.on) set.since = now;
      }
      this.meta("rules", JSON.stringify(set)); await this.daily();
      this.log(me, "Changed what the office does by itself", "", ["first", "chase", "visit"].map((k) => `${{ first: "Pass on", chase: "Friendly word", visit: "Visit reminder" }[k]} ${set[k].on ? "on" : "off"}`).join(", "));
      return { rules: set };
    }
    if (method === "POST" && path === "/rules/try" && this.demo) {
      // The same code that runs by itself, on one sample student, without waiting for the clock.
      this.need(me, "lead", "manager");
      const list = this.all("SELECT * FROM leads WHERE erased=0 AND stop IS NULL"), m = this.marks, kind = str(b.rule, 10);
      const l = kind === "first" ? list.filter((x) => x.stage === "New" && x.wait && !m.moved?.[x.id]).sort((x, y) => x.wait - y.wait)[0] : list.filter((x) => ["Contacted", "Counselling"].includes(x.stage) && !x.wait && (x.email_enc || x.phone_enc) && !m[kind === "visit" ? "visited" : "asked"]?.[x.id]).sort((x, y) => x.touched - y.touched)[0];
      if (!l || !["first", "chase", "visit"].includes(kind)) throw new Refuse(400, "No sample student fits this rule right now.");
      const done = kind === "first" ? this.passOn(l, true) : await this.nudge(l, kind === "visit" ? "visit" : "hello"); if (!done) throw new Refuse(400, "This one could not be reached. Try again.");
      return { id: l.id, name: l.name, ...done };
    }
    if (method === "POST" && path === "/assign") {
      this.need(me, "lead", "manager");
      const l = this.myLead(me, b.lead), u = this.user(str(b.to)), was = l.owner;
      if (u?.role !== "counsellor") throw new Refuse(400, "Choose a counsellor.");
      if (u.id === was) return;
      const before = this.user(was)?.name || "nobody";
      this.event(l, "system", "sys", me.name, `Moved from ${before} to ${u.name}`);
      this.trace(l, me.name, { owner: u.id });
      this.change(l, { owner: u.id, why: `moved by ${me.name}` });
      this.log(me, "Reassigned a student", "student:" + l.id, `${before} to ${u.name}`);
      this.touch(l, { was });
      this.push((a) => a.user === u.id, { t: "moved", id: l.id, name: l.name, by: me.name });
      return;
    }

    // A lead or a manager reminds counsellors about students who are waiting. Each counsellor gets one reminder with only their own students on it.
    if (method === "POST" && path === "/nudge") {
      this.need(me, "lead", "manager");
      const ids = [...new Set(Array.isArray(b.ids) ? b.ids.slice(0, 200).map(String) : [])], note = redact(str(b.note, 140)), by = new Map(), kept = this.nudges();
      for (const id of ids) { const l = this.myLead(me, id); if (l.wait && l.owner) by.set(l.owner, [...(by.get(l.owner) || []), l.id]); }
      if (!by.size) throw new Refuse(400, "None of these students is waiting any more.");
      const ready = [...by].filter(([to]) => !kept.some((n) => n.to === to && now - n.ts < NUDGE_AGAIN));
      if (!ready.length) throw new Refuse(429, `${this.user([...by.keys()][0]).name.split(" ")[0]} was nudged a moment ago. Give them five minutes.`);
      const news = ready.map(([to, list]) => ({ to, by: me.name, ts: now, ids: list, note }));
      this.meta("nudges", JSON.stringify([...kept.filter((n) => !by.has(n.to) || !ready.some(([to]) => to === n.to)), ...news]));
      for (const n of news) {
        this.log(me, "Nudged a counsellor", this.user(n.to).name, `${n.ids.length} ${n.ids.length === 1 ? "student" : "students"} waiting`);
        this.push((a) => a.user === n.to || this.bosses(a), { t: "nudge", n });
      }
      return { sent: news.map((n) => ({ to: n.to, n: n.ids.length })) };
    }
    if (method === "POST" && path === "/nudge/ok") {
      const list = this.nudges(), n = list.find((x) => x.to === me.id); if (!n || n.ok) return;
      n.ok = now; this.meta("nudges", JSON.stringify(list)); this.push((a) => a.user === n.to || this.bosses(a), { t: "nudge", n }); return;
    }
    if (method === "POST" && path === "/import") {
      // The way in. There is no way out: numbers are encrypted and masked as they arrive.
      this.need(me, "lead", "manager");
      if (b.consent !== true) throw new Refuse(400, "Please confirm that these students agreed to be contacted.");
      const rows = Array.isArray(b.rows) ? b.rows.slice(0, 100) : [], done = { added: 0, known: 0, bad: 0 }, fresh = [];
      if (this.demo && this.one("SELECT COUNT(*) n FROM leads").n + rows.length > 2000) throw new Refuse(429, "This demo office is full. It holds 2,000 students.");
      for (const r of rows) {
        const phone = cleanPhone(r?.phone), email = str(r?.email, 120).toLowerCase(), name = str(r?.name, 60);
        if (!name || !/^\d{11,15}$/.test(phone)) { done.bad++; continue; }
        if (this.findLead({ phone, email })) { done.known++; continue; }
        const l = this.newLead({ name, phone, email: EMAIL.test(email) ? email : "", course: match(COURSES, r.course), lang: match(LANGS, r.lang), city: redact(str(r.city, 40)), source: "import", due: now + (1 + (done.added % 5)) * DAY, consent: { when: now, how: "On the college’s own list", purpose: "Admission counselling only" } });
        this.event(l, "system", "sys", me.name, "Brought in from the old list");
        this.change(l, {}); fresh.push(l); done.added++;
      }
      this.log(me, "Brought in an old list", "", `${done.added} added, ${done.known} already here, ${done.bad} without a usable number`);
      this.touchAll(fresh);
      return done;
    }

    // ----- manager only -----
    if (method === "POST" && path === "/staff") {
      this.need(me, "manager");
      const name = str(b.name, 40), role = RANK.includes(b.role) ? b.role : "counsellor", all = this.staff();
      if (!NAME.test(name)) throw new Refuse(400, "Please enter the person’s name.");
      if (this.all("SELECT name FROM users").some((u) => handle(u.name) === handle(name))) throw new Refuse(400, "Someone with this name is already on the list. Add an initial.");
      if (all.length >= 500) throw new Refuse(400, "This office is full.");
      const id = uid(), some = (list, v) => JSON.stringify(role === "counsellor" ? list.filter((x) => Array.isArray(v) && v.includes(x)) : []);
      this.checkPin(b.pin);
      this.insert("users", { id, name, role, langs: some(LANGS, b.langs), focus: some(COURSES, b.focus), pin: this.pinHash(id, String(b.pin)), fails: 0, locked: 0 });
      this.log(me, "Added a person", name, { counsellor: "Counsellor", lead: "Team lead", manager: "Manager" }[role]);
      this.tellStaff(id);
      return { id, name };
    }
    if (method === "POST" && path === "/leave") {
      // Someone leaves the college: their account closes at once and their students are shared out.
      this.need(me, "manager");
      const u = this.user(str(b.user));
      if (!u || u.role === "left") throw new Refuse(404, "Unknown person.");
      if (u.id === me.id) throw new Refuse(400, "You cannot close your own account.");
      const theirs = this.all("SELECT * FROM leads WHERE owner=? AND erased=0", u.id);
      this.run("UPDATE users SET role='left', locked=1, lock_reason='This account is closed' WHERE id=?", u.id);
      this.run("DELETE FROM sessions WHERE user=?", u.id);
      for (const ws of this.ctx.getWebSockets("u:" + u.id)) { this.send(ws, { t: "locked", reason: "This account is closed" }); ws.close(4001, "Account closed"); }
      for (const l of theirs) {
        const a = this.allocate(l, false), to = this.user(a.owner)?.name || "nobody yet";
        this.event(l, "system", "sys", me.name, `Moved from ${u.name} to ${to}`);
        this.trace(l, me.name, { owner: a.owner });
        this.change(l, { owner: a.owner, why: a.why });
      }
      this.log(me, "Closed an account", u.name, `${theirs.length} student${theirs.length === 1 ? "" : "s"} shared out`);
      this.touchAll(theirs);
      this.push(this.bosses, { t: "left", id: u.id });
      return { moved: theirs.length };
    }
    if (method === "POST" && path === "/lock") {
      // One person, or every screen in the office with one press.
      this.need(me, "manager");
      const all = b.everyone === true, who = (all ? this.staff() : [this.user(str(b.user))]).filter((u) => u && !u.locked && ["counsellor", "lead"].includes(u.role));
      if (!who.length && !all) throw new Refuse(400, "This account cannot be locked.");
      for (const u of who) this.bar(u.id, all ? OFFICE_LOCK : "Your manager locked this account");
      this.log(me, all ? "Locked every screen" : "Locked an account", all ? "" : who[0].name, all ? `${who.length} people` : "");
      return { locked: who.length };
    }
    if (method === "POST" && path === "/unlock" && b.everyone === true) {
      // Opens the office again. Someone who was locked for an attempt of their own stays locked.
      this.need(me, "manager");
      const who = this.staff().filter((u) => u.locked && u.lock_reason === OFFICE_LOCK);
      for (const u of who) this.free(u.id);
      this.log(me, "Opened the office again", "", `${who.length} people`);
      return { opened: who.length };
    }
    if (method === "POST" && path === "/unlock") {
      this.need(me, "manager");
      const u = this.user(str(b.user));
      if (!u || u.role === "left") throw new Refuse(404, "Unknown person.");
      if (b.pin) { this.newPin(u.id, b.pin, me.session); this.log(me, "Gave a new PIN", u.name); return this.tellStaff(u.id); }
      this.log(me, "Unlocked an account", u.name, u.lock_reason || "");
      if (u.fails) this.run("UPDATE users SET fails=0 WHERE id=?", u.id);
      this.free(u.id);
      return;
    }
    if (method === "POST" && path === "/devices/name") {
      this.need(me, "manager");
      const d = this.one("SELECT * FROM devices WHERE id=?", str(b.id)), label = redact(str(b.label, 40));
      if (!d || label.length < 2) throw new Refuse(400, "Give the device a name.");
      this.run("UPDATE devices SET label=? WHERE id=?", label, d.id);
      this.log(me, "Renamed a device", label, `Was ${d.label}`);
      this.tellDevices();
      return;
    }
    if (method === "POST" && path === "/until") {
      // Somebody who helps for a season gets in up to and including one day. No day: until the manager closes the account.
      this.need(me, "manager");
      const u = this.user(str(b.user)), day = str(b.day, 10);
      if (!u || u.role === "left") throw new Refuse(404, "Unknown person.");
      if (u.id === me.id) throw new Refuse(400, "You cannot end your own access.");
      if (day && (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day)))) throw new Refuse(400, "Choose a day.");
      this.meta("until:" + u.id, day);
      if (this.shut_(u)) this.signOut(u.id, () => true);
      this.log(me, day ? "Gave access until a day" : "Took the end date off an account", u.name, day); this.tellStaff(u.id);
      return { until: day };
    }
    // The office's board: notices for everybody, what each counsellor aims for this month, and each person's own to-do list.
    if (path === "/board") {
      const all = JSON.parse(this.meta("board") || '{"notices":[],"targets":{},"todo":{}}'), mine = () => ({ notices: all.notices, targets: me.role === "counsellor" ? { [me.id]: all.targets[me.id] } : all.targets, todo: all.todo[me.id] || [] });
      if (method === "GET") return mine();
      const what = str(b.do, 12), text = str(b.text, 240);
      if (["notice", "todo"].includes(what)) { if (redact(text) !== text) throw new Refuse(400, "Leave out phone numbers and emails. Use the student’s roll number."); if (text.length < 2) throw new Refuse(400, "Write a few words first."); }
      if (what === "notice") {
        this.need(me, "lead", "manager"); all.notices = [{ id: uid(), ts: now, by: me.name, text }, ...all.notices].slice(0, 12); this.log(me, "Put up a notice"); this.push((a) => !!a.role && a.user !== me.id, { t: "notice", by: me.name, text });
      } else if (what === "down") { this.need(me, "lead", "manager"); all.notices = all.notices.filter((x) => x.id !== b.id); this.log(me, "Took down a notice"); }
      else if (what === "target") {
        this.need(me, "lead", "manager"); const u = this.user(str(b.user)), n = Math.round(Number(b.n)); if (u?.role !== "counsellor" || !(n >= 0 && n <= 999)) throw new Refuse(400, "Choose a counsellor and a number up to 999.");
        all.targets[u.id] = n; this.log(me, "Set a monthly target", u.name, `${n} admissions`);
      } else if (what === "todo") all.todo[me.id] = [...(all.todo[me.id] || []), { id: uid(), text, ts: now }].slice(-40);
      else if (what === "tick") all.todo[me.id] = (all.todo[me.id] || []).map((x) => (x.id === b.id ? { ...x, done: !x.done } : x));
      else if (what === "clear") all.todo[me.id] = (all.todo[me.id] || []).filter((x) => !x.done);
      else throw new Refuse(400, "Unknown.");
      this.meta("board", JSON.stringify(all)); return mine();
    }
    // What each counsellor did in the last 24 hours, counted from the timeline, so nobody has to write it down. A counsellor hands it in
    // with one line of their own. Counts only: no student is named.
    if (path === "/day") {
      const kept = JSON.parse(this.meta("day") || "{}"), from = now - DAY, mine = me.role === "counsellor";
      if (method === "POST") {
        this.need(me, "counsellor"); const note = str(b.note, 240); if (redact(note) !== note) throw new Refuse(400, "Leave out phone numbers and emails. Use the student’s roll number.");
        kept[me.id] = { in: now, note }; this.meta("day", JSON.stringify(kept)); this.log(me, "Handed in the day report"); this.push((a) => ["lead", "manager"].includes(a.role), { t: "day", by: me.name });
      }
      const rows = new Map(this.all("SELECT id, name FROM users WHERE role='counsellor'").filter((u) => !mine || u.id === me.id).map((u) => [u.id, { id: u.id, name: u.name, sent: 0, calls: 0, heard: 0, fresh: 0, moved: 0, joined: 0, ...(kept[u.id]?.in > from && kept[u.id]) }])), named = new Map([...rows.values()].map((r) => [r.name, r]));
      const with_ = new Map(this.all("SELECT id, owner, created, stage, since FROM leads WHERE erased=0").map((l) => { const r = rows.get(l.owner); if (r && l.created > from) r.fresh++; if (r && l.stage === "Enrolled" && l.since > from) r.joined++; return [l.id, r]; })), heard = new Set();
      for (const e of this.all("SELECT lead, ch, dir, who FROM events WHERE ts>? AND dir IN ('in','out')", from)) {
        if (e.dir === "in") { const r = with_.get(e.lead); if (r && !heard.has(e.lead)) { heard.add(e.lead); r.heard++; } continue; }
        const r = named.get(e.who); if (r) ["call", "video"].includes(e.ch) ? r.calls++ : e.ch !== "note" && r.sent++;
      }
      for (const h of this.all("SELECT who FROM history WHERE ts>? AND field='Stage'", from)) { const r = named.get(h.who); if (r) r.moved++; }
      return { rows: [...rows.values()] };
    }
    // Names and courses that somebody other than a manager changed in the last week, and that no manager has looked at yet.
    if (method === "GET" && path === "/changes") { this.need(me, "manager"); return { rows: this.edits(true) }; }
    if (method === "POST" && path === "/changes") {
      this.need(me, "manager");
      const x = this.edits().find((r) => String(r.id) === str(b.id, 24)); if (!x) throw new Refuse(404, "This one is settled already.");
      const l = this.myLead(me, x.lead), key = x.field === "Name" ? "name" : "course", ref = "student:" + l.id;
      if (b.undo === true) {
        if (l[key] !== x.now) throw new Refuse(400, "It was changed again since then. Open the student to see it.");
        this.event(l, "system", "sys", me.name, `Put the ${key} back`); this.trace(l, me.name, { [key]: x.was }); this.change(l, { [key]: x.was }); this.touch(l);
      }
      this.meta("edits-ok", JSON.stringify([...JSON.parse(this.meta("edits-ok") || "[]"), x.id].slice(-300)));
      this.log(me, b.undo === true ? "Undid a change to a student" : "Approved a change to a student", ref, x.field);
      this.push((a) => a.role === "manager", { t: "edits", n: this.edits().length });
      return { left: this.edits().length };
    }
    if (method === "POST" && path === "/reviewed") {
      // Twice a year somebody should ask who still needs to get in. This notes that it was done, and by whom.
      this.need(me, "manager"); this.meta("reviewed", now);
      this.log(me, "Checked who has access", "", `${this.staff().length} people, ${this.devices().filter((d) => d.status === "approved").length} computers`);
      return { reviewed: now };
    }
    if (method === "POST" && path === "/notme") {
      // The sign-in shown under "Last time" was somebody else's. Whoever it was is out now, and nobody gets in on this account until the PIN is new.
      this.log(me, "Reported a sign-in that was not theirs", "", (this.guard.before(me.id) || {}).where || "", "high");
      if (me.role === "manager") { this.signOut(me.id, (h) => h !== me.session); return { pin: true }; }
      this.bar(me.id, "Reported a sign-in that was not them"); this.signOut(me.id, () => true);
      return {};
    }
    if (method === "POST" && path === "/signout") {
      this.need(me, "manager");
      if (b.everyone === true) {
        const who = this.staff().filter((u) => u.id !== me.id);
        for (const u of who) this.signOut(u.id, () => true);
        this.log(me, "Signed everybody else out", "", `${who.length} people`, "warn"); for (const u of who) this.tellStaff(u.id);
        return;
      }
      const u = this.user(str(b.user));
      if (!u || u.role === "left") throw new Refuse(404, "Unknown person.");
      if (u.id === me.id) throw new Refuse(400, "Use Sign out for yourself.");
      this.signOut(u.id, () => true);
      this.log(me, "Signed a person out everywhere", u.name);
      this.tellStaff(u.id);
      return;
    }
    if (method === "GET" && path === "/stored") {
      // What somebody who copied the database would be holding. Scrambled text, and nothing else.
      this.need(me, "manager");
      this.log(me, "Looked at how numbers are stored", "", "Scrambled form only");
      return { rows: this.all("SELECT roll, phone_enc, email_enc FROM leads WHERE erased=0 AND phone_enc!='' ORDER BY created DESC LIMIT 5").map((r) => ({ roll: r.roll, phone: r.phone_enc, email: r.email_enc || "" })), said: this.all("SELECT text FROM events ORDER BY ts DESC, id DESC LIMIT 3").map((e) => e.text) };
    }
    if (path === "/yearly") {
      // Once a year the manager judges EduCRM the way they would judge anybody they hired. Counts only, from what really happened.
      this.need(me, "manager");
      const kept = JSON.parse(this.meta("yearly") || "[]"), born = this.born();
      if (method === "POST") {
        if (typeof b.again !== "boolean") throw new Refuse(400, "Answer yes or no.");
        const why = redact(String(b.why || "").trim()).slice(0, 200); if (!b.again && !why) throw new Refuse(400, "Say what has to get better, so that somebody can fix it.");
        kept.push({ ts: now, again: b.again, why, who: this.user(me.id).name }); this.meta("yearly", JSON.stringify(kept.slice(-10)));
        this.log(me, "Answered the yearly check", "", b.again ? "Would hire EduCRM again" : `Would not hire EduCRM again: ${why}`);
      }
      const from = Math.max(born, now - YEAR), asked = new Map(), met = new Set(), waits = [];
      const leads = this.all("SELECT id, stage, due, created FROM leads WHERE erased=0 AND created>?", now - YEAR), mine = new Set(leads.map((l) => l.id));
      for (const e of this.all("SELECT lead, ts, dir, who FROM events WHERE ts>? AND dir!='sys' ORDER BY lead, ts, id", now - YEAR)) {
        if (!mine.has(e.lead) || (e.dir === "out" && e.who === MACHINE)) continue;
        if (e.dir === "in") { if (!asked.has(e.lead)) asked.set(e.lead, e.ts); } else if (!met.has(e.lead)) { met.add(e.lead); if (asked.has(e.lead)) waits.push(e.ts - asked.get(e.lead)); }
      }
      waits.sort((a, c) => a - c); const log = this.verifyLog(), last = kept.at(-1) || null, open = leads.filter((l) => ![LOST, "Enrolled"].includes(l.stage));
      return {
        since: from, asked: leads.length, answered: met.size, enrolled: leads.filter((l) => l.stage === "Enrolled").length, reply: waits.length ? waits[Math.floor(waits.length / 2)] : null, open: open.length, late: open.filter((l) => l.due && l.due < now).length,
        stopped: this.one("SELECT COUNT(*) n FROM audit WHERE level!='info' AND action LIKE 'Blocked%' AND ts>?", now - YEAR).n, logged: this.tail?.seq || this.one("SELECT MAX(seq) n FROM audit").n, sealed: log.ok, checked: log.count || 0, last, before: kept.slice(-4, -1), due: this.hireDue(),
      };
    }
    if (method === "GET" && path === "/stats") {
      // Counts for the lead and the manager: no names, no numbers, no message text.
      this.need(me, "lead", "manager");
      const since = now - 14 * DAY, days = Array(14).fill(0), hours = Array(24).fill(0), asked = new Map(), reply = {}, used = {};
      const owner = new Map(this.all("SELECT id, owner, created FROM leads WHERE erased=0").map((l) => { const d = Math.floor((l.created - since) / DAY); if (d >= 0 && d < 14) days[d]++; return [l.id, l.owner]; }));
      for (const e of this.all("SELECT lead, ts, ch, dir, who FROM events ORDER BY lead, ts, id")) {
        if (!owner.has(e.lead) || (e.dir === "out" && e.who === MACHINE)) continue;
        const o = owner.get(e.lead);
        if (e.dir === "in") { hours[new Date(e.ts + 5.5 * HOUR).getUTCHours()]++; if (!asked.has(e.lead)) asked.set(e.lead, e.ts); }
        else if (e.dir === "out") {
          (used[o] ||= {})[e.ch] = (used[o][e.ch] || 0) + 1;
          const at = asked.get(e.lead); if (at > 0) { (reply[o] ||= []).push(e.ts - at); asked.set(e.lead, -1); }
        }
      }
      // What each student still waits to hear about, as topics such as Fees. The messages are read here and stay here.
      const said = new Map(), minds = {}, files = new Map(this.all("SELECT id, stage, touched FROM leads WHERE erased=0").map((l) => [l.id, l]));
      for (const e of this.said("SELECT lead, ts, ch, dir, who, text FROM events WHERE ts>? AND dir!='sys' ORDER BY lead, ts, id LIMIT 6000", now - 90 * DAY)) if (files.has(e.lead)) said.has(e.lead) ? said.get(e.lead).push(e) : said.set(e.lead, [e]);
      for (const [id, list] of said) { const l = files.get(id), { open, wait } = story(list, l.stage === LOST ? l.touched : now); if (open.length || l.stage === LOST) minds[id] = { open, wait }; }
      return { minds, days, hours, used, reply: Object.fromEntries(Object.entries(reply).map(([k, v]) => [k, v.sort((a, b) => a - b)[Math.floor(v.length / 2)]])) };
    }
    if (method === "POST" && path === "/devices") {
      this.need(me, "manager");
      const d = this.one("SELECT * FROM devices WHERE id=?", str(b.id));
      if (!d || !["approved", "revoked"].includes(b.status)) throw new Refuse(400, "Unknown device.");
      if (d.id === me.deviceId) throw new Refuse(400, "You are using this device, so you cannot remove it.");
      this.run("UPDATE devices SET status=? WHERE id=?", b.status, d.id);
      if (b.status === "revoked") {
        this.run("DELETE FROM sessions WHERE device=?", d.id);
        for (const ws of this.ctx.getWebSockets("d:" + d.id)) ws.close(4001, "Device removed");
      }
      this.log(me, b.status === "approved" ? "Approved a device" : "Removed a device", d.label);
      this.tellDevices();
      return;
    }
    if (method === "POST" && path === "/controls") {
      this.need(me, "manager");
      const at = /^([01]\d|2[0-3]):[0-5]\d$/, h = b.hours || {};
      if (!at.test(h.from) || !at.test(h.to) || h.from >= h.to) throw new Refuse(400, "Choose an opening time before the closing time.");
      const keep = b.keep === undefined ? this.guard.keep : Number(b.keep);
      const away = b.away === undefined ? this.idleFor : Number(b.away), days = h.days === undefined ? this.hours.days : EVERY_DAY.filter((d) => Array.isArray(h.days) && h.days.includes(d));
      if (!BURSTS.includes(Number(b.burst)) || !KEEPS.includes(keep) || !AWAYS.includes(away)) throw new Refuse(400, "Unknown limit.");
      if (!days.length) throw new Refuse(400, "Choose at least one working day.");
      this.meta("hours", JSON.stringify({ on: h.on === true, from: h.from, to: h.to, days })); this.meta("away", away);
      this.meta("burst", Number(b.burst));
      this.meta("keep", keep); await this.daily();
      for (const u of this.staff()) if (this.shut_(u)) this.signOut(u.id, () => true);
      this.log(me, "Changed the security controls", "", `${h.on === true ? `Office hours ${h.from} to ${h.to}, ${days.length === 7 ? "every day" : `${days.length} days a week`}` : "Office hours off"}, signed out after ${away} minutes away, lock after ${Number(b.burst)} students a minute, ${keep ? `quiet files erased after ${keep} months` : "quiet files stay"}`, "warn");
      return { hours: this.hours, burst: this.burst, keep, away };
    }
    if (method === "POST" && path.startsWith("/breach")) {
      this.need(me, "manager");
      if (path === "/breach") return this.guard.opened(me, b);
      if (path === "/breach/tell") return this.guard.told(me, b.ids, str(b.text, 1000));
      if (path === "/breach/done") return this.guard.closed(me);
    }
    if (method === "POST" && path === "/verify") { this.need(me, "manager"); return this.verifyLog(b.seen); }
    if (method === "POST" && path === "/log") {
      // Further back in the log: everything, only what was blocked, one person, or everyone who touched one student.
      this.need(me, "manager");
      const before = Number(b.before) || Number.MAX_SAFE_INTEGER, on = /^[a-f0-9]{12}$/.test(b.lead) ? "student:" + b.lead : "", who = str(b.who, 60), most = on || who ? PAGE : 61;
      const rows = this.all(`SELECT * FROM audit WHERE seq<?${b.bad ? " AND level!='info'" : ""} ORDER BY seq DESC LIMIT ?`, before, most), found = rows.filter((r) => (!on || r.target === on) && (!who || r.who === who)), page = found.slice(0, 60);
      return { rows: page.map((r) => this.named(r)), next: found.length > 60 ? page.at(-1).seq : rows.length === most ? rows.at(-1).seq : 0 };
    }
    if (method === "POST" && path === "/cheat" && this.demo) {
      // Shows the check at work. A copy of the log is changed the way a thief would change it, and the same check runs on the copy.
      this.need(me, "manager");
      const rows = this.newest(CHECK), pick = (test) => rows.findLastIndex((r, i) => i < rows.length - 1 && test(r)), bad = pick((r) => r.level === "high"), i = bad > 0 ? bad : Math.max(1, pick((r) => !["Signed in", "Practised cheating the log"].includes(r.action))), from = Math.max(0, i - 2), was = rows[i];
      const brief = (r) => ({ seq: r.seq, ts: r.ts, who: r.who, action: r.action, seal: r.hash.slice(0, 6) }), before = rows.slice(from, from + 5).map(brief);
      if (b.how === "remove") rows.splice(i, 1);
      else rows[i] = { ...was, action: "Signed in", target: "", detail: "", level: "info" };
      if (b.how === "rebuild") for (let k = i; k < rows.length; k++) { const r = (rows[k] = { ...rows[k], prev: rows[k - 1].hash }); r.hash = sha(this.auditText(r)); }
      const found = this.verifyLog(b.seen, rows), after = rows.slice(from, from + 5 - (b.how === "remove")).map(brief);
      this.log(me, "Practised cheating the log", "", "On a copy");
      return { before, after, at: was.seq, found, count: rows.length };
    }
    if (method === "POST" && path === "/drill") {
      // The manager may attack their own office. The log says when a drill began and how it ended.
      this.need(me, "manager");
      const tried = Math.min(Number(b.tried) || 0, 99), stopped = Math.min(Number(b.stopped) || 0, tried);
      this.log(me, b.done ? "Finished a break-in drill" : "Started a break-in drill", "", b.done ? `${stopped} of ${tried} attacks refused` : "The attacks after this line are practice");
      return;
    }
    throw new Refuse(404, "Not found.");
  }

  async leadAction(method, me, id, act, b, str, origin) {
    const l = this.myLead(me, id), now = Date.now(), ref = "student:" + id;
    if (method === "GET" && !act) {
      this.opens(me, id);
      const left = new Set();
      for (const ws of this.ctx.getWebSockets("u:" + me.id)) { const a = ws.deserializeAttachment(); if (a.session === me.session) { if (a.open && a.open !== id) left.add(a.open); ws.serializeAttachment({ ...a, open: id }); } }
      for (const other of [...left, id]) this.peek(other);
      if (l.owner === me.id && l.unread) this.change(l, { unread: 0 });
      return { lead: this.safe(l, l.owner === me.id), events: this.said("SELECT id,ts,ch,dir,who,text,sim,st FROM events WHERE lead=? ORDER BY ts, id", id) };
    }
    if (method === "GET" && act === "history") {
      this.log(me, "Looked at a student's change history", ref);
      return { rows: this.all("SELECT ts,who,field,was,now FROM history WHERE lead=? ORDER BY ts DESC, id DESC LIMIT 60", id).map((r) => ({ ...r, was: this.words(r.was), now: this.words(r.now) })) };
    }
    if (method !== "POST" || l.erased) throw new Refuse(400, "This is not possible.");

    if (act === "fee") {
      // Only the manager may say that money has come in.
      this.need(me, "manager");
      if (!FEE_STAGES.includes(l.stage)) throw new Refuse(400, "This student has not applied yet.");
      const paid = b.paid === true;
      if (paid === !!l.fee) return;
      this.event(l, "system", "sys", me.name, paid ? "Fee received" : "Fee marked as not received");
      this.trace(l, me.name, { fee: paid ? "Received" : "Not received" });
      this.change(l, { fee: paid ? now : null });
      this.log(me, paid ? "Recorded a fee as received" : "Took back a fee record", ref);
      return this.touch(l);
    }

    if (act === "plan") {
      const k = str(b.k, 60), [kind, what] = k.split(/:(.*)/s), was = this.plan(id), at = was.find((x) => x.k === k);
      const name = kind === "paper" ? Object.hasOwn(KINDS, what) && KINDS[what] : kind === "mind" ? WORRIES.includes(what) && what : kind === "say" && /^\d{1,16}$/.test(what) && this.one("SELECT 1 FROM events WHERE lead=? AND id=? AND dir='in'", id, Number(what)) && "A message";
      if (!name) throw new Refuse(400, "Only a document, a worry or a message can be added.");
      if (typeof b.done === "boolean") { if (!at) throw new Refuse(404, "This is not on the list any more."); this.plan(id, was.map((x) => (x === at ? { k, ...(b.done && { done: true }) } : x))); }
      else if (b.on === false) this.plan(id, was.filter((x) => x !== at));
      else if (!at) {
        this.mayContact(l); if (was.length >= 8) throw new Refuse(400, "Eight things are enough for one follow-up.");
        this.plan(id, [...was, { k }]); this.log(me, "Planned a follow-up", ref, name);
      }
      return this.touch(l);
    }
    if (act === "pin") {
      // One note that whoever opens this student should read first.
      const note = Number(b.event) || 0;
      if (note && !this.one("SELECT 1 FROM events WHERE lead=? AND id=? AND ch='note'", id, note)) throw new Refuse(400, "Only a note can be pinned.");
      this.meta("pin:" + id, note);
      this.log(me, note ? "Pinned a note" : "Removed a pinned note", ref);
      return this.touch(l);
    }

    if (act === "brief") {
      // The model gets what was said, without numbers or emails, and with the names we know swapped out. Its answer is a draft on
      // this screen. Nothing is saved. Each office stops at the free daily allowance, and on Cloudflare's free plan that is where it ends.
      const off = this.askable(me, id); if (off) return off;
      this.log(me, "Asked the AI to catch up", ref, "Number and email left out, names swapped");
      const ask = question({ ...l, left: this.left()[l.course] }, this.said("SELECT ts,ch,dir,who,text FROM events WHERE lead=? ORDER BY ts, id", id), this.all("SELECT name FROM users").map((u) => u.name));
      const draft = !l.guest; // somebody else may have opened this chat
      if (this.env.WHERE === "box") return { ask, name: l.name, draft }; // the door in front of this app asks the model: see office-box/start.mjs
      const a = answer(await this.model(ask), l.name, draft);
      return a.summary ? { ...a, sent: ask[1].content } : { off: "none" };
    }
    if (act === "write") {
      // A message from nothing, or from the counsellor's rough words. It goes back into their message box. Only Send sends it.
      const rough = str(b.rough, 1000), note = b.channel === "note";
      if (!note) this.mayContact(l, l.pid ? "chat" : undefined);
      if (l.guest && !rough) return { off: "guest" }; // somebody else may have opened this chat, so nothing is written from the record
      const off = this.askable(me, id); if (off) return off;
      this.log(me, rough ? "Asked the AI to improve a message" : "Asked the AI to write a reply", ref, "Nothing was sent. Number and email left out, names swapped");
      const said = l.guest ? [] : this.said("SELECT ts,ch,dir,who,text FROM events WHERE lead=? ORDER BY ts, id", id);
      const ask = writing({ ...l, left: this.left()[l.course] }, said, this.all("SELECT name FROM users").map((u) => u.name), { rough, how: str(b.how, 10), native: b.native === true, note });
      if (this.env.WHERE === "box") return { ask, name: l.name, write: true };
      return written(await this.model(ask), l.name) || { off: "none" };
    }
    if (act === "ask") {
      this.mayContact(l);
      this.limit("ask" + me.id, 30, 5 * MIN);
      this.log(me, "Asked a student to type their own number", ref);
      return { code: this.desk(l, me) };
    }
    if (act === "link") {
      // The same code, sent to the student instead of shown at the desk. The number stays theirs to type, and nobody here sees the link.
      let ch = b.channel; if (!["whatsapp", "sms", "email"].includes(ch)) throw new Refuse(400, "Choose WhatsApp, SMS or email.");
      this.mayContact(l, ch); this.limit("ask" + me.id, 30, 5 * MIN);
      if (ch === "whatsapp" && this.real.whatsapp && !(l.wa && now - l.wa < providers.WHATSAPP_WINDOW)) throw new Refuse(400, "WhatsApp only allows this within 24 hours of their last message. Use SMS or email.");
      const link = `${this.env.PUBLIC_URL || origin}/e/${this.meta("id")}#d=${this.desk(l, me, DAY)}`, say = (url) => `Hello ${l.name.split(" ")[0]}, here is your private link to correct your phone number or email: ${url}. It works once, until this time tomorrow.`;
      const real = await this.deliver(l, ch, say(link), me.name, undefined, link);
      this.event(l, ch, "out", me.name, say("(their private link)"), { sim: !real }); this.posted(real, l); this.change(l, { touched: now });
      this.log(me, "Sent a student a link to correct their number", ref, `On ${ch}`); this.touch(l);
      return { ...(this.demo && !real && { link }) }; // nothing travelled, so a demo office shows what would have
    }
    if (act === "view") return this.papers.look(me, l, b.kind);
    if (act === "papers" || (act === "send" && b.template === "documents" && b.channel === "whatsapp")) return this.papers.ask(me, l, b.kinds, b.channel, origin, b.template);
    if (act === "paper") return this.papers.judge(me, l, b.kind, b.ok === true, b.why);
    if (act === "send") {
      const ch = b.channel, tpl = b.template === undefined ? "" : str(b.template, 20), text = tpl ? template(tpl, l, me.name) : str(b.text, 1000), note = ch === "note";
      if (b.template !== undefined && (!text || ch !== "whatsapp")) throw new Refuse(400, "Choose one of the ready messages. They are for WhatsApp.");
      if (!text) throw new Refuse(400, "Write a message first.");
      if (!["whatsapp", "sms", "email", "chat", "note"].includes(ch)) throw new Refuse(400, "Unknown channel.");
      const before = this.said("SELECT text, dir, ch FROM events WHERE lead=? AND ts>? AND who=? ORDER BY ts, id", id, now - 30 * MIN, me.name).filter((e) => e.dir !== "in" && ["whatsapp", "sms", "email", "chat", "note"].includes(e.ch)).slice(-6).map((e) => e.text);
      if (leaksContact(text) || leaksInPieces([...before, text])) {
        this.log(me, "Blocked: tried to share a phone number or email", ref, `In a ${ch} message`, "high");
        throw new Refuse(400, "Phone numbers and emails cannot be shared here. Your manager has been told.", { gate: "leak" });
      }
      if (!note) this.mayContact(l, ch);
      if (ch === "chat" && !l.pid) throw new Refuse(400, "This student has not opened the web chat.");
      const real = await this.deliver(l, ch, text, me.name, tpl);
      this.event(l, ch, note ? "sys" : "out", me.name, text, { sim: !real, pid: ch === "chat" ? l.pid : null }); this.posted(real, l);
      this.change(l, { touched: now, unread: 0, ...(!note && { wait: null, ask: null, ...(l.stage === "New" && { stage: "Contacted" }) }) });
      // Seven to nine digits may be a form number or most of a phone number. It goes out, and the manager can see that it did.
      const long = longNumber(text);
      this.log(me, note ? "Added a note" : `Sent a message on ${ch}`, ref, long ? "It has a long number in it" : tpl ? "A ready message" : "", long ? "warn" : "info");
    } else if (act === "call") {
      this.mayContact(l, b.real ? "chat" : "call"); // a call that rings on their page is as good as a chat they opened
      const ch = b.channel === "video" ? "video" : "call", secs = Math.min(Math.max(Number(b.seconds) || 0, 0), 4 * 3600);
      this.event(l, ch, "out", me.name, `${ch === "video" ? "Video session" : "Outgoing call"}, ${secs ? fmtDuration(secs) : "not answered"}`, { sim: !b.real, pid: b.real ? l.pid : null });
      this.change(l, { touched: now, ...(secs && { unread: 0, wait: null, ask: null, ...(l.stage === "New" && { stage: "Contacted" }) }) }); // whoever did not pick up is still waiting
      this.log(me, ch === "video" ? "Video session through the gateway" : "Call through the gateway", ref, secs ? fmtDuration(secs) : UNANSWERED);
    } else if (act === "stage") {
      const lost = b.stage === LOST ? b.reason : null, from = l.stage;
      if (!STAGES.includes(b.stage) && !REASONS.includes(lost)) throw new Refuse(400, "Unknown stage.");
      if (b.stage === from) return;
      this.event(l, "system", "sys", me.name, lost ? `Not joining. ${lost}` : `Moved from ${from} to ${b.stage}`);
      this.trace(l, me.name, { stage: b.stage, lost });
      this.steps.set(id, { by: me.id, ts: now, was: Object.fromEntries(["stage", "since", "lost", "due", "wait", "ask", "unread"].map((k) => [k, l[k]])), to: b.stage });
      this.change(l, { stage: b.stage, lost, touched: now, ...(closed(b.stage) && { due: null, wait: null, ask: null, unread: 0 }) });
      this.log(me, "Moved a student", ref, `${from} to ${b.stage}${lost ? `: ${lost}` : ""}`);
      this.push((a) => a.student === l.id, { t: "you" }); // the student's own page shows how far they have got
      if (b.stage === "Enrolled") this.push((a) => !!a.role, { t: "enrolled", name: l.name, course: l.course, by: me.name });
      if ([b.stage, from].includes("Enrolled")) this.push((a) => !!a.role, { t: "seats", seats: this.seats, left: this.left() });
    } else if (act === "back") {
      // Undo, for whoever just moved them. Everything the move cleared comes back with it.
      const s = this.steps.get(id); if (!s || s.by !== me.id || now - s.ts > MIN || l.stage !== s.to) throw new Refuse(400, "It is too late to undo this. Move the student by hand.");
      this.steps.delete(id); this.event(l, "system", "sys", me.name, `Undone. Back to ${s.was.stage}`); this.trace(l, me.name, { stage: s.was.stage, lost: s.was.lost });
      this.change(l, s.was); this.log(me, "Undid a move", ref, `${s.to} to ${s.was.stage}`); this.push((a) => a.student === l.id, { t: "you" });
      if (s.to === "Enrolled") this.push((a) => !!a.role, { t: "seats", seats: this.seats, left: this.left() });
    } else if (act === "due") {
      const due = Number(b.due);
      if (b.due === 0) { // done, with nothing next
        this.trace(l, me.name, { due: null });
        this.plan(id, this.plan(id).filter((x) => !x.done)); // whatever was not covered waits for the next one
        this.change(l, { due: null });
        this.log(me, "Finished a follow-up", ref);
        return this.touch(l);
      }
      this.mayContact(l);
      if (!(due > now - DAY && due < now + 400 * DAY)) throw new Refuse(400, "Choose a valid time.");
      this.trace(l, me.name, { due });
      this.change(l, { due });
      if (b.visit === true) { this.mark("visits", id, { at: due, set: now }); if (this.rules.visit?.on) await this.daily(); }
      this.log(me, "Set a follow-up", ref);
    } else if (act === "edit") {
      this.noNumbers(me, b, ref);
      const name = redact(str(b.name, 60)), set = name.length > 1 && name !== l.name ? { name } : {}, course = match(COURSES, b.course), lang = match(LANGS, b.lang);
      if (course && course !== l.course) set.course = course;
      if (lang && lang !== l.lang) set.lang = lang;
      if (b.city !== undefined && redact(str(b.city, 40)) !== l.city) set.city = redact(str(b.city, 40));
      const what = Object.keys(set).map((k) => (k === "lang" ? "language" : k)).join(", ");
      if (!what) return;
      this.event(l, "system", "sys", me.name, `Changed the ${what}`);
      this.trace(l, me.name, set);
      this.change(l, set);
      this.log(me, "Changed a student's details", ref, what);
      if (me.role !== "manager" && (set.name || set.course)) this.push((a) => a.role === "manager", { t: "edits", n: this.edits().length, by: me.name, what: set.name ? "name" : "course" });
    } else if (act === "stop") {
      // They said it on the phone or at the desk, or someone checked a request from the web page. Only the student can start it again.
      if (l.stop) return;
      this.halt(l, me.name, "Noted that this student wants no contact");
      this.log(me, "Recorded that a student wants no contact", ref);
    } else if (act === "erase") {
      this.need(me, "manager");
      this.limit("erase" + me.id, 10, HOUR);
      this.wipe(l);
      this.log(me, "Erased a student who asked for it", ref);
    } else throw new Refuse(404, "Not found.");
    this.touch(l);
  }

  // ---------- the front desk ----------
  desk(l, me, life = DESK_LIFE) {
    const code = nodeCrypto.randomBytes(15).toString("base64url"); // short enough for a small square to scan
    this.run("DELETE FROM desk WHERE lead=? OR exp<?", l.id, Date.now());
    this.insert("desk", { hash: sha(code), lead: l.id, who: me.id, exp: Date.now() + life });
    return code;
  }
  checkContact(phone, email, consent) {
    if (!/^\d{11,15}$/.test(phone)) throw new Refuse(400, "Please enter a 10-digit phone number.");
    if (email && !EMAIL.test(email)) throw new Refuse(400, "Please check the email address.");
    if (consent !== true) throw new Refuse(400, "Please tick the consent box so we may contact you.");
  }
  // A student has typed their own number. It is locked here, and their phone gets a chat. If we knew the number already, only the office
  // is told: a new walk-in joins the older timeline, and nobody can move a number from one student to another.
  // Typed `here`, on the office computer, there is no phone to chat with, so no chat is opened.
  ownNumber(l, by, phone, email, here, words) {
    const now = Date.now(), portal = here ? undefined : token(), pid = here ? null : sha(portal), blank = !l.phone_enc && !l.email_enc, known = this.findLead({ phone, email }), other = known && known.id !== l.id ? known : null, who = { name: "A student", role: "student" };
    const at = `Code from ${this.user(by)?.name}${here ? ", on the office computer" : ""}`, card = { hash: pid, lead: l.id, name: l.name, course: l.course, first: blank && !other ? 1 : 0, gave: JSON.stringify({ phone: maskPhone(phone), email: maskEmail(email), lang: l.lang, city: "" }), stop: null, created: now };
    if (blank) this.run("UPDATE events SET pid=? WHERE lead=? AND ch='walkin'", pid, l.id); // their visit belongs to this page, and to no other page
    if (!other) {
      const set = { phone_enc: this.seal(phone), phone_ix: this.index(phone), phone_mask: maskPhone(phone), wa: null, ...(email && { email_enc: this.seal(email), email_ix: this.index(email), email_mask: maskEmail(email), em: null }), consent: JSON.stringify({ when: now, how: here ? "Ticked the box on the office computer" : "Ticked the box on their own phone", purpose: "Admission counselling only", words: agreedTo(words) }) };
      this.event(l, "system", "sys", "EduCRM", blank ? "Typed their own number. It was locked at once" : "Changed their own number");
      this.trace(l, "The student", set);
      this.change(l, { ...set, ...(!here && { pid, guest: null }), touched: now });
      this.log(who, "Typed their own number", "student:" + l.id, at);
      this.touch(l);
    } else if (blank) {
      this.run("UPDATE events SET lead=? WHERE lead=?", other.id, l.id); this.run("UPDATE history SET lead=? WHERE lead=?", other.id, l.id); this.tally(other);
      this.event(other, "system", "sys", "EduCRM", "Came to the desk and typed a number or email we already have. Check it is the same student");
      this.change(other, { ...this.back(other, false), ...(!here && { pid, guest: 1 }), touched: now, unread: other.unread + 1, wait: other.wait || l.wait, wch: "walkin", ask: l.ask });
      this.log(who, "Joined to a student we already had", "student:" + other.id, at);
      this.change(l, { name: "Same student as " + other.roll, city: "", consent: "{}", due: null, erased: 1, unread: 0, wait: null, ask: null });
      this.touch(other, { redo: true }); this.touch(l);
      card.lead = other.id;
    } else {
      this.event(l, "system", "sys", "EduCRM", "Typed a number or email that another student already has. Nothing was changed");
      this.change(l, { ...(!here && { pid, guest: 1 }), touched: now });
      this.log(who, "Could not change a student's number", "student:" + l.id, "Another student already has it", "warn");
      this.touch(l);
    }
    if (!here) this.insert("portals", card);
    const u = this.user(by), sees = other && (u?.role !== "counsellor" || other.owner === by);
    this.push((a) => a.user === by, { t: "typed", id: l.id, how: !other ? "new" : blank ? "known" : "taken", ...(other && blank && { ...(sees && { now: other.id, roll: other.roll }), owner: this.user(other.owner)?.name || "nobody yet" }) });
    return portal;
  }

  // The record that is kept takes over whatever it did not have: a number, an email, the further stage, the longer wait. If either asked
  // for no contact, that stays. A second number is kept only in scrambled form, so that they are recognised when they write from it.
  join(me, keep, other) {
    for (const t of ["events", "history", "portals", "sent", "also"]) this.run(`UPDATE ${t} SET lead=? WHERE lead=?`, keep.id, other.id);
    const set = {}, early = (a, b) => (a && b ? Math.min(a, b) : a || b || null), further = STAGES.indexOf(other.stage) > STAGES.indexOf(keep.stage), wait = other.wait && (!keep.wait || other.wait < keep.wait);
    for (const [k, when] of [["phone", "wa"], ["email", "em"]]) {
      const mine = `${k}_ix`; if (!other[mine] || other[mine] === keep[mine]) continue;
      if (keep[mine]) this.run("INSERT OR REPLACE INTO also VALUES(?,?)", other[mine], keep.id);
      else Object.assign(set, { [`${k}_enc`]: other[`${k}_enc`], [mine]: other[mine], [`${k}_mask`]: other[`${k}_mask`], [when]: other[when] });
    }
    if (keep.name === UNNAMED) set.name = other.name;
    if (further) set.stage = other.stage;
    if (wait) Object.assign(set, { wait: other.wait, wch: other.wch, ask: other.ask });
    if (!JSON.parse(keep.consent).when) set.consent = other.consent;
    set.docs = this.papers.join(keep, other); const both = this.plan(keep.id); this.plan(keep.id, [...both, ...this.plan(other.id).filter((x) => !both.some((y) => y.k === x.k))].slice(0, 8)); this.plan(other.id, []);
    this.tally(keep);
    this.event(keep, "system", "sys", me.name, `Joined with ${other.roll}, a second record of the same student`);
    this.trace(keep, me.name, set);
    this.change(keep, { ...set, created: early(keep.created, other.created), touched: Math.max(keep.touched, other.touched), due: early(keep.due, other.due), unread: keep.unread + other.unread, stop: early(keep.stop, other.stop), fee: keep.fee || other.fee, via: keep.via || other.via, pid: keep.pid || other.pid, guest: keep.pid ? keep.guest : other.guest });
    this.change(other, { docs: null, n: "{}", name: "Same student as " + keep.roll, phone_enc: "", phone_ix: "", phone_mask: "", email_enc: "", email_ix: "", email_mask: "", city: "", consent: "{}", pid: null, guest: null, due: null, erased: 1, unread: 0, wait: null, ask: null, wa: null, em: null });
    this.log(me, "Joined two records of one student", "student:" + keep.id, `${other.roll} into ${keep.roll}`);
    this.touch(keep, { redo: true }); this.touch(other);
  }

  // A student who asked for no contact is left alone. If someone opens a new chat, that chat can still be answered.
  // Nothing goes out to a number or an email that nobody has given.
  // India's data protection law wants a parent's yes before a college uses the details of anyone under 18.
  waits(l) { const c = JSON.parse(l.consent || "{}"); return !!c.minor && !c.parent; }
  mayContact(l, ch) {
    if (this.waits(l) && !(ch === "chat" && l.pid)) throw new Refuse(400, "This student is under 18. A parent has to agree first. Their page shows them how.");
    if (l.stop && !(ch === "chat" && l.pid)) throw new Refuse(400, "This student asked not to be contacted. You can reply if they write again.");
    if (ch === "email" && !l.email_enc) throw new Refuse(400, "This student has not given an email.");
    if (["whatsapp", "sms", "call", "video"].includes(ch) && !l.phone_enc) throw new Refuse(400, "This student has not typed their number yet.");
  }
  halt(l, who, text = "Asked us to stop contacting them") {
    this.event(l, "system", "sys", who, text);
    this.change(l, { stop: Date.now(), pid: null, guest: null, due: null, wait: null, ask: null, unread: 0 });
  }
  wipe(l) {
    this.news = [];
    this.run("DELETE FROM portals WHERE lead=?", l.id);
    this.run("DELETE FROM events WHERE lead=?", l.id);
    for (const t of ["history", "sent", "also"]) this.run(`DELETE FROM ${t} WHERE lead=?`, l.id);
    this.papers.wipe(l); this.plan(l.id, []);
    l.n = "{}";
    this.change(l, { docs: null, name: "Erased student", phone_enc: "", phone_ix: "", phone_mask: "", email_enc: "", email_ix: "", email_mask: "", city: "", consent: "{}", pid: null, guest: null, erased: 1, unread: 0, wait: null, ask: null, wa: null, em: null, stop: null });
  }

  // ---------- the student's own page ----------
  // Anyone can type somebody else's number into the form. So a page only ever shows what was typed on that page, and nothing on it
  // says whether the college knew the number. It is surely the student's own only while nobody wrote or talked to us any other way.
  // Whoever came in through the private link that we sent to the student has proven it.
  sure(p, l) { return p.first === 2 || !!p.first && !this.one("SELECT 1 FROM events WHERE lead=? AND (dir='in' OR ch IN ('call','video')) AND pid IS NOT ? LIMIT 1", l.id, p.hash); }
  // Until someone replies, the chat is with the team, because naming the counsellor would tell a stranger that the number is known.
  mine(p, l) {
    const all = this.said("SELECT id,ts,dir,who,text FROM events WHERE lead=? AND pid=? AND ch NOT IN ('walkin','file') ORDER BY ts,id", l.id, p.hash).filter((e) => e.text !== FORM_ONLY), c = all.some((e) => e.dir === "out" && e.who !== MACHINE) ? this.user(l.owner) : null, step = STAGES.indexOf(l.stage);
    return { name: p.name, course: p.course, counsellor: c?.name || "", online: c ? this.online(c.id) : this.staffed, stopped: !!p.stop, chat: all.map(({ who, ...e }) => e), ...(p.first && JSON.parse(l.consent || "{}").minor && { parent: this.waits(l) ? 1 : 2 }), ...(this.sure(p, l) && { papers: this.papers.list(l), ...(step >= 0 && { step }) }) };
  }
  // One press or one word on their page, and nobody writes or calls. If the number was here before this page was, somebody else may have
  // typed it, so staff check with the student once and then record it.
  noContact(p, l) {
    this.run("UPDATE portals SET stop=? WHERE hash=?", Date.now(), p.hash);
    if (p.first) this.halt(l, "The student");
    else {
      this.event(l, "system", "sys", "EduCRM", "Someone who typed this number asked for no contact. Check with the student");
      this.change(l, l.pid === p.hash ? { pid: null, guest: null } : {});
    }
    this.log({ name: "A student", role: "student" }, p.first ? "Withdrew consent to be contacted" : "Asked for no contact, to be checked", "student:" + l.id, "", p.first ? "info" : "warn");
    this.touch(l);
  }
  async student(method, path, b, ctx) {
    this.limit("me" + ctx.ip, 240, MIN);
    const p = this.one("SELECT * FROM portals WHERE hash=?", sha(ctx.request.headers.get("x-portal") || "-")), l = p && this.one("SELECT * FROM leads WHERE id=? AND erased=0", p.lead);
    if (!l) throw new Refuse(404, "This chat has ended.");
    if (method === "GET" && path === "/me") return this.mine(p, l);
    if (method === "GET" && path === "/me/about") {
      const talks = this.all("SELECT ch FROM events WHERE lead=? AND pid=? AND ch NOT IN ('form','walkin') AND who!=?", l.id, p.hash, MACHINE).reduce((n, e) => ({ ...n, [e.ch]: (n[e.ch] || 0) + 1 }), {});
      return { name: p.name, course: p.course, ...JSON.parse(p.gave), n: talks, agreed: p.created, stopped: !!p.stop };
    }
    if (method === "POST" && path === "/me/stop") {
      if (p.stop) return;
      this.limit("stop" + p.hash, 3, HOUR);
      return this.noContact(p, l);
    }
    if (method === "POST" && path === "/me/fix") {
      // The right to correct what is wrong. A page opened with a number we already knew may belong to somebody else, so there the office is only told.
      this.limit("fix" + p.hash, 10, HOUR);
      const str = (v, n) => String(v ?? "").trim().slice(0, n), name = str(b.name, 60), city = str(b.city, 40), course = match(COURSES, b.course), lang = match(LANGS, b.lang), gave = JSON.parse(p.gave), who = { name: "A student", role: "student" };
      if (name.length < 2) throw new Refuse(400, "Please enter your name.");
      if (redact(name) !== name || redact(city) !== city) throw new Refuse(400, "Please write only your name and your city here.");
      const wants = { name, ...(course && { course }), ...(lang && { lang }), city }, was = p.first ? l : { name: p.name, course: p.course, lang: gave.lang, city: gave.city };
      const set = Object.fromEntries(Object.entries(wants).filter(([k, v]) => v !== (was[k] || ""))), what = Object.keys(set).map((k) => (k === "lang" ? "language" : k)).join(", ");
      if (!what) return;
      this.run("UPDATE portals SET name=?, course=?, gave=? WHERE hash=?", name, wants.course || p.course, JSON.stringify({ ...gave, city, lang: lang || gave.lang }), p.hash);
      if (p.first) { this.trace(l, "The student", set); this.change(l, set); }
      this.event(l, "system", "sys", "EduCRM", p.first ? `The student corrected their ${what}` : `Someone who wrote with this number says the ${what} should change. Check it is the same student`);
      this.log(who, p.first ? "Corrected their own details" : "Asked for a correction", "student:" + l.id, what);
      return this.touch(l);
    }
    if (method === "POST" && path === "/me/parent") {
      if (!p.first || !this.waits(l)) throw new Refuse(400, "Nobody has to agree any more.");
      this.limit("parent" + p.hash, 6, HOUR);
      const code = nodeCrypto.randomBytes(15).toString("base64url"); this.run("DELETE FROM desk WHERE lead=? AND who='parent:'", l.id);
      this.insert("desk", { hash: sha(code), lead: l.id, who: "parent:", exp: Date.now() + 7 * DAY });
      return { code };
    }
    if (method === "GET" && path === "/me/seen") return this.papers.seen(p, l);
    if (method === "POST" && path === "/me/doubt") return this.papers.doubt(p, l, Number(b.ts));
    if (method === "POST" && path.startsWith("/me/paper/")) return this.papers.take(p, l, path.slice(10), b);
    if (method === "GET" && path === "/me/ice") return { ice: await providers.iceServers(this.env) };
    if (method === "POST" && path === "/me/ticket") {
      const t = token();
      this.insert("tickets", { hash: sha(t), session: "p:" + p.hash, exp: Date.now() + 30 * SEC });
      return { ticket: t };
    }
    if (method === "POST" && path === "/me/chat") {
      const call = b.call === true, at = { now: "right away", evening: "this evening", morning: "tomorrow morning" }[b.when], text = call ? "Asked for a call" + (at ? ", " + at : "") : this.hide(l, String(b.text || "").trim().slice(0, 500)), now = Date.now(), sure = this.sure(p, l);
      if (!text) throw new Refuse(400, "Write a message first.");
      this.event(l, "chat", "in", p.name, text, { pid: p.hash });
      const stop = !call && stopWord(text), start = !call && startWord(text), own = { pid: p.hash }, again = start && l.stop && sure, tell = () => this.push((a) => a.student && a.pid === p.hash, { t: "you" });
      if (stop) {
        if (p.stop) { this.change(l, {}); return this.touch(l); }
        this.noContact(p, l); await this.machine(l, "chat", REPLIES.stop[stop], own); return tell();
      }
      if (again) this.log({ name: "A student", role: "student" }, "Agreed to be contacted again", "student:" + l.id, "Wrote START in the web chat");
      if (p.stop) this.run("UPDATE portals SET stop=NULL WHERE hash=?", p.hash);
      this.change(l, { ...this.back(l, sure), pid: p.hash, guest: sure ? null : 1, touched: now, unread: l.unread + 1, wait: l.wait || now, wch: call ? "call" : "chat", ask: this.veil(text.slice(0, 160)) });
      this.touch(l);
      await this.machine(l, "chat", start && p.stop ? REPLIES.start[start] : this.away(l, "chat"), own);
      if (p.stop) tell();
      return;
    }
    if (method === "POST" && path === "/me/erase") {
      if (this.sure(p, l)) {
        this.wipe(l);
        this.log({ name: "A student", role: "student" }, "Withdrew consent and erased their data", "student:" + l.id);
        return this.touch(l);
      }
      // This page goes at once. The rest of the file may be somebody else's, so staff check with the student and a manager erases it.
      this.run("DELETE FROM events WHERE lead=? AND pid=?", l.id, p.hash);
      this.run("DELETE FROM portals WHERE hash=?", p.hash);
      const left = this.said("SELECT ts,ch,dir,text FROM events WHERE lead=? AND dir!='sys' ORDER BY ts, id", l.id), last = left.at(-1), waiting = last?.dir === "in" && !closed(l.stage) && !l.stop;
      this.tally(l);
      this.event(l, "system", "sys", "EduCRM", "Someone who typed this number asked us to erase everything. Check with the student");
      this.change(l, { ...(l.pid === p.hash && { pid: null, guest: null }), ...(waiting ? { wait: last.ts, wch: last.ch, ask: this.veil(last.text.slice(0, 160)) } : { unread: 0, wait: null, ask: null }) });
      this.log({ name: "A student", role: "student" }, "Asked to be erased, to be checked", "student:" + l.id, "", "warn");
      this.touch(l, { redo: true });
      return;
    }
    throw new Refuse(404, "Not found.");
  }

  // ---------- live socket ----------
  live(ctx) {
    if (ctx.request.headers.get("upgrade") !== "websocket") throw new Refuse(426, "Expected a live connection.");
    const t = sha(ctx.url.searchParams.get("t") || "-"), k = this.one("SELECT session FROM tickets WHERE hash=? AND exp>?", t, Date.now())?.session;
    this.run("DELETE FROM tickets WHERE hash=?", t);
    if (!k) throw new Refuse(403, "Not allowed.");
    const [client, server] = Object.values(new WebSocketPair());
    if (k.startsWith("p:")) {
      const p = this.one("SELECT * FROM portals WHERE hash=?", k.slice(2)), l = p && this.one("SELECT * FROM leads WHERE id=? AND erased=0", p.lead);
      if (!l) throw new Refuse(403, "This chat has ended.");
      this.ctx.acceptWebSocket(server, ["s:" + l.id]); // hibernates while idle, so quiet offices cost nothing
      const me = this.mine(p, l);
      server.serializeAttachment({ student: l.id, pid: p.hash, owner: l.owner, met: !!me.counsellor });
      this.send(server, { t: "me", me });
      this.touch(l);
    } else {
      const s = this.one("SELECT * FROM sessions WHERE hash=? AND exp>?", k, Date.now());
      if (!s || !within(ctx.ip, this.nets)) throw new Refuse(403, "Not allowed.");
      const u = this.user(s.user), d = this.one("SELECT label FROM devices WHERE id=?", s.device);
      if (u.locked) throw new Refuse(423, u.lock_reason, { gate: "locked" });
      this.ctx.acceptWebSocket(server, ["u:" + u.id, "d:" + s.device]);
      server.serializeAttachment({ user: u.id, role: u.role, session: s.hash, exp: s.exp, device: d.label, open: this.view.get(s.hash) });
      this.send(server, { t: "state", s: this.state(u, d.label) });
      this.presence(u.id, true);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  // Tells the screens that have a student open who else is looking, so two people do not answer at once.
  peek(id) {
    const on = this.screens().filter(([, a]) => a.role && a.open === id);
    for (const [ws, a] of on) this.send(ws, { t: "peek", id, names: [...new Set(on.filter(([, x]) => x.user !== a.user).map(([, x]) => this.user(x.user)?.name).filter(Boolean))] });
  }
  presence(id, online) {
    this.push(this.bosses, { t: "on", id, online });
    this.push((a) => a.student && a.met && a.owner === id, { t: "who", online });
    this.push((a) => a.student && !a.met, () => ({ t: "who", online: this.staffed }));
  }
  // Sockets carry the handshake for a browser-to-browser call, and "is typing". Nothing is stored.
  webSocketMessage(ws, text) {
    if (typeof text !== "string" || text.length > 20000) return;
    let m; try { m = JSON.parse(text); } catch { return; }
    const a = ws.deserializeAttachment();
    if (a.student) {
      if (m.t === "rtc") this.push((x) => x.rtc === a.pid, { t: "rtc", id: a.student, data: m.data });
      if (m.t === "type") this.push((x) => x.open === a.student, { t: "type", id: a.student });
      // Their page is open in front of them, down to this message.
      if (m.t === "read") this.seen_(a.student, this.all("SELECT ts,id FROM events WHERE lead=? AND pid=? AND dir='out' AND id<=? AND COALESCE(st,0)<3", a.student, a.pid, Number(m.id) || 0), 3);
      return;
    }
    if (m.t !== "rtc" && m.t !== "type") return;
    const l = this.one("SELECT * FROM leads WHERE id=?", String(m.id)), u = this.user(a.user);
    if (!l?.pid || u.locked || !this.one("SELECT 1 FROM sessions WHERE hash=? AND exp>?", a.session, Date.now()) || !sees(a.role, a.user, l)) return;
    // Ringing is logged here, because the call itself runs between the two browsers.
    if (m.t === "rtc" && m.data?.ring) {
      try { this.limit("ring" + u.id, 20, 5 * MIN); } catch { return; }
      this.log({ ...u, device: a.device }, m.data.ring === "video" ? "Rang a student for a video session" : "Rang a student", "student:" + l.id);
    }
    if (m.t === "rtc" && a.rtc !== l.pid) ws.serializeAttachment({ ...a, rtc: l.pid });
    this.push((x) => x.student === l.id && x.pid === l.pid, m.t === "rtc" ? { t: "rtc", from: u.name, data: m.data } : { t: "type" });
  }
  webSocketClose(ws) {
    const a = ws.deserializeAttachment() || {}; this.closing = ws;
    if (a.user && !this.online(a.user, ws)) this.presence(a.user, false);
    if (a.role && a.open) { ws.serializeAttachment({ ...a, shut: true }); this.peek(a.open); }
    const l = a.student && this.one("SELECT * FROM leads WHERE id=? AND erased=0", a.student);
    if (l) this.touch(l);
    this.closing = null;
  }
  webSocketError(ws) { this.webSocketClose(ws); }
}
