// Plain rules that anyone can read, worked out on the screen from what it already has. No model, no guessing.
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
export const dueToday = (l, now = Date.now()) => !!(l.due && new Date(l.due).toDateString() === new Date(now).toDateString());

const TOPICS = [["Fees", /fee|pay|instal|two parts|cost/i], ["Hostel", /hostel|room|stay/i], ["Scholarship", /scholar|marks|90%/i], ["Visit", /visit|campus|tour/i], ["Placements", /placement|job|salary|package/i], ["Dates", /last date|deadline|apply|admission open/i], ["Documents", /document|marksheet|certificate/i], ["Exam", /exam|entrance|test/i]];
export const topics = (text) => TOPICS.filter(([, r]) => r.test(text || "")).map(([k]) => k);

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
  return left <= 0 ? { open: false, text: "Templates only after 24 h" } : { open: true, text: `WhatsApp window closes in ${left > HOUR ? `${Math.floor(left / HOUR)} h ` : ""}${Math.floor((left % HOUR) / 6e4)} min.` };
}

export const lateHour = (now = Date.now()) => { const h = new Date(now).getHours(); return h >= 21 || h < 8; };

// Ready follow-up times, always in the future.
export function followUps(now = Date.now()) {
  const at = (add, hour) => { const d = new Date(now); d.setDate(d.getDate() + add); d.setHours(hour, 0, 0, 0); return d.getTime(); };
  const toMonday = ((8 - new Date(now).getDay()) % 7) || 7;
  return [["In 1 hour", now + HOUR], ...(at(0, 18) > now + HOUR ? [["Tonight 6 pm", at(0, 18)]] : []), ["Tomorrow 10 am", at(1, 10)], ["Monday", at(toMonday, 10)], ["In 3 days", now + 3 * DAY]];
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
