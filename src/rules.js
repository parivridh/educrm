// What the office does by itself: a new student nobody answers goes to another counsellor, a quiet one gets a friendly word, and a
// visit gets a reminder the evening before. This file only decides who and when. The office does the rest and writes it in the log.
const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, IST = 5.5 * HOUR;
export const CHOICES = { first: [15, 30, 60, 120], chase: [2, 3, 5, 7] }; // minutes, and days
export const START = { first: { on: true, after: 30 }, chase: { on: true, after: 3 }, visit: { on: true } };

// Nobody gets a message at night: anything due between eight in the evening and nine in the morning waits until nine. Indian time.
export const awake = (ts) => { const d = new Date(ts + IST), h = d.getUTCHours(); if (h >= 9 && h < 20) return ts; d.setUTCHours(9, 0, 0, 0); return d.getTime() - IST + (h >= 20 ? DAY : 0); };
export const eveBefore = (ts) => { const d = new Date(ts + IST); d.setUTCHours(18, 0, 0, 0); return d.getTime() - IST - DAY; };

// `rules.since` is when they were switched on, so that they never reach back into the past. `free` are the counsellors at their desks.
export function plan(rules, leads, { moved = {}, asked = {}, visits = {} }, now, free) {
  const out = { move: [], chase: [], visit: [], next: 0 }, later = (at) => { if (!out.next || at < out.next) out.next = at; };
  for (const l of leads) {
    if (l.stop || l.erased) continue;
    if (rules.first?.on && l.stage === "New" && l.wait >= rules.since && !moved[l.id]) {
      const at = l.wait + rules.first.after * MIN;
      if (at > now) later(at); else if (free.some((id) => id !== l.owner)) out.move.push(l);
    }
    if (rules.chase?.on && ["Contacted", "Counselling"].includes(l.stage) && !l.wait && l.touched >= rules.since && !(asked[l.id] >= l.touched)) {
      const at = awake(l.touched + rules.chase.after * DAY); if (at > now) later(at); else if (awake(now) === now) out.chase.push(l); else later(awake(now));
    }
    const v = visits[l.id];
    if (rules.visit?.on && v && v.at === l.due && v.set < eveBefore(v.at) && v.at > now) { const at = eveBefore(v.at); if (at > now) later(at); else out.visit.push(l); }
  }
  return out;
}
