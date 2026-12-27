// Plain rules that anyone can read, worked out on the screen from what it already has. No model, no guessing.
import { PLACES, PRICE } from "./templates.js";
const HOUR = 36e5, DAY = 24 * HOUR;
export const isOpen = (l, lost) => l.stage !== "Enrolled" && l.stage !== lost;
export const days = (ts, now = Date.now()) => Math.max(0, Math.floor((now - ts) / DAY));

// Hot, warm or cold, with the reasons in words.
export function score(l, stages, now = Date.now()) {
  const n = l.n || {}, why = [];
  let p = 20;
  const add = (k, t) => { p += k; why.push(`${k > 0 ? "+" : "−"}${Math.abs(k)} ${t}`); };
  const at = stages.indexOf(l.stage);
  if (at > 0) add(at * 12, `already at ${l.stage}`);
  if (l.online && l.wait) add(25, "on their page right now");
  else if (l.wait) add(15, "waiting for your reply");
  if (n.walkin) add(20, "visited the office");
  if (n.call || n.video) add(10, "has been on a call");
  const quiet = days(l.touched ?? now, now);
  if (quiet >= 3) add(-Math.min(30, quiet * 5), `quiet for ${quiet} days`);
  if (l.stop) add(-60, "asked for no contact");
  p = Math.max(0, Math.min(100, p));
  return { points: p, label: p >= 55 ? "Hot" : p >= 30 ? "Warm" : "Cold", why: why.length ? why : ["new enquiry, nothing else yet"] };
}

export const waitLevel = (wait, now = Date.now()) => (!wait ? "" : now - wait > 4 * HOUR ? "red" : now - wait > HOUR ? "amber" : "fresh");
export const isCold = (l, lost, now = Date.now()) => isOpen(l, lost) && !l.wait && days(l.touched ?? now, now) >= 3;
export const noNext = (l, lost) => isOpen(l, lost) && !l.stop && !l.wait && !l.due;
export const isLate = (l, now = Date.now()) => !!(!l.wait && l.due && l.due < now);
export const dueToday = (l, now = Date.now()) => !!(!l.wait && l.due && new Date(l.due).toDateString() === new Date(now).toDateString());

const TOPICS = [["Fees", /fee|pay|instal|two parts|cost/i], ["Hostel", /hostel|room|stay/i], ["Scholarship", /scholar|marks|90%/i], ["Visit", /visit|campus|tour/i], ["Placements", /placement|job|salary|package/i], ["Dates", /last date|deadline|apply|admission open/i], ["Documents", /document|marksheet|certificate/i], ["Exam", /exam|entrance|test/i]];
export const topics = (text) => TOPICS.filter(([, r]) => r.test(text || "")).map(([k]) => k);

// How many students somebody is looking after right now, so that nobody is given more than they can answer.
export const held = (S, id) => S.leads.filter((l) => l.owner === id && l.stage !== "Enrolled" && l.stage !== S.lost).length;
export const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();
export const tone = (name) => [...String(name)].reduce((n, c) => (n + c.charCodeAt(0)) % 5, 0);

// An SMS holds 160 plain letters, or 70 once it has Hindi, Kannada or emoji in it. Longer ones are sent in parts.
export function smsParts(text) {
  const plain = /^[\x20-\x7e\n\r]*$/.test(text), one = plain ? 160 : 70, many = plain ? 153 : 67;
  return !text.length ? 0 : text.length <= one ? 1 : Math.ceil(text.length / many);
}

// WhatsApp lets a business reply freely for 24 hours after the student's last WhatsApp message.
export function whatsappWindow(thread, now = Date.now()) {
  const last = [...thread].reverse().find((e) => e.ch === "whatsapp" && e.dir === "in");
  if (!last) return null;
  const left = last.ts + DAY - now;
  return left <= 0 ? { open: false, text: "It is over 24 hours since they wrote, so WhatsApp takes only a ready template." } : { open: true, text: `You can write freely for another ${left > HOUR ? `${Math.floor(left / HOUR)} h ` : ""}${Math.floor((left % HOUR) / 6e4)} min.` };
}

