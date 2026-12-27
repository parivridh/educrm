// A question in plain words, such as "BBA students from Kochi waiting over 2 days". It is matched against what is on the screen by
// rules, on this computer. Whatever it did not understand is said, so nobody trusts an answer to a different question.
import { score, isLate, dueToday, days } from "./insights.js";
const HOUR = 36e5, plain = (t) => String(t).toLowerCase().replace(/[.’']/g, "");
const FILLER = new Set("a an the of in on at is are was were to for and with who whose which what how many much show me find list all any every student students lead leads people one ones from has have been that their them they do does did i we my our us this there please count number still currently get give now right over more than since course courses reply answer an by taking want wants wanting studying doing s ka se ke".split(" "));

export function ask(text, S, now = Date.now()) {
  let q = ` ${plain(text).replace(/[^\p{L}\p{M}\p{N}% ]+/gu, " ").replace(/\s+/g, " ").trim()} `; const tests = [], said = [];
  const open = (l) => l.stage !== S.lost && l.stage !== S.stages.at(-1);
  const take = (re, fn) => { const m = q.match(re); if (!m) return false; q = q.replace(m[0], " , "); fn(m); return true; };
  const add = (words, test) => { said.push(words); tests.push(test); };
  const escaped = (w) => plain(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), any = (list) => list.filter(Boolean).sort((a, b) => b.length - a.length).map(escaped).join("|");
  // Several of the same kind mean "or": BBA and MBA students.
  const oneOf = (list, get, label) => { const names = any(list); if (!names) return; const hit = []; while (take(new RegExp(` (${names}) `), (m) => hit.push(list.find((x) => plain(x) === m[1])))); if (hit.length) add(label(hit), (l) => hit.includes(get(l))); };

  const last = S.stages.at(-1).toLowerCase(), LOSTW = "not joining|lost|dropped out|left us|not coming";
  take(new RegExp(` not (?:yet )?${last} `), () => add(`not ${last}`, (l) => l.stage !== S.stages.at(-1)));
  take(new RegExp(` (?:${LOSTW}) `), () => add("not joining", (l) => l.stage === S.lost));
  const span = (m) => +m[1] * (/^h/.test(m[2]) ? HOUR : /^w/.test(m[2]) ? 168 * HOUR : 24 * HOUR), unit = (m) => `${m[1]} ${/^h/.test(m[2]) ? "hour" : /^w/.test(m[2]) ? "week" : "day"}${+m[1] === 1 ? "" : "s"}`;
  take(/ wait(?:ing|ed)? (?:for )?(?:over |more than |longer than |since )?(\d+) (h\w*|days?|d|weeks?) /, (m) => add(`waiting over ${unit(m)}`, (l) => open(l) && l.wait && now - l.wait > span(m))) || take(/ (?:wait(?:ing|ed)?|unanswered|not answered) /, () => add("waiting for a reply", (l) => open(l) && !!l.wait));
  take(/ quiet (?:for )?(?:over |more than )?(\d+) (h\w*|days?|d|weeks?) /, (m) => add(`quiet for ${unit(m)}`, (l) => open(l) && now - (l.touched ?? now) >= span(m))) || take(/ quiet /, () => add("quiet for 3 days", (l) => open(l) && !l.wait && days(l.touched ?? now, now) >= 3));
  take(/ (?:overdue|late|missed) (?:follow ?ups? )?/, () => add("follow-up overdue", (l) => open(l) && isLate(l, now)));
  take(/ (?:due |follow ?ups? )(?:today )/, () => add("follow-up today", (l) => open(l) && dueToday(l, now)));
  take(/ (hot|warm|cold) /, (m) => add(m[1], (l) => open(l) && score(l, S.stages, now).label.toLowerCase() === m[1]));
  take(/ (?:no|without)(?: a)? (?:phone )?numbers? /, () => add("no phone number yet", (l) => !l.phone));
  take(/ online /, () => add("online now", (l) => !!l.online));
  oneOf(S.stages, (l) => l.stage, (h) => h.join(" or ").toLowerCase());
  oneOf(S.courses, (l) => l.course, (h) => h.join(" or "));
  oneOf([...new Set(S.leads.map((l) => l.city))], (l) => l.city, (h) => "from " + h.join(" or "));
  oneOf(S.langs, (l) => l.lang, (h) => "speaks " + h.join(" or "));
  const staff = S.staff.filter((s) => s.role === "counsellor"), firsts = staff.map((s) => plain(s.name.split(" ")[0]));
  take(new RegExp(` (${any(firsts) || "-"})s? `), (m) => { const s = staff[firsts.indexOf(m[1])]; add(`with ${s.name.split(" ")[0]}`, (l) => l.owner === s.id); });
  if (!tests.length) return null;
  const skipped = q.replace(/,/g, " ").split(/\s+/).filter((w) => w && !FILLER.has(w));
  return { ids: S.leads.filter((l) => tests.every((t) => t(l))).map((l) => l.id), said: said.join(", "), skipped };
}
