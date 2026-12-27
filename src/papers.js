// Mark sheets, ID proofs and photos. A student sends them from their own phone. They are kept scrambled with a key of their own, staff can
// look at them but never download them, every look is written in the log, and the student can read who looked.
import nodeCrypto from "node:crypto";
import { PAPERS, REASONS, ASKED, SENT, RIGHT, AGAIN, needs, listed, papersOf } from "../public/js/papers.js";
import { template } from "../public/js/templates.js";
import { WHATSAPP_WINDOW } from "./providers.js";

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const TABLE = "CREATE TABLE IF NOT EXISTS papers(lead TEXT, kind TEXT, id TEXT, ts INT, sample INT, body BLOB, PRIMARY KEY(lead, kind)) WITHOUT ROWID";
export const MOST = 700000; // bytes in one photo. A phone makes them about a third of this before it sends them.
export const LOOKED = "Opened a document";
const FAST = 12, LINK_LIFE = 7 * DAY, WIDEST = 4000;

// Keeps only what the picture needs. A camera also writes down when and where a photo was taken, and that part is left out.
// It goes by what is inside the file, not by its name: anything that is not a photo gives nothing back.
export function clean(b) {
  if (b.length < 20 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const keep = [b.subarray(0, 2)]; let at = 2, sized = false;
  while (at + 4 <= b.length) {
    const code = b[at + 1];
    if (b[at] !== 0xff) return null;
    if (code === 0xff) { at++; continue; }
    if (code === 0xda) { // from here to the end mark it is the picture itself
      const end = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
      return sized && end > at ? Buffer.concat([...keep, b.subarray(at, end + 2)]) : null;
    }
    const long = b.readUInt16BE(at + 2); if (long < 2 || at + 2 + long > b.length) return null;
    if (code >= 0xc0 && code <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(code)) {
      const h = b.readUInt16BE(at + 5), w = b.readUInt16BE(at + 7); if (!w || !h || Math.max(w, h) > WIDEST) return null;
      sized = true;
    }
    if (code !== 0xfe && !(code >= 0xe1 && code <= 0xef)) keep.push(b.subarray(at, at + 2 + long));
    at += 2 + long;
  }
  return null;
}
// The paper's own number is part of the lock, so one scrambled paper can never be put in the place of another.
const lock = (key, id, bytes) => { const iv = nodeCrypto.randomBytes(12), c = nodeCrypto.createCipheriv("aes-256-gcm", key, iv); c.setAAD(Buffer.from(id)); const body = Buffer.concat([c.update(bytes), c.final()]); return new Uint8Array(Buffer.concat([iv, c.getAuthTag(), body])).buffer; };
const unlock = (key, id, blob) => { const b = Buffer.from(blob), d = nodeCrypto.createDecipheriv("aes-256-gcm", key, b.subarray(0, 12)); d.setAAD(Buffer.from(id)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); };
const sha = (s) => nodeCrypto.createHash("sha256").update(s).digest("hex"), student = { name: "A student", role: "student" };

export const papers = (o, Refuse, LOOKS) => {
  const docs = (l) => JSON.parse(l.docs || "{}"), put = (l, more) => JSON.stringify({ ...docs(l), ...more }), ref = (l) => "student:" + l.id;
  const keep = (l, kind, bytes, sample = 0, ts = Date.now()) => { const id = nodeCrypto.randomUUID(); o.run("DELETE FROM papers WHERE lead=? AND kind=?", l.id, kind); o.insert("papers", { lead: l.id, kind, id, ts, sample, body: lock(o.key("papers"), id, bytes) }); };
  const known = (kind) => { if (!Object.hasOwn(PAPERS, String(kind))) throw new Refuse(400, "This is not a document we ask for."); return kind; };
  const looks = (l) => o.all(`SELECT ts, who, role, action, detail FROM audit WHERE target=? AND ${LOOKS} ORDER BY seq DESC LIMIT 40`, ref(l));
  const mine = (p, l) => { if (!o.sure(p, l)) throw new Refuse(403, "Please ask your counsellor for a private link. It proves that this is you."); };

  return {
    // For the student's own page: every paper we ask for, and how far it has come.
    list: (l) => papersOf({ course: l.course, docs: docs(l) }).map(({ kind, s, t, why }) => ({ kind, s, t, why })),

    // ---------- the student ----------
    take(p, l, kind, bytes) {
      mine(p, l); known(kind);
      o.limit("paper" + p.hash, 20, HOUR);
      if (docs(l)[kind]?.s === RIGHT) throw new Refuse(400, "This one has been checked already. Ask your counsellor if you want to change it.");
      if (bytes.length > MOST) throw new Refuse(413, "This photo is too big. Please take it again.");
      const photo = clean(bytes); if (!photo) throw new Refuse(400, "This is not a photo we can read. Please take a picture of the paper.");
      if (o.demo && o.one("SELECT COUNT(*) n FROM papers").n > 400) throw new Refuse(429, "This demo office has all the documents it can hold.");
      keep(l, kind, photo);
      o.event(l, "file", "in", p.name, PAPERS[kind], { pid: p.hash });
      o.change(l, { docs: put(l, { [kind]: { s: SENT, t: Date.now() } }), touched: Date.now(), unread: l.unread + 1, ...(!l.wait && { wait: Date.now(), wch: "file", ask: null }) });
      o.log(student, "Sent a document", ref(l), PAPERS[kind]);
      o.touch(l); this.tell(l);
    },
    seen(p, l) {
      mine(p, l); o.limit("seen" + p.hash, 30, HOUR);
      return { seen: looks(l).map((r) => ({ ts: r.ts, who: r.who, role: r.role, kind: Object.keys(PAPERS).find((k) => PAPERS[k] === r.detail) })) };
    },
    doubt(p, l, ts) {
      mine(p, l); const r = looks(l).find((x) => x.ts === ts); if (!r) throw new Refuse(400, "Choose one of the times on the list.");
      o.limit("doubt" + p.hash, 5, HOUR);
      o.log(student, "A student says an opening of their file looks wrong", ref(l), `${r.who}, ${new Date(ts).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`, "high");
    },
    tell: (l) => o.push((a) => a.student === l.id, { t: "you" }),

    // ---------- the office ----------
    look(me, l, kind) {
      const r = o.one("SELECT * FROM papers WHERE lead=? AND kind=?", l.id, String(kind)), now = Date.now(); if (!r) throw new Refuse(404, "This document has not been sent yet.");
      if (me.role !== "manager" && o.lately.filter((x) => x.who === me.name && x.action === LOOKED && now - x.ts < MIN).length >= FAST) {
        o.lock(me, "Blocked: opened too many documents too fast", ref(l), `${FAST} documents in one minute`);
        throw new Refuse(423, "Too many documents opened too fast.", { gate: "locked" });
      }
      const row = o.log(me, LOOKED, ref(l), PAPERS[r.kind]), bytes = unlock(o.key("papers"), r.id, r.body);
      return { ...(r.sample ? { sample: JSON.parse(bytes.toString()) } : { photo: bytes.toString("base64") }), sent: r.ts, by: [me.name, me.device, row.ts] };
    },
    // Asks for papers on the student's page, or by a private link that only their own phone or mailbox receives.
    async ask(me, l, kinds, ch, origin, ready) {
      const have = docs(l), list = (Array.isArray(kinds) ? kinds : needs(l.course)).map(known).filter((k) => ![SENT, RIGHT].includes(have[k]?.s));
      if (!list.length) throw new Refuse(400, "They have sent all of these already.");
      if (!["chat", "whatsapp", "sms", "email"].includes(ch)) throw new Refuse(400, "Choose how to ask.");
      o.mayContact(l, ch); if (ch === "chat" && !this.proven(l)) throw new Refuse(400, "This web page is not proven to be theirs. Ask by WhatsApp, SMS or email, and they get a private link.");
      const first = l.name.split(" ")[0], tpl = ch === "whatsapp" && (ready || !(l.wa && Date.now() - l.wa < WHATSAPP_WINDOW)) ? "documents" : undefined, link = ch === "chat" ? "" : this.link(me, l, origin);
      const say = (url) => (tpl ? template(tpl, l, me.name, url) : `Hello ${first}, please send us your ${listed(list)}. ${ch === "chat" ? "Press Documents at the top of this page." : `Open this private link on your phone: ${url}`}`);
      const real = await o.deliver(l, ch, say(link), me.name, tpl, link);
      o.event(l, ch, "out", me.name, say("(their private link)"), { sim: !real, pid: ch === "chat" ? l.pid : null }); o.posted(real, l); // the link itself is never written down
      o.change(l, { docs: put(l, Object.fromEntries(list.map((k) => [k, { s: ASKED, t: Date.now() }]))), touched: Date.now(), unread: 0, wait: null, ask: null, ...(l.stage === "New" && { stage: "Contacted" }) });
      o.log(me, "Asked for documents", ref(l), `${listed(list)}, on ${ch}`);
      o.touch(l); this.tell(l);
      return { ...(o.demo && !real && link && { link }) }; // nothing travelled, so a demo office shows what would have
    },
    link(me, l, origin) {
      const code = nodeCrypto.randomBytes(15).toString("base64url");
      o.run("DELETE FROM desk WHERE lead=? OR exp<?", l.id, Date.now());
      o.insert("desk", { hash: sha(code), lead: l.id, who: "link:" + me.id, exp: Date.now() + LINK_LIFE });
      return `${o.env.PUBLIC_URL || origin}/e/${o.meta("id")}#d=${code}`;
    },
    // The link was opened. A page this phone already has for the same student is kept, with its chat, and counts as proven from now on.
    enter(l, code, old) {
      const now = Date.now(), had = old && o.one("SELECT * FROM portals WHERE hash=? AND lead=?", sha(old), l.id), portal = had ? old : nodeCrypto.randomBytes(24).toString("base64url"), hash = sha(portal);
      o.run("DELETE FROM desk WHERE hash=?", code);
      if (had) o.run("UPDATE portals SET first=2 WHERE hash=?", hash);
      else o.insert("portals", { hash, lead: l.id, name: l.name, course: l.course, first: 2, gave: JSON.stringify({ phone: l.phone_mask, email: l.email_mask, lang: l.lang, city: l.city }), stop: null, created: now });
      o.event(l, "system", "sys", "EduCRM", "Opened their private page");
      o.change(l, { pid: hash, guest: null, touched: now });
      o.log(student, "Opened their private page", ref(l));
      o.touch(l);
      return portal;
    },
    proven: (l) => { const p = l.pid && o.one("SELECT * FROM portals WHERE hash=?", l.pid); return !!p && o.sure(p, l); },
    judge(me, l, kind, ok, why) {
      const was = docs(l)[known(kind)]; if (!(was?.s >= SENT)) throw new Refuse(404, "This document has not been sent yet.");
      if (!ok && !REASONS.includes(why)) throw new Refuse(400, "Choose one of the reasons.");
      const now = { ...docs(l), [kind]: { ...was, s: ok ? RIGHT : AGAIN, ...(ok ? { why: undefined } : { why }) } }, done = l.wch === "file" && !Object.values(now).some((d) => d.s === SENT);
      o.event(l, "system", "sys", me.name, ok ? `Checked the ${listed([kind])}. It looks right` : `Asked for the ${listed([kind])} again. ${why}`);
      if (!ok && l.pid && !l.stop) o.event(l, "chat", "out", me.name, `Please send your ${listed([kind])} again. ${why}.`, { pid: l.pid });
      if (ok) o.plan(l.id, o.plan(l.id).map((x) => (x.k === "paper:" + kind ? { ...x, done: true } : x)));
      o.change(l, { docs: JSON.stringify(now), touched: Date.now(), ...(done && { wait: null, ask: null, unread: 0 }) });
      o.log(me, ok ? "Checked a document" : "Asked for a document again", ref(l), PAPERS[kind]);
      o.touch(l); this.tell(l);
    },
    wipe: (l) => o.run("DELETE FROM papers WHERE lead=?", l.id),
    // Two records of one student: whatever came further is kept.
    join(to, from) {
      const a = docs(to), b = docs(from), better = Object.keys(b).filter((k) => !a[k] || (a[k].s !== RIGHT && b[k].s !== ASKED));
      for (const k of better) { o.run("DELETE FROM papers WHERE lead=? AND kind=?", to.id, k); o.run("UPDATE papers SET lead=? WHERE lead=? AND kind=?", to.id, from.id, k); }
      this.wipe(from);
      return Object.keys(b).length ? put(to, Object.fromEntries(better.map((k) => [k, b[k]]))) : to.docs;
    },
    // Sample papers for a demo office. Only words and marks are kept, and the screen draws the sheet, marked as a sample.
    // Whoever has joined has everything checked. Of those who applied, every other one has sent papers that nobody has looked at yet.
    sample(l, i, joined, ts, waiting) {
      const mark = (k) => 58 + ((i * 7 + k * 13) % 40), sheet = (level, year, list) => ({ level, year, name: l.name, rows: list.map((s, k) => [s, mark(k + level.length)]) }), older = l.course === "MBA" ? 4 : 0;
      const made = {
        ten: () => sheet("Class 10", 2024 - older, ["English", "Hindi", "Mathematics", "Science", "Social Science"]),
        twelve: () => sheet("Class 12", 2026 - older, ["B.Tech", "BCA", "B.Sc"].includes(l.course) ? ["English", "Physics", "Chemistry", "Mathematics", "Computer Science"] : ["English", "Accountancy", "Business Studies", "Economics", "Statistics"]),
        degree: () => sheet("Degree", 2026, ["Year 1", "Year 2", "Year 3"]),
        id: () => ({ level: "ID proof", name: l.name, born: 2008 - older - (i % 2), last: String(1000 + ((i * 377 + 211) % 9000)) }),
        photo: () => ({ level: "Photo", name: l.name }),
      };
      const news = !joined && !waiting && i % 2 === 0, at = news ? Math.max(ts + MIN, Date.now() - (52 + i * 31) * MIN) : ts, set = {};
      for (const [n, k] of needs(l.course).entries()) {
        const s = joined || n === 0 ? RIGHT : k === "photo" ? ASKED : news ? SENT : k === "id" ? ASKED : RIGHT;
        set[k] = { s, t: at }; if (s) keep(l, k, Buffer.from(JSON.stringify(made[k]())), 1, at);
        if (s === SENT) o.event(l, "file", "in", l.name, PAPERS[k], { ts: at });
      }
      o.change(l, { docs: JSON.stringify(set), ...(news && { wait: at, wch: "file", touched: at, unread: 1 }) });
    },
  };
};