// Who to answer first, and anyone can check it: on their page this second, then whoever tried to call, then the longest wait.
const online = (l) => !!(l.online && l.wait), rang = (l) => !!l.wait && ["call", "video"].includes(l.wch);
export const nextUp = (a, b) => online(b) - online(a) || rang(b) - rang(a) || (b.wait > 0) - (a.wait > 0) || (a.wait || 0) - (b.wait || 0);

// The same student twice: two open records with one full name. A first name alone says nothing.
const full = (l) => l.name.trim().toLowerCase().split(/\s+/).join(" ");
export const pair = (a, b) => [a.id, b.id].sort().join(" ");
export const twinOf = (l, all, lost, apart) => (full(l).includes(" ") ? all.find((x) => x.id !== l.id && full(x) === full(l) && ![x, l].some((y) => y.stage === "Enrolled" || y.stage === lost) && !apart.has(pair(x, l))) : undefined);

// Students by the poster, the fair or the link that brought them, and how many of them joined.
export function came(leads) {
  const n = {}; for (const l of leads) if (PLACES[l.via]) { const c = (n[l.via] ||= [0, 0]); c[0]++; if (l.stage === "Enrolled") c[1]++; }
  return Object.entries(n).sort((a, b) => b[1][0] - a[1][0]).map(([k, [all, won]]) => [PLACES[k], all, won]);
}

export const lateHour = (now = Date.now()) => { const h = new Date(now).getHours(); return h >= 21 || h < 8; };

// The office plans follow-ups on the half hour, between these hours on the clock of this computer.
const FROM = 9.5, TO = 19, onDay = (t, h) => new Date(t).setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
export const halfHours = (day, now = Date.now()) => Array.from({ length: (TO - FROM) * 2 + 1 }, (_, i) => onDay(day, FROM + i / 2)).filter((t) => t > now);
// The same time of day, a day later. Nobody is ever moved to three in the morning.
export function nextDay(due, now = Date.now()) {
  const d = new Date(Math.max(due, now)), at = new Date(due), h = at.getHours() + at.getMinutes() / 60; d.setDate(d.getDate() + 1);
  return onDay(d, h >= 9 && h <= 20 ? h : 10);
}
// Ready follow-up times, always in the future and never at night.
export function followUps(now = Date.now()) {
  const at = (add, hour) => { const d = new Date(now); d.setDate(d.getDate() + add); d.setHours(hour, 0, 0, 0); return d.getTime(); };
  const toMonday = ((8 - new Date(now).getDay()) % 7) || 7, soon = now + HOUR, h = new Date(soon).getHours();
  const list = [...(h >= 9 && h < 20 ? [["In 1 hour", soon]] : []), ...(at(0, 18) > soon ? [["Today 6 pm", at(0, 18)]] : []), ["Tomorrow 10 am", at(1, 10)], ["Monday 10 am", at(toMonday, 10)], ["In 3 days", at(3, 10)]];
  return list.filter(([, t], i) => list.findIndex((x) => x[1] === t) === i);
}

export const SAVED = [
  ["fees", "Hi {name}, I can explain the {course} fees and the ways to pay. Would a quick call help?"],
  ["hostel", "Hostel is optional and billed separately from tuition. Shall I send you the room options?"],
  ["visit", "You are welcome to visit, {name}. Does a morning or an afternoon suit you better?"],
  ["documents", "For {course} we usually need your marksheets, an ID proof and a photo. I will send the exact list."],
  ["scholarship", "Your marks may qualify for a scholarship. Can you share your Class 12 percentage?"],
  ["apply", "Shall we start your {course} application today, {name}? It takes about ten minutes."],
  ["placements", "Happy to talk about placements, and your parents can join too. When is a good time?"],
  ["thanks", "You are welcome, {name}. Message me here any time."],
];
// The team's own wording, once somebody has changed these.
export const savedOf = (S) => S.saved || SAVED;
export const fill = (text, l) => text.replaceAll("{name}", l.guest ? "there" : l.name.split(" ")[0]).replaceAll("{course}", l.course === "Not decided" ? "your course" : l.course);
// A ready reply for each worry a student can have. The counsellor reads it before anything is sent.
const READY = { Fees: 0, Hostel: 1, Visit: 2, Documents: 3, Scholarship: 4, Dates: 5, Placements: 6 };
export const readyFor = (topic, l) => fill(SAVED[READY[topic]]?.[1] || "I will confirm the test format for {course} and send you the details today.", l);

