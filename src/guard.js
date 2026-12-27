// The slower half of security: codes from an authenticator app, what to do after a data breach, and files that nobody has touched for
// a long time. The rules for the last two come from India's data protection law and its 2025 Rules (Rule 7 and Rule 8).
import nodeCrypto from "node:crypto";
import * as app from "./totp.js";
import { leaksContact } from "./gateway.js";

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, MONTH = 30 * DAY;
export const REPORT_IN = 72 * HOUR, NOTICE = 48 * HOUR, KEEPS = [0, 6, 12, 24]; // KEEPS counts months, and 0 means that quiet files stay
const sha = (s) => nodeCrypto.createHash("sha256").update(s).digest("hex");
// Four digits that the unknown computer and the manager's screen both show, so that the right one gets approved.
export const match4 = (device) => String((parseInt(sha("door:" + device).slice(0, 8), 16) % 9000) + 1000);

// Which files have been quiet for too long. Each gets two days' notice first, and any sign of life in that time takes it off the list.
export function quiet(leads, months, told, now) {
  const old = months ? leads.filter((l) => l.stage !== "Enrolled" && l.touched < now - months * MONTH) : [], next = {}, warn = [], erase = [];
  for (const l of old) {
    if (!told[l.id]) { warn.push(l); next[l.id] = now; } else if (now - told[l.id] >= NOTICE) erase.push(l); else next[l.id] = told[l.id];
  }
  return { warn, erase, told: next };
}

export const guard = (o, Refuse, LOOKS) => {
  const read = (k) => JSON.parse(o.meta(k) || "null"), mine = (id) => { const v = o.meta("app:" + id); return v ? JSON.parse(o.open(v)) : null; };
  const save = (id, v) => o.meta("app:" + id, v ? o.seal(JSON.stringify(v)) : "");
  const way = (l) => (l.email_enc ? "email" : l.pid ? "chat" : l.phone_enc ? "sms" : "");
  // The law says that these people must be told, so this goes out even to somebody who asked for no more messages.
  const tell = async (l, text, who) => {
    const ch = way(l); if (!ch) return false;
    const real = await o.deliver(l, ch, text, who); o.event(l, ch, "out", who, text, { sim: !real, pid: ch === "chat" ? l.pid : null }); o.posted(real, l); o.change(l, {}); return true;
  };

  return {
    // ---------- the authenticator app ----------
    linked: (id) => !!mine(id)?.on,
    link(me, code) {
      const a = mine(me.id); if (a?.on) throw new Refuse(400, "Your app is linked already. To link a new phone, ask a manager to switch the old one off first.");
      if (!code) { const k = app.secret(); save(me.id, { k }); return { secret: k, link: app.link(k, me.name) }; }
      o.limit("app" + me.id, 10, 5 * MIN);
      const step = a && app.matches(a.k, code); if (!step) throw new Refuse(400, "That code does not match. Wait for the next one and try again.");
      const spare = app.spare(); save(me.id, { k: a.k, on: 1, used: step, spare: sha(me.id + spare) }); o.log(me, "Linked an authenticator app"); o.tellStaff(me.id);
      return { spare };
    },
    // The second step of signing in. Gives back true once the code is right, and each code opens the door once.
    enters(u, code, device) {
      const a = mine(u.id), who = { ...u, device };
      if (a.spare && sha(u.id + code.toLowerCase()) === a.spare) { save(u.id); o.log(who, "Signed in with the spare code", "", "The lost phone no longer counts", "warn"); return true; }
      const step = app.matches(a.k, code, a.used);
      if (step) { save(u.id, { ...a, used: step }); return true; }
      o.log(who, "Wrong sign-in code", "", `${u.fails + 1} of 5`, u.fails >= 2 ? "high" : "warn"); return false;
    },
    unlink(me, u) { if (!mine(u.id)) throw new Refuse(400, "No app is linked to this account."); save(u.id); o.log(me, "Switched off an authenticator app", u.name, "", "warn"); o.tellStaff(u.id); },
    // When and where somebody signed in last, so that they notice a visit that was not theirs.
    came(id, where) { o.meta("in:" + id, JSON.stringify({ now: { ts: Date.now(), where }, before: read("in:" + id)?.now || null })); },
    before: (id) => read("in:" + id)?.before || null,

    // ---------- after a breach ----------
    get breach() { return read("breach"); },
    opened(me, { who, from, to, start }) {
      const seen = new Map(), at = Date.now(); from = Number(from) || 0; to = Number(to) || at;
      for (const r of o.all(`SELECT target, action, COUNT(*) n, MAX(ts) ts FROM audit WHERE who=? AND ts BETWEEN ? AND ? AND ${LOOKS} GROUP BY target, action`, String(who || "").slice(0, 60), from, to)) {
        const l = o.one("SELECT id, roll, erased, email_enc, pid, phone_enc FROM leads WHERE id=?", r.target.slice(8)); if (!l || l.erased) continue;
        const s = seen.get(l.id) || { id: l.id, roll: l.roll, times: 0, papers: 0, ts: 0, way: way(l) }; s.times += r.n; s.ts = Math.max(s.ts, r.ts); if (/document/.test(r.action)) s.papers += r.n; seen.set(l.id, s);
      }
      const students = [...seen.values()].sort((a, b) => b.ts - a.ts), now = this.breach, found = start && now ? now.found : at;
      if (start) { o.meta("breach", JSON.stringify({ found, who, from, to, n: students.length, told: 0 })); o.log(me, "Opened a breach report", who, `${students.length} students`, "warn"); }
      return { students, found, report: found + REPORT_IN };
    },
    async told(me, ids, text) {
      if (text.length < 20) throw new Refuse(400, "Please write what happened and what they can do.");
      if (leaksContact(text)) throw new Refuse(400, "Phone numbers and emails cannot be shared here.");
      o.limit("breach" + me.id, 20, HOUR);
      const list = [...new Set(Array.isArray(ids) ? ids.map(String) : [])].slice(0, 500).map((id) => o.one("SELECT * FROM leads WHERE id=? AND erased=0", id)).filter(Boolean); let n = 0;
      for (const l of list) if (await tell(l, text, me.name)) n++;
      if (this.breach) o.meta("breach", JSON.stringify({ ...this.breach, told: this.breach.told + n }));
      o.log(me, "Told students about a data breach", "", `${n} told, ${list.length - n} have left no way to reach them`); o.touchAll(list);
      return { told: n, missed: list.length - n };
    },
    closed(me) { o.meta("breach", ""); o.log(me, "Closed a breach report"); },

    // ---------- files that went quiet ----------
    get keep() { return Number(o.meta("keep") || 0); },
    async sweep(now = Date.now()) {
      const { warn, erase, told } = quiet(o.all("SELECT * FROM leads WHERE erased=0"), this.keep, read("quiet") || {}, now), by = { name: "EduCRM", role: "system" };
      for (const l of warn) await tell(l, "You asked us about admission a while ago. We will erase your details in two days. To stay on our list, just reply.", by.name);
      for (const l of erase) { o.wipe(l); o.log(by, "Erased a file nobody needed any more", "student:" + l.id, `Quiet for ${this.keep} months`); }
      o.meta("quiet", JSON.stringify(told)); o.touchAll([...warn, ...erase]);
    },
  };
};
