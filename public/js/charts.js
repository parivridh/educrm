// Two pages of Reports. Charts: the students on the list, counted by whatever you pick, one colour to a bar, and the students behind each bar.
// Team: everybody on the left, best first, and everything about the person you press on the right.
import { $, $$, esc, icon, CH, cameBy } from "./ui.js";
import { isLate, waitLevel } from "./insights.js";
import { avatar, waited } from "./today.js";
import * as B from "./boss.js";

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const TALLY = [
  ["stage", "Stage", (l) => l.stage], ["course", "Course", (l) => l.course], ["source", "Came by", (l) => cameBy(l.source)], ["owner", "Counsellor", (l, S) => S.staff.find((s) => s.id === l.owner)?.name || "Nobody"],
  ["lost", "Why they left", (l, S) => (l.stage === S.lost ? l.lost || "No reason given" : "")], ["wait", "Time waiting", (l) => { const h = l.wait && (Date.now() - l.wait) / 36e5; return !h ? "" : h < 1 ? "Under 1 hour" : h < 6 ? "1 to 6 hours" : h < 24 ? "6 to 24 hours" : "Over a day"; }], ["city", "Town", (l) => l.city || "Not given"], ["lang", "Language", (l) => l.lang],
];
const ORDER = { stage: (S) => [...S.stages, S.lost], wait: () => ["Under 1 hour", "1 to 6 hours", "6 to 24 hours", "Over a day"] };
// Name, how many, share in %, and the students. The biggest first, except where the order has a meaning of its own.
export function count(S, by) {
  const get = TALLY.find((t) => t[0] === by)[2], map = new Map();
  for (const l of S.leads) { const k = get(l, S); if (k) map.set(k, [...(map.get(k) || []), l.id]); }
  const n = [...map.values()].reduce((a, x) => a + x.length, 0), list = [...map].map(([name, ids]) => ({ name, n: ids.length, part: Math.round((ids.length / n) * 1000) / 10, ids }));
  const fixed = ORDER[by]?.(S); return list.sort((a, b) => (fixed ? fixed.indexOf(a.name) - fixed.indexOf(b.name) : b.n - a.n || (a.name > b.name ? 1 : -1)));
}
const nice = (top) => { const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000].find((s) => s * 5 >= top) || Math.ceil(top / 5); return Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step); };

let by = "stage", chosen = "";
export function charts(el, S, st, app) {
  const list = count(S, by), all = list.flatMap((x) => x.ids), ticks = nice(Math.max(1, ...list.map((x) => x.n))), top = ticks.at(-1), picked = list.find((x) => x.name === chosen);
  const label = TALLY.find((t) => t[0] === by)[1], ids = picked ? picked.ids : all;
  el.innerHTML = `<section class="bx wide cx"><div class="cx-t" role="group" aria-label="Count students by">${TALLY.map(([k, n]) => `<button type="button" data-by="${k}" aria-pressed="${k === by}">${n}</button>`).join("")}</div>
    <div class="cx-h"><p>${icon("chart")}<b>${label}</b>${picked ? `<button type="button" class="btn line" data-none>${esc(picked.name)}${icon("close")}</button>` : "<span>Press a bar to pick it</span>"}</p><button type="button" class="btn main" data-see ${ids.length ? "" : "disabled"}>View ${plural(ids.length, "student", "students")}</button></div>
    ${list.length ? `<div class="cx-p"><div class="gy" aria-hidden="true">${ticks.map((t) => `<i style="bottom:${(t / top) * 100}%"><em>${t}</em></i>`).join("")}</div>${list.map((x, i) => `<button type="button" data-bar="${i}" class="h${i % 12}${picked && picked !== x ? " off" : ""}" aria-label="${x.n} ${esc(x.name)}"><b style="bottom:${(x.n / top) * 100}%">${x.n}</b><i style="height:${(x.n / top) * 100}%"></i><span>${esc(x.name)}</span></button>`).join("")}</div>` : `<p class="fine cx-0">Nobody here fits. That is good news.</p>`}</section>
    ${list.length ? `<section class="bx wide cx-l"><ul>${list.map((x, i) => `<li><button type="button" data-bar="${i}"><i class="h${i % 12}"></i><span>${esc(x.name)}</span><b>${x.n}</b><em>${x.part}%</em></button></li>`).join("")}</ul></section>` : ""}`;
  const again = (sel) => { charts(el, S, st, app); $(sel, el)?.focus(); };
  $$("[data-by]", el).forEach((b) => (b.onclick = () => { by = b.dataset.by; chosen = ""; el.classList.add("draws"); setTimeout(() => el.classList.remove("draws"), 1200); again(`[data-by=${by}]`); }));
  $$("[data-bar]", el).forEach((b) => (b.onclick = () => { const x = list[b.dataset.bar]; chosen = chosen === x.name ? "" : x.name; again(`.cx-p [data-bar="${b.dataset.bar}"]`); }));
  const none = $("[data-none]", el); if (none) none.onclick = () => { chosen = ""; again("[data-see]"); };
  $("[data-see]", el).onclick = () => app.go("students", { ids, name: picked ? `${label}: ${picked.name}` : `Every student, by ${label.toLowerCase()}` });
}