// How many counsellors a college needs, from three things a person can guess: how many students ask, how often each is
// spoken to, and how long that takes. One counsellor talks for five hours a day, 25 days a month.
export const HOURS = 5, DAYS = 25, ONE_IN = 8, MONTHS = 3;
export const need = ({ enquiries, talks, minutes }) => Math.max(1, Math.ceil((enquiries * talks * minutes) / (HOURS * 60 * DAYS)));
export const asking = ({ seats, oneIn = ONE_IN, months = MONTHS }) => Math.round((seats * oneIn) / months);
export const team = (n) => (n <= 5 ? "1 to 5" : n <= 20 ? "6 to 20" : n <= 50 ? "21 to 50" : "More than 50");

// What a counsellor typed in a hurry, written out properly. Used where no AI is connected. It changes spelling, never the meaning.
const SHORT = { u: "you", ur: "your", r: "are", pls: "please", plz: "please", thx: "thanks", tmrw: "tomorrow", tmr: "tomorrow", tdy: "today", avlbl: "available", avail: "available", il: "I'll", ill: "I'll", im: "I'm", i: "I", dont: "don't", cant: "can't", msg: "message", ans: "answer", govt: "government", hw: "how", abt: "about", n: "and", wht: "what", wen: "when", docs: "documents", addm: "admission", uni: "university", mrng: "morning", eve: "evening", asap: "as soon as possible" };
export function tidy(text, first = "", note = false) {
  let t = String(text).replace(/\s+/g, " ").replace(/ ([,.?!])/g, "$1").trim().replace(/[\p{L}']+/gu, (w) => (Object.hasOwn(SHORT, w.toLowerCase()) && !(w === "R" || w === "N" || w === "U") ? SHORT[w.toLowerCase()] : w));
  if (!t) return "";
  if (!/[.?!।]$/.test(t)) t += ".";
  t = t.replace(/([.?!] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
  return note || !first || /^(hi|hello|dear|hey|good|namaste)\b/i.test(t) ? t[0].toUpperCase() + t.slice(1) : `Hi ${first}, ${t}`;
}

// ---------- the pipeline ----------
// How many of the students who reached a stage have gone past it. Students who said no are left out.
export const flow = (leads, stages) => stages.map((stage, i) => {
  const here = leads.filter((l) => l.stage === stage).length, past = leads.filter((l) => stages.indexOf(l.stage) > i).length, reached = here + past;
  return { stage, here, reached, on: i < stages.length - 1 && reached ? Math.round((past / reached) * 100) : null };
});
// How many days a stage should take at most. After that the student is stuck and their card says so.
export const LIMITS = [1, 3, 7, 7];
export function stay(l, stages, now = Date.now()) {
  const limit = LIMITS[stages.indexOf(l.stage)], time = Math.max(0, now - (l.since || l.touched || now));
  return { limit, days: Math.floor(time / DAY), text: time < 36e5 ? `${Math.max(1, Math.round(time / 6e4))} min` : time < DAY ? `${Math.floor(time / 36e5)} h` : `${Math.floor(time / DAY)} d`, stuck: !!limit && time > limit * DAY };
}
// Everyone's chance of joining, added up. A student who has enrolled counts as one.
export const likely = (leads, stages, lost, now = Date.now()) => Math.round(leads.reduce((sum, l) => sum + (l.stage === lost ? 0 : l.stage === stages.at(-1) ? 1 : score(l, stages, now).points / 100), 0) * 10) / 10;
// The one most useful thing to do for each student, the most urgent first. It only suggests. A person presses the button.
export function moves(leads, stages, lost, now = Date.now()) {
  const list = [], TALK = ["whatsapp", "sms", "email", "chat", "call", "video"];
  for (const l of leads) {
    if (!isOpen(l, lost) || (l.stop && !l.wait)) continue;
    const p = score(l, stages, now).points, n = l.n || {}, add = (rank, kind, why, to) => list.push({ id: l.id, kind, why, to, rank: rank + p });
    if (l.wait) { ["call", "video"].includes(l.wch) ? add(300, "call", "They tried to call you") : l.wch === "file" ? add(300, "reply", "They sent documents to check") : add(300, "reply", "They are waiting for an answer"); continue; }
    if (isLate(l, now)) { add(200, "due", "You planned to get back to them"); continue; }
    const met = n.walkin ? "They visited the office" : n.call || n.video ? "You have had a call" : "";
    if (l.stage === stages[1] && met) add(100, "stage", met, stages[2]);
    else if (l.stage === stages[0] && (met || TALK.reduce((s, k) => s + (n[k] || 0), 0) > 1)) add(100, "stage", met || "You have already spoken", stages[1]);
    else if (isCold(l, lost, now)) add(0, "chase", `Quiet for ${days(l.touched ?? now, now)} days`);
  }
  return list.sort((a, b) => b.rank - a.rank);
}

// What messages cost for a thousand applicants, at the prices the networks publish. The office's own share, hosting, is ₹0.
export const PRICES = { wa: 0.115, free: 1000, sms: 0.25 };
// How many counsellors the host’s free plan carries. `npm run cost` measures it again and fails if this is no longer true.
export const FREE_SEATS = 240;
// Under 18, and no parent has agreed yet: nobody may write or call.
export const young = (l) => !!l.consent?.minor && !l.consent.parent;
// Who a message reaches on this channel, who is left out and why, and what it costs before tax.
export function reach(list, ch, text = "", kind = "utility") {
  const why = (l) => (l.stop ? "asked for no contact" : young(l) ? "under 18, waiting for a parent" : ch === "email" ? (l.email ? "" : "no email yet") : l.phone ? "" : "no phone number yet"), go = list.filter((l) => !why(l)), out = {};
  for (const l of list) if (why(l)) out[why(l)] = (out[why(l)] || 0) + 1;
  return { go, skipped: Object.entries(out), cost: ch === "whatsapp" ? go.length * PRICE[kind] : ch === "sms" ? go.reduce((n, l) => n + smsParts(fill(text, l)), 0) * PRICES.sms : 0 };
}
export function perThousand({ wa, sms }) {
  const rows = [
    ["Hosting and database", `Free plan, up to about ${FREE_SEATS} counsellors`, 0],
    ["WhatsApp replies", `${(wa * 1000).toLocaleString("en-IN")} at ₹0.115, the first 1,000 each month free`, Math.round(Math.max(0, wa * 1000 - PRICES.free) * PRICES.wa)],
    ["SMS", `${(sms * 1000).toLocaleString("en-IN")} at ₹0.25`, Math.round(sms * 1000 * PRICES.sms)],
    ["Email", "Through the college’s own Gmail", 0], ["Web chat and browser calls", "Runs between the two browsers", 0], ["AI drafts and summaries", "Free daily allowance, then it stops", 0],
  ], total = rows.reduce((n, r) => n + r[2], 0);
  return { rows, total, each: Math.round(total / 10) / 100 };
}

// Ready answers for the questions students ask most. The counsellor can edit before sending.
export const first = (l) => l.name.split(" ")[0];
const any = (l) => (l.course === "Not decided" ? "your course" : l.course);
// Seats are never guessed: the real number is used when the manager has set it, and otherwise the counsellor offers to check.
const seatsLeft = (l, left) => { const n = left?.[l.course];
  if (l.course === "Not decided") return "Seats are different for each course. Which course are you thinking about?";
  if (n == null) return `I will check how many seats are left in ${l.course} and tell you today. Shall I help you with the form meanwhile?`;
  return n > 0 ? `There ${n === 1 ? "is 1 seat" : `are ${n} seats`} left in ${l.course}. Shall I help you apply today?` : `${l.course} is full right now. Would you like to hear about a course that still has seats?`; };
const ANSWERS = [
  [/\bseats?\b|vacan/i, seatsLeft],
  [/hostel/i, "Hostel is optional and billed separately from tuition. Shall I send you the room options?"],
  [/last date|deadline|apply/i, "I can check the last date for {course} and help you apply today. Shall we start?"],
  [/two parts|instal|pay|fee/i, "I can explain the fees and the payment options. Would you like a quick call?"],
  [/scholar|90%|marks/i, "Your marks may qualify for a scholarship. Shall I send you the conditions and the amounts?"],
  [/visit|campus|tour/i, "You are welcome to visit. Does a morning or an afternoon suit you better?"],
  [/placement|job/i, "Happy to talk about placements, and your parents can join too. When is a good time to call?"],
  [/document|need for/i, "Usually we need your marksheets, an ID proof and a photo. I will send the exact list for {course}."],
  [/\bcall|\bring\b|phone/i, "Sure. I can call you right here on this page, for free. Is now a good time?"],
  [/thank/i, "You are welcome. Shall I help you start the {course} application?"],
  [/test|exam|entrance/i, "I will confirm the test format for {course} and send you the details today."],
];
export const answers = (text, l, left) => ANSWERS.filter(([r]) => r.test(text || "")).map(([, a]) => (typeof a === "function" ? a(l, left) : a.replace("{course}", any(l))));
export const hello = (l) => `Hi${l.guest ? "" : " " + first(l)}, thanks for reaching out. How can I help you with ${any(l)}?`;

// ---------- Reports: counts, never names ----------
// "from" and "to" are days as a date box writes them, and both of them count.
export const narrow = (leads, f) => { const a = f.from ? new Date(f.from + "T00:00").getTime() : 0, z = f.to ? new Date(f.to + "T23:59:59.999").getTime() : Infinity; return leads.filter((l) => l.created >= a && l.created <= z && (!f.course || l.course === f.course) && (!f.owner || l.owner === f.owner) && (!f.stage || l.stage === f.stage) && (!f.source || l.source === f.source)); };
export function week(leads, now = Date.now()) {
  const between = (a, z) => leads.filter((l) => l.created > now - a * DAY && l.created <= now - z * DAY).length, n = between(7, 0), before = between(14, 7);
  return { now: n, before, change: before ? Math.round(((n - before) / before) * 100) : null };
}
// What a custom report can count. Each takes a list of students and gives one number.
export const COUNTS = {
  students: ["Students", (a) => a.length], joined: ["Enrolled", (a) => a.filter((l) => l.stage === "Enrolled").length],
  rate: ["Enrolled %", (a) => (a.length ? Math.round((a.filter((l) => l.stage === "Enrolled").length / a.length) * 100) : 0)],
  waiting: ["Waiting", (a) => a.filter((l) => l.wait).length], late: ["Overdue", (a) => a.filter((l) => isLate(l)).length],
};
// Rows by one thing, columns by another or by nothing, and in every box the counts that were asked for.
export function pivot(leads, by, across, want, order = []) {
  const count = (a) => want.map((k) => COUNTS[k][1](a)), group = (key) => { const m = new Map(); for (const l of leads) { const k = key(l) || "Not known"; m.has(k) ? m.get(k).push(l) : m.set(k, [l]); } return [...m].sort((a, b) => b[1].length - a[1].length || String(a[0]).localeCompare(b[0])); };
  const place = (k) => (order.indexOf(k) + 1 || 99), cols = across ? group(across).map(([k]) => k).sort((a, b) => place(a) - place(b)) : [];
  return { cols, rows: group(by).map(([name, a]) => ({ name, cells: cols.map((c) => count(a.filter((l) => (across(l) || "Not known") === c))), total: count(a) })), cells: cols.map((c) => count(leads.filter((l) => (across(l) || "Not known") === c))), total: count(leads) };
}
