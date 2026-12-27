// The front desk of the website. Nobody opens an office by just asking: a stranger applies, is checked, and waits for a person
// to say yes. That yes opens one office, once. Judges and partners bring an invitation instead.
// This runs inside one shared object called the lobby, which never holds a student.
import nodeCrypto from "node:crypto";
import { checkInbox } from "./providers.js";

const HOUR = 36e5, DAY = 24 * HOUR, PASS_LIFE = 3 * DAY, KEEP = 30 * DAY;
const sha = (s) => nodeCrypto.createHash("sha256").update(s).digest("hex");
const text = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const same = (hash, given) => hash?.length === 64 && nodeCrypto.timingSafeEqual(Buffer.from(sha(given)), Buffer.from(hash));
const TABLE = "CREATE TABLE IF NOT EXISTS asks(ref TEXT PRIMARY KEY, hash TEXT, mail TEXT, body TEXT, net TEXT, ts INT, status TEXT, checks TEXT, why TEXT, done INT, office TEXT) WITHOUT ROWID; CREATE INDEX IF NOT EXISTS asks_hash ON asks(hash); CREATE TABLE IF NOT EXISTS desklog(ts INT, what TEXT, ref TEXT)";

export const ROLES = ["Admissions head", "Counsellor", "Principal or director", "IT or security", "Consultant or partner", "Other"], TEAMS = ["1 to 5", "6 to 20", "21 to 50", "More than 50"];
// Addresses anyone can make in a minute prove nothing about where a person works.
const FREE = /^((gmail|googlemail|ymail|rocketmail|hotmail|outlook|live|msn|icloud|me|mac|aol|proton|protonmail|pm|zoho|zohomail|rediffmail|rediff|gmx|yandex|mail|tutanota|tuta|hey|fastmail|inbox)\.[a-z.]{2,8}|yahoo(\.[a-z]{2,3}){1,2})$/;
const THROWAWAY = /(mailinator|guerrillamail|10minute|temp-?mail|yopmail|trashmail|sharklasers|getnada|dispostable|maildrop|throwaway|burner|fakeinbox|moakt|mohmal)/;
const HOST = /^(?=.{4,120}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/;

export const gated = (env) => env.GATE !== "off" && env.WHERE !== "box"; // on its own PC inside a college, the building is the gate

// Can this address receive mail at all? Anyone may ask that of the internet's address book. Null: nobody answered.
async function takesMail(env, domain) {
  try {
    const r = await fetch(`${env.DNS_URL || "https://cloudflare-dns.com/dns-query"}?name=${encodeURIComponent(domain)}&type=MX`, { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(3000) });
    const d = await r.json(); return d.Status === 0 ? !!d.Answer?.some((a) => a.type === 15 && !/^0 \.?$/.test(a.data)) : d.Status === 3 ? false : null;
  } catch { return null; }
}

export function desk(o, env, Refuse, net) {
  if (!o.meta("id")) { o.sql.exec("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID"); o.meta("roll", 0); o.meta("id", "lobby"); }
  if (!o.asks) { o.sql.exec(TABLE); o.asks = true; }
  const by = (token) => (typeof token === "string" && token.length >= 24 && token.length < 60 ? o.one("SELECT * FROM asks WHERE hash=?", sha(token)) : null);
  const note = (what, ref) => o.insert("desklog", { ts: Date.now(), what, ref });
  const tidy = () => o.run("DELETE FROM asks WHERE ts<?", Date.now() - KEEP); // what people wrote about themselves is not kept
  const invited = (pass) => { const code = typeof pass === "string" ? pass.toUpperCase().replace(/[^A-Z0-9]/g, "") : ""; return !!code && Date.now() < Date.parse(env.INVITE_UNTIL || "") && same(env.INVITE_HASH, code); };
  const wrong = (kind, message) => { o.limit(kind + net, 30, HOUR / 6); throw new Refuse(403, message); };
  const boss = (key) => { if (o.recent("key" + net, HOUR / 6).length >= 30) throw new Refuse(429, "Too many wrong keys. Wait ten minutes."); if (!key || !same(env.REVIEW_HASH, key)) wrong("key", "This page is only for the person who reviews applications."); };

  const file = (f, mail, checks) => {
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", ref = "EDU-" + [...nodeCrypto.randomBytes(6)].map((x) => abc[x % 32]).join(""), token = nodeCrypto.randomBytes(24).toString("base64url");
    o.insert("asks", { ref, hash: sha(token), mail, body: o.seal(JSON.stringify(f)), net: o.index(net), ts: Date.now(), status: "waiting", checks: JSON.stringify(checks) });
    return { ref, token };
  };
  const doorway = () => { try { const d = JSON.parse(o.open(o.meta("door"))); return d.until > Date.now() ? d : null; } catch { return null; } };

  return {
    // A door for a live demo. The reviewer opens it for two hours and shows its link on the call. A guest gives a name and a college
    // and knocks; the reviewer still says yes to each one. Without that yes a knock opens nothing.
    door({ shut }, key) {
      boss(key); if (shut === true) { o.meta("door", ""); note("Shut the live demo door", ""); return {}; }
      const d = doorway() || { code: nodeCrypto.randomBytes(12).toString("base64url"), until: Date.now() + 2 * HOUR };
      if (!doorway()) { o.meta("door", o.seal(JSON.stringify(d))); note("Opened a live demo door", ""); } return d;
    },
    knock({ door, name, college }) {
      const d = doorway(); if (!d || typeof door !== "string" || !same(sha(d.code), door)) wrong("door", "This demo link is not open. Ask the person showing you EduCRM for a new one.");
      const f = { name: text(name, 60), college: text(college, 100), guest: true };
      if (f.name.length < 2) throw new Refuse(400, "Write your name.", { field: "name" });
      if (f.college.length < 2) throw new Refuse(400, "Write where you are from.", { field: "college" });
      o.limit("knock" + net, 20, HOUR); tidy();
      const r = file(f, "", [["Came through your live demo link", true]]); note("Knocked", r.ref); return r;
    },
    async apply(b) {
      const f = { name: text(b.name, 60), email: text(b.email, 120).toLowerCase(), college: text(b.college, 100), site: text(b.site, 200).toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#:]/)[0], role: text(b.role, 40), team: text(b.team, 20), why: text(b.why, 600), ...(Number.isInteger(b.need) && b.need > 0 && b.need <= 5000 && { need: b.need }) };
      const domain = f.email.split("@")[1] || "", no = (field, m) => { throw new Refuse(400, m, { field }); };
      if (f.name.length < 2) no("name", "Write your full name.");
      if (!/^[^\s@]+@[^\s@]+$/.test(f.email) || !HOST.test(domain)) no("email", "This email does not look right.");
      if (FREE.test(domain) || THROWAWAY.test(domain)) no("email", "Use your work email. Gmail, Yahoo and other free addresses are not accepted.");
      if (f.college.length < 3) no("college", "Write the name of your college.");
      if (!HOST.test(f.site)) no("site", "Write your college's website, such as college.ac.in.");
      if (!ROLES.includes(f.role)) no("role", "Choose your role.");
      if (!TEAMS.includes(f.team)) no("team", "Choose the size of your team.");
      if (f.why.length < 40) no("why", "Tell us a little more. At least 40 characters.");
      if (b.agree !== true) no("agree", "You need to agree before you send this.");
      o.limit("apply" + net, Number(env.APPLY_PER_DAY || 5), DAY); tidy();
      const mail = o.index(f.email);
      if (o.one("SELECT 1 FROM asks WHERE mail=?", mail)) throw new Refuse(409, "This email has applied already. Open the link you were given then.");
      const takes = await takesMail(env, domain); if (takes === false) no("email", "This address cannot receive mail. Check the part after the @.");
      const part = (a, z) => a === z || a.endsWith("." + z), netId = o.index(net);
      const checks = [["Work email, not a free one", true], ["The email belongs to the college's website", part(domain, f.site) || part(f.site, domain)], ["The address can receive mail", takes], ["A school or college domain", /(^|\.)(ac|edu|sch)\.[a-z]{2}$|\.edu$/.test(domain)], ["First application from this network", !o.one("SELECT 1 FROM asks WHERE net=?", netId)]];
      const r = file(f, mail, checks); note("Applied", r.ref); return r;
    },
    status({ token }) {
      const a = by(token); if (!a) { o.limit("look" + net, 60, HOUR / 6); throw new Refuse(404, "We could not find this application."); }
      const late = a.status === "approved" && Date.now() > a.done + PASS_LIFE;
      return { ref: a.ref, sent: a.ts, done: a.done, status: late ? "expired" : a.status, why: a.status === "refused" ? a.why : "", until: a.status === "approved" ? a.done + PASS_LIFE : null, office: a.office };
    },
    check({ pass }) { if (!invited(pass)) wrong("pass", "This code does not work. Check it and try again."); return { ok: true }; },
    // Email connects without anybody copying a secret. The script hands over its key, and the server then puts a question signed with
    // that key to the script's own address, which only the settings can change. The true script answers. A stranger's key is refused there.
    async link({ key }) {
      if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key)) throw new Refuse(400, "This is not a key.");
      o.limit("link" + net, 20, HOUR);
      if ((await checkInbox({ ...env, WEBHOOK_SECRET: key }, "000000000000")) !== "checked") throw new Refuse(401, "The email script does not know this key.");
      o.meta("mailkey", o.seal(key)); note("Email connected", "");
    },
    mailkey() { return { key: o.open(o.meta("mailkey")) }; }, // only offices ask this; the worker takes the header off anything from outside
    // Called just before an office opens. An approval is used up here, so two requests at once still open one office.
    enter({ pass, office }) {
      if (invited(pass)) { note("Opened with an invitation", ""); return {}; }
      const a = by(pass); if (!a) wrong("pass", "You need an approved application or an invitation to open an office.");
      if (a.status !== "approved" || Date.now() > a.done + PASS_LIFE) throw new Refuse(403, a.status === "waiting" ? "This application is still being checked." : "This application cannot open an office any more.");
      o.run("UPDATE asks SET status='used', office=? WHERE ref=?", office, a.ref); note("Opened an office", a.ref); return {};
    },
    list(_, key) {
      boss(key); tidy();
      return { list: o.all("SELECT * FROM asks ORDER BY status='waiting' DESC, ts DESC LIMIT 200").map((a) => ({ ref: a.ref, ts: a.ts, status: a.status, done: a.done, checks: JSON.parse(a.checks), ...JSON.parse(o.open(a.body)), no: a.why })), log: o.all("SELECT * FROM desklog ORDER BY ts DESC LIMIT 30") };
    },
    decide({ ref, yes, why }, key) {
      boss(key); const a = o.one("SELECT * FROM asks WHERE ref=?", text(ref, 12)), say = text(why, 200);
      if (!a) throw new Refuse(404, "This application is gone.");
      if (a.status === "used") throw new Refuse(409, "This office is already open.");
      if (yes !== true && say.length < 5) throw new Refuse(400, "Say why, so the person knows.");
      o.run("UPDATE asks SET status=?, why=?, done=? WHERE ref=?", yes === true ? "approved" : "refused", yes === true ? "" : say, Date.now(), a.ref); note(yes === true ? "Approved" : "Refused", a.ref);
    },
  };
}