// ---------- the leaderboard ----------
const SORTS = { won: ["Most enrolled", (a, b) => b.won - a.won || b.applied - a.applied], open: ["Most students", (a, b) => b.open - a.open], fast: ["Fastest reply", (a, b) => (a.reply ?? 9e15) - (b.reply ?? 9e15)], wait: ["Most waiting", (a, b) => b.wait - a.wait] };
export function table(S, st) {
  return S.staff.filter((s) => s.role === "counsellor").map((c) => {
    const m = S.leads.filter((l) => l.owner === c.id), live = m.filter((l) => l.stage !== "Enrolled" && l.stage !== S.lost), is = (f) => live.filter(f);
    const waiting = is((l) => l.wait).sort((a, b) => a.wait - b.wait), late = is((l) => isLate(l)), idle = is((l) => !l.due && !l.wait && !l.stop), applied = m.filter((l) => l.stage === "Applied"), won = m.filter((l) => l.stage === "Enrolled"), gone = m.filter((l) => l.stage === S.lost);
    return { c, m, live, waiting, late, idle, appliedList: applied, wonList: won, gone, open: live.length, wait: waiting.length, applied: applied.length, won: won.length, reply: st?.reply[c.id], used: st?.used[c.id] || {} };
  });
}
let who = "", sort = "won", find = "";
export function team(el, S, st, app) {
  const all = table(S, st).sort(SORTS[sort][1]), rows = all.filter((r) => !find || r.c.name.toLowerCase().includes(find)), sum = (k) => all.reduce((a, r) => a + r[k], 0); if (!all.length) return (el.innerHTML = `<p class="fine wide">Nobody is in the team yet.</p>`);
  const now = all.find((r) => r.c.id === who) || all[0], c = now.c, state = c.locked ? ["bad", "Locked"] : c.online ? ["good", "Online"] : ["", "Offline"], typed = document.activeElement?.id === "tmq" ? document.activeElement.selectionStart : -1;
  const line = (pic, name, list, tone = "") => { const n = Array.isArray(list) ? list.length : list, go = Array.isArray(list) && n; return `<li><${go ? `button type="button" data-list="${esc(name)}"` : "div"}>${icon(pic)}<span>${name}</span><b class="${n && n !== "–" ? tone : ""}">${n}</b>${go ? icon("back") : ""}</${go ? "button" : "div"}></li>`; };
  const group = (name, body) => (body ? `<h3>${name}</h3><ul class="tm-g">${body}</ul>` : ""), used = Object.entries(now.used).sort((a, b) => b[1] - a[1]);
  const lists = { "Open students": now.live, Applied: now.appliedList, Enrolled: now.wonList, "Not joining": now.gone, "Waiting for a reply": now.waiting, "Overdue follow-ups": now.late, "No next step": now.idle };
  el.innerHTML = `<section class="tm wide"><div class="tm-l"><header><label class="field1">${icon("search")}<input type="search" id="tmq" placeholder="Search the team" value="${esc(find)}" aria-label="Search the team"></label><select id="tms" aria-label="Order">${Object.entries(SORTS).map(([k, [n]]) => `<option value="${k}" ${k === sort ? "selected" : ""}>${n}</option>`).join("")}</select></header>
      <div class="tm-c tm-all"><p>${icon("people")}<b>Whole team</b><em>${plural(all.length, "person", "people")}</em></p><dl><div><dd>${sum("open")}</dd><dt>Open</dt></div><div><dd>${sum("applied")}</dd><dt>Applied</dt></div><div><dd>${sum("won")}</dd><dt>Enrolled</dt></div></dl></div>
      ${rows.map((r) => `<button type="button" class="tm-c" data-tm="${r.c.id}" aria-pressed="${r === now}"><p>${avatar(r.c.name)}<b>${esc(r.c.name)}</b><em class="${r.wait ? "warn" : ""}">${r.wait ? `${r.wait} waiting` : "Nobody waiting"}</em></p><dl><div><dd>${r.open}</dd><dt>Open</dt></div><div><dd>${r.applied}</dd><dt>Applied</dt></div><div><dd>${r.won}</dd><dt>Enrolled</dt></div></dl><i class="rk r${all.indexOf(r) + 1}">#${all.indexOf(r) + 1}</i></button>`).join("") || `<p class="fine">Nobody by that name.</p>`}</div>
    <div class="tm-r"><header>${avatar(c.name)}<div><h2>${esc(c.name)}</h2><p><i class="${state[0]}"></i>${state[1]}${c.langs?.length ? `, speaks ${esc([].concat(c.langs).join(", "))}` : ""}</p></div><button type="button" class="btn line" data-pipe>Open their pipeline${icon("arrow")}</button></header>
      ${group("Students", line("people", "Open students", now.live) + line("file", "Applied", now.appliedList) + line("cap", "Enrolled", now.wonList, "good") + line("close", "Not joining", now.gone))}
      ${group("Needs attention", line("inbox", "Waiting for a reply", now.waiting, "warn") + line("alert", "Overdue follow-ups", now.late, "bad") + line("calendar", "No next step", now.idle))}
      ${group("Replies", line("clock", "Usual first reply", st ? (now.reply == null ? "–" : B.span(now.reply)) : "…") + line("pulse", "Longest wait right now", now.waiting[0] ? waited(now.waiting[0].wait) : "–", now.waiting[0] ? ({ red: "bad", amber: "warn" })[waitLevel(now.waiting[0].wait)] || "" : ""))}
      ${group("Messages and calls", used.map(([k, n]) => line(k, CH[k] || k, n)).join(""))}</div></section>`;
  const again = () => team(el, S, st, app);
  $$("[data-tm]", el).forEach((b) => (b.onclick = () => { who = b.dataset.tm; const y = $(".tm-l", el).scrollTop; again(); $(".tm-l", el).scrollTop = y; $(`[data-tm="${who}"]`, el)?.focus({ preventScroll: true }); $(".tm-r", el).classList.add("in"); }));
  $$("[data-list]", el).forEach((b) => (b.onclick = () => app.go("students", { ids: lists[b.dataset.list].map((l) => l.id), name: `${c.name.split(" ")[0]}: ${b.dataset.list.toLowerCase()}` })));
  $("[data-pipe]", el).onclick = () => app.go("pipeline", { who: c.id });
  $("#tms", el).onchange = (e) => { sort = e.target.value; again(); $("#tms", el).focus(); };
  const q = $("#tmq", el); q.oninput = () => { find = q.value.trim().toLowerCase(); again(); }; if (typed >= 0) { q.focus(); q.setSelectionRange(typed, typed); }
}
