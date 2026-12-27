// What a student worries about, and whether anyone has answered it. Plain rules over their own words, so every result can be
// checked by reading the conversation. The server uses the same rules to count worries for the whole office.
const HOUR = 36e5, DAY = 24 * HOUR;
const TOPICS = [["Fees", /\bfees?\b|\bpay|instal|two parts|\bcosts?\b|afford|\bloan/i], ["Hostel", /hostel|\brooms?\b|accommodation/i], ["Scholarship", /scholar|\bmarks\b|90%/i], ["Visit", /\bvisit|\btour\b/i], ["Placements", /placement|\bjobs?\b|salary|package/i], ["Dates", /last date|deadline|\bapply\b|applications? (?:are |is )?open|admissions? open/i], ["Documents", /documents?\b|marksheet|certificate|id proof/i], ["Exam", /\bexams?\b|entrance|\btest\b/i]];
export const NAMES = TOPICS.map(([k]) => k);
export const about = (text) => TOPICS.filter(([, r]) => r.test(text || "")).map(([k]) => k);
export const listed = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);

const TALK = ["call", "video"], talked = (e) => TALK.includes(e.ch) && !/not answered|no answer|not pick|missed/i.test(e.text);
// Coming to the front desk is not a question about visiting.
const asks = (e) => about(e.ch === "walkin" ? String(e.text).replace(/^visited the front desk/i, "") : e.text);
const theirs = (e) => e.dir === "in" && e.ch !== "file" && !TALK.includes(e.ch), ours = (e) => e.dir === "out" && !TALK.includes(e.ch) && e.who !== "EduCRM"; // an automatic reply answers nothing

// Each worry once, oldest first. It is answered when somebody writes about that same thing, or talks to them, after they last asked.
export function minds(thread) {
  const all = new Map();
  for (const e of thread) {
    if (theirs(e)) for (const topic of asks(e)) all.set(topic, { topic, first: all.get(topic)?.first ?? e.ts, ts: e.ts, open: true });
    else if (talked(e)) for (const m of all.values()) m.open = false;
    else if (ours(e)) for (const topic of about(e.text)) if (all.has(topic)) all.get(topic).open = false;
  }
  return [...all.values()].sort((a, b) => a.first - b.first);
}
export const parents = (thread) => thread.some((e) => theirs(e) && /\b(father|mother|dad|mom|mum|parents?|papa|mummy)\b/i.test(e.text));

// How it went with one student, up to `end`: the first answer, the longest wait, what stayed open, and that in one sentence.
export function story(thread, end = Date.now(), reason = "") {
  let since = null, first = null, wait = 0, waitAt = null, answered = 0;
  const gap = (to) => { if (since !== null && to - since > wait) { wait = to - since; waitAt = since; } };
  for (const e of thread) {
    if (theirs(e)) since ??= e.ts;
    else if (ours(e) || talked(e)) { if (since !== null) { first ??= e.ts - since; answered++; } gap(e.ts); since = null; }
  }
  gap(Math.max(end, since ?? end));
  const open = minds(thread).filter((m) => m.open).map((m) => m.topic), long = wait >= DAY ? `${Math.round(wait / DAY)} day${Math.round(wait / DAY) === 1 ? "" : "s"}` : `${Math.max(1, Math.round(wait / HOUR))} hours`;
  const verdict = !thread.some(theirs) ? "They never wrote to us, so we only know the reason that was given."
    : open.length ? `They asked about ${listed(open).toLowerCase()}, and nobody answered.${wait >= DAY ? ` The longest wait was ${long}.` : ""}`
    : wait >= DAY ? `Every question was answered, but once they waited ${long}.`
    : `Every question was answered in time.${reason ? ` So “${reason}” is likely the real reason.` : ""}`;
  return { first, wait, waitAt, open, answered, verdict };
}

// The office's biggest problems right now, worst first. Each one says how we know, and which students it is about.
export function findings(S, stats, now = Date.now()) {
  const live = S.leads.filter((l) => l.stage !== S.lost && l.stage !== S.stages.at(-1) && !l.stop), out = [], n = (k) => `${k} student${k === 1 ? "" : "s"}`;
  const open = live.filter((l) => stats.minds?.[l.id]?.open.length), by = {};
  for (const l of open) for (const t of stats.minds[l.id].open) by[t] = (by[t] || 0) + 1;
  if (open.length) out.push({ kind: "open", ids: open.map((l) => l.id), title: `${n(open.length)} asked something nobody answered`, why: "Most asked: " + listed(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, k]) => `${t.toLowerCase()} (${k})`)) + "." });
  const reach = S.stages.map((_, i) => S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length), falls = reach.slice(1).map((r, i) => [reach[i] - r, i]).filter(([, i]) => i > 0 && i < S.stages.length - 1).sort((a, b) => b[0] - a[0]);
  if (falls[0]?.[0] > 0) { const [, i] = falls[0], stuck = live.filter((l) => l.stage === S.stages[i]); if (stuck.length) out.push({ kind: "drop", ids: stuck.map((l) => l.id), title: `Most students stop at ${S.stages[i]}`, why: `${reach[i]} got that far, but only ${reach[i + 1]} went on to ${S.stages[i + 1]}.` }); }
  const late = live.filter((l) => !l.wait && l.due && l.due < now);
  if (late.length) out.push({ kind: "late", ids: late.map((l) => l.id), title: `${n(late.length)} ${late.length === 1 ? "was" : "were"} promised a call that did not happen`, why: "The follow-up time has passed." });
  const slow = S.staff.filter((s) => s.role === "counsellor" && stats.reply?.[s.id] > DAY).sort((a, b) => stats.reply[b.id] - stats.reply[a.id])[0];
  if (slow) { const theirs1 = live.filter((l) => l.owner === slow.id && l.wait); if (theirs1.length) out.push({ kind: "slow", ids: theirs1.map((l) => l.id), title: `${slow.name.split(" ")[0]} takes ${(stats.reply[slow.id] / DAY).toFixed(1)} days to answer first`, why: `${n(theirs1.length)} of theirs ${theirs1.length === 1 ? "is" : "are"} waiting now.` }); }
  return out;
}
