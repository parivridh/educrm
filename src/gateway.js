// The one gateway. Every provider speaks its own format; each adapter turns that
// format into the same message: { channel, from: { phone, email, name }, text, meta }.
// Adding a provider means adding one adapter. Nothing else in the CRM changes.

export const UNNAMED = "New enquiry"; // a first call or SMS brings a number, but no name
export const CHANNELS = ["whatsapp", "sms", "email", "call", "chat", "video", "walkin", "form"];

export const adapters = {
  // Meta WhatsApp Cloud API webhook
  whatsapp(p) {
    const v = p.entry[0].changes[0].value;
    return { from: { phone: v.messages[0].from, name: v.contacts?.[0]?.profile?.name }, text: v.messages[0].text.body };
  },
  // Common Indian SMS providers post sender + message
  sms: (p) => ({ from: { phone: p.sender }, text: p.message }),
  // Inbound email parse
  email(p) {
    const from = String(p.from), email = from.match(/<([^<>\s]+@[^<>\s]+)>/)?.[1] || from.match(/[^\s"<>]+@[^\s"<>]+/)?.[0] || from;
    return { from: { email, name: from.split("<")[1] ? from.split("<")[0].replace(/"/g, "").trim() : "" }, text: `${p.subject}\n${p.text}${p.attachments?.length ? `\nAttached: ${p.attachments.map((a) => a.filename).join(", ")}` : ""}` };
  },
  // Cloud telephony call report
  call: (p) => ({
    from: { phone: p.CallFrom },
    text: p.Status === "completed" ? `Incoming call, ${fmtDuration(p.Duration)}${p.Transcript ? `\n${p.Transcript}` : ""}` : "Missed call",
    meta: { duration: Number(p.Duration || 0), missed: p.Status !== "completed" },
  }),
  // The chat box on the college's website
  chat: (p) => ({ from: { email: p.visitor.email, name: p.visitor.name }, text: p.message }),
  video: (p) => ({
    from: { email: p.participant.email, phone: p.participant.phone },
    text: `Video session, ${fmtDuration(p.duration)}`,
    meta: { duration: p.duration },
  }),
};

export const fmtDuration = (s) => `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")} sec`;

export function normalise(channel, payload) {
  const adapter = Object.hasOwn(adapters, channel) && adapters[channel];
  if (!adapter) throw new Error("Unknown channel");
  const m = adapter(payload);
  return { channel, meta: {}, ...m, text: String(m.text || "").slice(0, 1500) };
}

// Builds the same payload a real provider would send, for the demo simulator.
export function providerPayload(channel, { phone, email, name, text, file, heard, missed }) {
  switch (channel) {
    case "whatsapp":
      return { object: "whatsapp_business_account", entry: [{ changes: [{ value: { contacts: [{ profile: { name } }], messages: [{ from: phone, type: "text", text: { body: text } }] } }] }] };
    case "sms":
      return { sender: phone, message: text };
    case "email":
      return { from: `"${name}" <${email}>`, subject: "Admission question", text, attachments: file ? [{ filename: file }] : [] };
    case "call":
      return missed ? { CallFrom: phone, Status: "no-answer", Duration: 0 } : { CallFrom: phone, Status: "completed", Duration: 60 + Math.floor(Math.random() * 300), Transcript: heard };
    case "chat":
      return { visitor: { name, email }, message: text };
    case "video":
      return { participant: { email, phone }, duration: 300 + Math.floor(Math.random() * 900) };
  }
  throw new Error("Unknown channel");
}

// ---------- keeping contact details in ----------
// Digits written as words, in English and in Hindi (both scripts).
const WORDS = Object.fromEntries("zero oh shunya शून्य|one ek एक|two do दो|three teen तीन|four char chaar चार|five panch paanch पांच पाँच|six chhe cheh छह छः|seven saat सात|eight aath आठ|nine nau नौ".split("|").flatMap((w, i) => w.split(" ").map((x) => [x, i])));
const TIMES = { double: 2, triple: 3, डबल: 2, ट्रिपल: 3 }, EACH = new RegExp(Object.keys(WORDS).sort((x, y) => y.length - x.length).join("|"), "g"), GLUED = new RegExp(`^(?:${EACH.source}|\\d)+$`);
// First digit of each Indian and Arabic number block, so ९८७६ and ೯೮೭೬ count as 9876.
const ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];
// One spelling for look-alikes: ９ ⑨ ⁹ and the keycap emoji all become 9, and invisible letters go.
export const plain = (t) => String(t ?? "").normalize("NFKC").replace(/[\u200b-\u200f\u2060\ufeff\u00ad\ufe00-\ufe0f\u20d0-\u20ff]/g, "").replace(/\p{Nd}/gu, (c) => { const n = c.codePointAt(0), z = ZEROS.find((x) => n >= x && n < x + 10); return z ? String(n - z) : c; });
const spelled = (t) => {
  let times = 1;
  return t.toLowerCase().split(/([^\p{L}\p{M}\d]+)/u).map((w) => {
    if (Object.hasOwn(TIMES, w)) { times = TIMES[w]; return ""; }
    if (!GLUED.test(w)) { if (/\p{L}/u.test(w)) times = 1; return w; }
    const d = w.replace(EACH, (x) => WORDS[x]).repeat(times); times = 1; return d;
  }).join("");
};
// Everyday numbers that are not part of a phone number: money, years, dates, times and percentages.
const DAY = "(?:0?[1-9]|[12]\\d|3[01])", MONTH = "(?:0?[1-9]|1[0-2])";
const EVERYDAY = new RegExp([
  "(?:₹|\\brs\\.?|\\binr)\\s*\\d[\\d,]{0,9}[05]0\\b(?!\\s?\\d)", // ₹1,25,000
  "(?<![\\d,])\\d{1,3}(?:,\\d{2,3}){1,3}(?<=[05]0)(?!,?\\d)", // 1,25,000
  "(?<!\\d[\\s.-]?)\\b[1-9]\\d{1,3}(?:00|50)\\b(?:\\s*/-)?(?![\\s.-]?\\d)", // 62500 or 5000/-
  `(?<![\\d/.-])${DAY}\\s?[/.-]\\s?${MONTH}\\s?[/.-]\\s?(?:20)?[2-4]\\d(?![/.-]?\\d)`, // 12-01-2027
  "(?<!\\d)(?:[01]?\\d|2[0-3])[:.][0-5]\\d(?!\\d)(?:\\s*[ap]\\.?m\\b)?", // 10:30 am
  "(?<!\\d)20[2-4]\\d(?:\\s?[-–/]\\s?(?:20)?[2-4]\\d(?!\\d))?(?![\\s-]?\\d)", // 2026-27
  `(?<![\\d/.-]\\s?)(?=\\d{2}[/.-]\\d|\\d[/.-]\\d{2})${DAY}[/.-]${MONTH}(?!\\s?[/.-]?\\d)`, // 15/01
  "\\b\\d{1,2}\\s*[ap]\\.?m\\b", "\\b\\d{1,3}(?:\\.\\d+)?\\s*%",
].join("|"), "gi");
const everyday = (t) => t.replace(EVERYDAY, " ");
// Digits with no letters in between, whatever else is put there, and digits with a stray letter or two in every gap.
const RUN = /\d(?:[^\p{L}\p{M}\d]{0,12}\d)+/gu, LONG = /\d(?:[^\p{L}\p{M}\d]{0,12}\d){9,}|\d(?:\P{Nd}{0,2}\d){9,}/gu;
const digits = (t) => t.replace(/\D/g, "");
const EMAIL = new RegExp([
  "(?<![\\w.+-])[\\w.+-]+\\s?(?:@|[([{]\\s?at\\s?[)\\]}])\\s?[\\w-]+(?:\\s?\\.\\s?|\\s?[([{]\\s?dot\\s?[)\\]}]\\s?|\\s+dot\\s+)[\\w.-]+", // a@b.com, a (at) b (dot) com
  "(?<![^\\s@])[^\\s@]{2,}@(?=\\p{L})[^\\s@]{2,}", // name@bank
  "(?<![\\w.+-])(?=[\\w+-]*[\\d._])[\\w.+-]+\\s+at\\s+(?:gmail|yahoo|outlook|hotmail|rediff(?:mail)?|icloud|proton(?:mail)?)\\b", // riya.k at gmail
  "(?<![\\w.+-])[\\w.+-]+\\s+at\\s+[\\w-]+\\s+dot\\s+(?:com|in|org|net|co)\\b", // riya at gmail dot com
].join("|"), "giu");

// True when text carries a phone number or email, however it is written.
export function leaksContact(text) {
  const t = plain(text), e = everyday(t);
  return !!t.match(EMAIL) || [e, spelled(e)].some((x) => x.match(LONG));
}
// True for seven to nine digits together. That may be a form number, or most of a phone number.
export const longNumber = (text) => { const e = everyday(plain(text)); return [e, spelled(e)].some((x) => (x.match(RUN) || []).some((r) => digits(r).length >= 7)); };

// Catches a number sent in pieces: "98765", then "43210". Messages that are mostly digits count in full. Inside
// sentences, the numbers have to add up to exactly one Indian mobile number.
const pieces = (t) => { const p = spelled(everyday(plain(t))), d = digits(p); return d.length >= 2 && d.length >= p.replace(/[\s\d]/g, "").length ? d : ""; };
export function leaksInPieces(texts) {
  if (pieces(texts.at(-1)) && texts.map(pieces).join("").length >= 10) return true;
  const runs = texts.map((t) => (spelled(everyday(plain(t))).match(RUN) || []).map(digits).filter((d) => d.length > 2)), before = runs.slice(0, -1).flat(), all = [...before, ...runs.at(-1)];
  return all.some((_, i) => all.some((_, j) => j >= before.length && j > i && /^(?:91|0)?[6-9]\d{9}$/.test(all.slice(i, j + 1).join(""))));
}

// ---------- stop and start ----------
// One word ends all contact, on any channel and in the student's own language. It only counts when the message says nothing
// else, so "is there a bus stop near the campus?" stops nobody. An email counts by its subject or its first line.
const bare = (t) => plain(t).toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{M}]+/gu, " ").trim().replace(/^(?:please|pls|plz|kindly|कृपया|ದಯವಿಟ್ಟು) | (?:please|pls|plz|now)$/g, "");
const speech = (list) => new Map(Object.entries(list).flatMap(([lang, t]) => t.split("|").map((x) => [bare(x), lang])));
const STOP = speech({
  en: "stop|stop it|stop all|stop messages|stop messaging|stop messaging me|stop calling|stop calling me|stop contacting me|unsubscribe|opt out|remove me|do not contact me|dont contact me|do not message me|dont message me|do not call me|dont call me|no more messages",
  hi: "बंद करो|बंद करें|बंद कीजिए|बन्द करो|रोको|संपर्क मत करो|संपर्क न करें|मैसेज मत करो|मैसेज बंद करो|मत भेजो|band karo|band karen|band kijiye|message band karo|message mat karo|mat bhejo|contact mat karo",
  kn: "ನಿಲ್ಲಿಸಿ|ನಿಲ್ಲಿಸು|ಸಂಪರ್ಕಿಸಬೇಡಿ|ಸಂದೇಶ ಕಳುಹಿಸಬೇಡಿ|ಕರೆ ಮಾಡಬೇಡಿ|nillisi|message madabedi|call madabedi",
}), START = speech({
  en: "start|start again|yes start|restart|unstop|subscribe",
  hi: "शुरू करो|शुरू करें|शुरू|फिर शुरू करो|चालू करो|shuru karo|shuru karen|chalu karo",
  kn: "ಪ್ರಾರಂಭಿಸಿ|ಆರಂಭಿಸಿ|ಶುರು ಮಾಡಿ|prarambhisi|shuru madi",
});
const heard = (list, text, channel) => (channel === "email" ? String(text).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 2) : [text]).map((x) => list.get(bare(x))).find(Boolean) || "";
export const stopWord = (text, channel) => heard(STOP, text, channel);
export const startWord = (text, channel) => heard(START, text, channel);

// What the office answers by itself, in three languages. A person always answers the question itself.
export const MACHINE = "EduCRM", tongue = (lang) => ({ Hindi: "hi", Kannada: "kn" })[lang] || "en";
export { REPLIES } from "../public/js/templates.js";

// Students may type a number into a chat. Staff see it masked.
export const redact = (text) => {
  if (!leaksContact(text)) return String(text ?? "");
  const out = plain(text).replace(EMAIL, "[email hidden]").replace(LONG, "[number hidden]");
  return leaksContact(out) ? "[message hidden: it contained contact details]" : out;
};

export const cleanPhone = (p) => {
  const d = digits(plain(p)).replace(/^0+/, "");
  return d.length === 10 ? "91" + d : d;
};
export const maskPhone = (p) => (p ? `+${p.slice(0, 2)} ${p[2]}•••• •••${p.slice(-2)}` : "");
export const maskEmail = (e) => (e ? `${e[0]}•••••@${e.split("@")[1]?.[0] || ""}•••` : "");
