// The workspace: a to-do list of your own, who to call today, a fee plan that goes straight into a message, targets, and the office's
// notice board. Notices and targets are set by a team lead or the manager.
import { $, $$, esc, icon, ago, until, toast } from "./ui.js";
import * as A from "./api.js";
import { enter } from "./anim.js";
import { avatar, tiles } from "./today.js";
import { isLate, dueToday, isOpen, score, held } from "./insights.js";
import { waiting } from "./nudge.js";

const PARTS = [["todo", "My to-do list"], ["calls", "Call list"], ["plan", "Fee plan"], ["seats", "Seats left"], ["targets", "Targets"], ["day", "Day report"], ["board", "Notice board"]];
let part = "todo", report = null, data = null, asking = false, S, app;
const F = { fee: 90000, off: 10, parts: 3, to: "" };
export const open = (p) => (part = PARTS.some(([k]) => k === p) ? p : "todo");
export const forget = () => { part = "todo"; data = report = null; asking = false; };
export const stale = () => { data = report = null; if (app?.tab() === "tools") app.redraw(); };

export function drawTools(host, state, tools, first) {
  S = state; app = tools;
  if (!data && !asking) { asking = true; A.api("GET", "/board").then((r) => { data = r; asking = false; if (app.tab() === "tools") app.redraw(); }, (e) => { asking = false; app.trouble(e); }); }
  if ($(".tw", host)?.dataset.part !== part) { host.innerHTML = `<div class="rp tw" data-part="${part}"><nav class="lt" aria-label="Tools">${PARTS.map(([k, n]) => `<button data-part="${k}" aria-current="${k === part ? "page" : "false"}">${n}</button>`).join("")}</nav><div class="tw-in"></div></div>`; first = true; }
  $$(".lt button", host).forEach((b) => (b.onclick = () => { part = b.dataset.part; app.redraw(); host.scrollTop = 0; }));
  const el = $(".tw-in", host); if (!first && el.contains(document.activeElement) && document.activeElement.matches("input,textarea,select")) return; // never redraw under somebody who is typing
  ({ todo, calls, plan, seats, targets, day, board })[part](el); if (first) enter($$(":scope > *", el), { y: 10, step: 40 });
}
const put = async (d, ok) => { const r = await app.act(() => A.api("POST", "/board", d), ok); if (r) { data = r; document.activeElement?.blur(); app.redraw(); } return r; };
const boss = () => S.me.role !== "counsellor", box = (h, sub, body) => `<section class="bx"><header><h2>${h}</h2><span>${sub}</span></header>${body}</section>`;

function todo(el) {
  const list = data?.todo || [], left = list.filter((x) => !x.done).length;
  el.innerHTML = box("My to-do list", list.length ? `${left} left` : "Only you see this", `<form class="tw-add"><input name="t" maxlength="240" required placeholder="What do you need to do?" aria-label="What do you need to do?" autocomplete="off"><button class="btn main">${icon("plus")}Add</button></form><ul class="tw-list">${[...list].sort((a, b) => !!a.done - !!b.done || a.ts - b.ts).map((x) => `<li class="${x.done ? "done" : ""}"><button type="button" role="checkbox" aria-checked="${!!x.done}" data-tick="${x.id}"><i>${icon("check")}</i><span>${esc(x.text)}</span></button></li>`).join("") || `<li class="none">Nothing yet. Write the first one above.</li>`}</ul>${left < list.length ? `<button type="button" class="btn line" data-clear>Clear what is done</button>` : ""}`);
  $("form", el).onsubmit = (e) => { e.preventDefault(); put({ do: "todo", text: e.target.t.value }); };
  $$("[data-tick]", el).forEach((b) => (b.onclick = () => put({ do: "tick", id: b.dataset.tick }))); if ($("[data-clear]", el)) $("[data-clear]", el).onclick = () => put({ do: "clear" }, "Cleared");
}
// Who to call, and why. Missed calls first, then promises that are late, then today's, then hot students nobody has spoken to for two days.
export function callList(S, now = Date.now()) {
  const why = (l) => (l.wait && ["call", "video"].includes(l.wch) ? [0, `Tried to call you ${ago(l.wait)}`] : isLate(l, now) ? [1, `Promised a call, ${until(l.due).replace(" late", " overdue")}`] : dueToday(l, now) ? [2, `Follow-up ${until(l.due)}`] : score(l, S.stages, now).label === "Hot" && now - (l.touched || 0) > 1728e5 ? [3, `Hot, and quiet since ${ago(l.touched)}`] : null);
  return S.leads.filter((l) => isOpen(l, S.lost) && !l.stop && (l.phone || l.online)).map((l) => ({ l, w: why(l) })).filter((x) => x.w).sort((a, b) => a.w[0] - b.w[0] || (a.l.wait || a.l.due || 0) - (b.l.wait || b.l.due || 0));
}
function calls(el) {
  const list = callList(S);
  el.innerHTML = box("Call list", list.length ? `${list.length} to call, the most urgent first` : "All done", `<ul class="rw">${list.map(({ l, w }) => `<li>${avatar(l.name)}<div><b>${esc(l.name)}</b><p>${esc(l.roll)}, ${esc(l.course)}${boss() ? `, with ${esc(app.staffName(l.owner))}` : ""}. <span class="${w[0] < 2 ? "bad" : ""}">${esc(w[1])}</span></p></div><button type="button" class="btn line" data-see="${l.id}">Open</button><button type="button" class="btn main" data-call="${l.id}">${icon("call")}Call</button></li>`).join("") || `<li class="none">Nobody is waiting for a call.</li>`}</ul>`);
  $$("[data-see]", el).forEach((b) => (b.onclick = () => app.pick(b.dataset.see))); $$("[data-call]", el).forEach((b) => (b.onclick = async () => { await app.pick(b.dataset.call); app.ring("call"); }));
}
const rs = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
// The parts always add up to the whole: what rounding leaves over goes on the first one.
export function split(fee, off, parts) { const total = Math.round(fee * (1 - off / 100)), each = Math.floor(total / parts / 100) * 100; return { total, saved: Math.round(fee) - total, list: Array.from({ length: parts }, (_, i) => (i ? each : total - each * (parts - 1))) }; }
function plan(el) {
  const who = S.leads.filter((l) => isOpen(l, S.lost) && !l.stop && !l.guest).sort((a, b) => a.name.localeCompare(b.name)); if (!who.some((l) => l.id === F.to)) F.to = "";
  el.innerHTML = box("Fee plan", "Work it out, then send it", `<div class="tw-plan"><form class="form"><label>Fee for the year, in rupees<input name="fee" type="number" min="1000" max="5000000" step="500" value="${F.fee}"></label><label>Scholarship <output>${F.off}%</output><input name="off" type="range" min="0" max="100" step="5" value="${F.off}"></label><label>Pay in <output>${F.parts}</output><input name="parts" type="range" min="1" max="12" value="${F.parts}"></label><label>For<select name="to"><option value="">Choose a student</option>${who.map((l) => `<option value="${l.id}" ${l.id === F.to ? "selected" : ""}>${esc(l.name)}, ${esc(l.course)}</option>`).join("")}</select></label></form><div class="tw-sum"></div></div><p class="fine">Type your college’s own fee. EduCRM does not know it and never guesses it.</p>`);
  const f = $("form", el), sum = $(".tw-sum", el), draw = () => {
    F.fee = Math.min(5e6, Math.max(0, +f.fee.value || 0)); F.off = +f.off.value; F.parts = +f.parts.value; F.to = f.to.value; const p = split(F.fee, F.off, F.parts), l = app.lead(F.to), outs = $$("output", f); outs[0].textContent = F.off + "%"; outs[1].textContent = F.parts === 1 ? "one payment" : `${F.parts} parts`;
    sum.innerHTML = `<p>To pay</p><b>${rs(p.total)}</b><span>${p.saved ? `${rs(p.saved)} less than the full fee` : "The full fee"}</span><ol>${p.list.map((n, i) => `<li><i style="--w:${p.total ? (n / Math.max(...p.list)) * 100 : 0}%"></i><em>${i ? `Part ${i + 1}` : "On joining"}</em><strong>${rs(n)}</strong></li>`).join("")}</ol><button type="button" class="btn main wide" ${l ? "" : "disabled"}>${icon("chat")}${l ? `Put it in a message to ${esc(l.name.split(" ")[0])}` : "Choose a student to send it"}</button>`;
    $("button", sum).onclick = () => { const say = `Hi ${l.name.split(" ")[0]}, here is a fee plan for ${l.course}. ${p.saved ? `With a ${F.off}% scholarship the year comes to ${rs(p.total)}.` : `The year comes to ${rs(p.total)}.`} ${p.list.length > 1 ? `You can pay it in ${p.list.length} parts: ${p.list.map(rs).join(", ")}.` : "It is one payment."} Shall we go over it on a call?`; app.write(l.id, say); toast("It is in the message box. Read it, then send."); };
  }; f.oninput = draw; f.onsubmit = (e) => e.preventDefault(); draw();
}
// One row for each course: seats nobody has taken, who has applied, and who is closest to joining. Left is null until a manager sets the seats.
export function seatList(S, now = Date.now()) {
  return S.courses.map((c) => { const at = S.leads.filter((l) => l.course === c && isOpen(l, S.lost) && l.stage !== S.stages.at(-1)), rank = (l) => S.stages.indexOf(l.stage) * 100 + score(l, S.stages, now).points;
    return { c, total: S.seats?.[c] || 0, left: S.left?.[c] ?? null, applied: at.filter((l) => l.stage === "Applied").length, ask: at.filter((l) => !l.stop && !l.guest && S.stages.indexOf(l.stage) > 0).sort((a, b) => rank(b) - rank(a)).slice(0, 3) }; });
}
function seats(el) {
  const list = seatList(S), set = list.filter((x) => x.left !== null), few = (x) => x.left !== null && x.left <= Math.max(2, x.total * 0.25);
  el.innerHTML = box("Seats left", set.length ? `${set.reduce((n, x) => n + x.left, 0)} across ${set.length} courses` : "Not set yet", `<div class="tw-seats">${list.map((x) => `<article class="${x.left === 0 ? "full" : few(x) ? "few" : ""}"><header><b>${x.left ?? "–"}</b><div><h3>${esc(x.c)}</h3><p>${x.left === null ? "Seats not set" : `${x.left === 0 ? "Full" : x.left === 1 ? "seat left" : "seats left"}, of ${x.total}`}</p></div><span>${x.applied} applied</span></header><i class="tw-pips" aria-hidden="true">${x.total && x.total <= 40 ? Array.from({ length: x.total }, (_, i) => `<i class="${i < x.total - x.left ? "on" : ""}" style="--i:${i}"></i>`).join("") : ""}</i>${x.ask.length ? `<p class="who">${x.left === 0 ? "Tell them, or show another course" : "Closest to joining"}</p>${x.ask.map((l) => `<button type="button" data-ask="${l.id}">${avatar(l.name)}<span>${esc(l.name)}<small>${esc(l.stage)}</small></span><em>${x.left === 0 ? "Write" : "Offer a seat"}</em></button>`).join("")}` : `<p class="who">Nobody in talks yet</p>`}</article>`).join("")}</div>`);
  $$("[data-ask]", el).forEach((b) => (b.onclick = () => { const l = app.lead(b.dataset.ask), n = S.left?.[l.course], hi = `Hi ${l.name.split(" ")[0]}, `; app.write(l.id, hi + (n === 0 ? `${l.course} is full right now. Would you like to hear about a course that still has seats?` : n > 0 ? `there ${n === 1 ? "is 1 seat" : `are ${n} seats`} left in ${l.course}. Shall I help you finish your application today?` : `are you still thinking about ${l.course}? I can help you with the application today.`)); toast("It is in the message box. Read it, then send."); }));
}
const COUNT = [["sent", "Messages", "send", "h-violet"], ["calls", "Calls", "call", "h-cyan"], ["heard", "Wrote to us", "inbox", "h-red"], ["moved", "Moved on", "pipeline", "h-violet"], ["joined", "Joined", "cap", "h-cyan"]];
function day(el) {
  if (!report) { el.innerHTML = box("Day report", "Counting", `<p class="none">One moment.</p>`); if (report === null) { report = undefined; A.api("GET", "/day").then((r) => { report = r; if (app.tab() === "tools") app.redraw(); }, (e) => { report = null; app.trouble(e); }); } return; }
  const rows = report.rows, me = !boss() && rows[0], sum = (k) => rows.reduce((n, r) => n + r[k], 0), when = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }), next = S.leads.filter((l) => isOpen(l, S.lost) && l.due > Date.now() && l.due < Date.now() + 864e5).length;
  el.innerHTML = tiles(COUNT.slice(0, 4).map(([k, n, i, h]) => [n, sum(k), "last 24 hours", i, h])) + (me
    ? box("My day report", when, `<p class="tw-day">You sent <b>${me.sent}</b> message${me.sent === 1 ? "" : "s"} and made <b>${me.calls}</b> call${me.calls === 1 ? "" : "s"}. <b>${me.heard}</b> student${me.heard === 1 ? "" : "s"} wrote to you, <b>${me.fresh}</b> ${me.fresh === 1 ? "is" : "are"} new, and <b>${me.joined}</b> joined. <b>${waiting(S, S.me.id).length}</b> still wait${waiting(S, S.me.id).length === 1 ? "s" : ""} for a reply, and <b>${next}</b> follow-up${next === 1 ? " is" : "s are"} due in the next 24 hours.</p><form class="tw-add"><input name="t" maxlength="240" placeholder="Anything to add?" aria-label="Anything to add?" autocomplete="off" value="${esc(me.note || "")}"><button class="btn main">${icon("send")}${me.in ? "Hand in again" : "Hand it in"}</button></form>${me.in ? `<p class="tw-ok">${icon("check")}Handed in ${ago(me.in)}. Your team lead can read it.</p>` : ""}`)
    : box("Day reports", when, `<ul class="rw tw-days">${rows.map((r) => `<li>${avatar(r.name)}<div><b>${esc(r.name)}</b><p>${r.sent} sent, ${r.calls} call${r.calls === 1 ? "" : "s"}, ${r.heard} wrote, ${r.moved} moved, ${r.joined} joined${waiting(S, r.id).length ? `. <span class="bad">${waiting(S, r.id).length} still waiting</span>` : ""}</p>${r.note ? `<q>${esc(r.note)}</q>` : ""}</div><span class="${r.in ? "tw-ok" : "dim"}">${r.in ? `${icon("check")}Handed in ${ago(r.in)}` : "Not handed in yet"}</span></li>`).join("")}</ul>`));
  if (me) $("form", el).onsubmit = async (e) => { e.preventDefault(); const r = await app.act(() => A.api("POST", "/day", { note: e.target.t.value }), "Handed in"); if (r) { report = r; document.activeElement?.blur(); app.redraw(); } };
}
function targets(el) {
  const from = new Date(); from.setDate(1); from.setHours(0, 0, 0, 0); const t = data?.targets || {}, team = S.staff.filter((s) => s.role === "counsellor" && (boss() || s.id === S.me.id)), won = (id) => S.leads.filter((l) => l.owner === id && l.stage === S.stages.at(-1) && l.since >= +from).length;
  const rows = team.map((s) => ({ s, goal: t[s.id] || 0, got: won(s.id), late: waiting(S, s.id).length })), goal = rows.reduce((n, r) => n + r.goal, 0), got = rows.reduce((n, r) => n + r.got, 0), last = new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate() - new Date().getDate();
  el.innerHTML = tiles([["Joined this month", got, goal ? `of ${goal} aimed for` : "no target yet", "cap", "h-violet"], ["Still to go", Math.max(0, goal - got), goal && got >= goal ? "target reached" : "students", "clock", "h-red"], ["Days left", last, "in this month", "calendar", "h-cyan"]]) +
    box(boss() ? "Targets for the team" : "My target", from.toLocaleDateString("en-IN", { month: "long", year: "numeric" }), `<ul class="rw tw-goal">${rows.map(({ s, goal: g, got: n, late }) => `<li>${avatar(s.name)}<div><b>${esc(s.name)}</b><p>${n} joined${g ? ` of ${g}` : ", no target yet"}. Looks after ${held(S, s.id)}${late ? `, ${late} waiting` : ""}</p><span class="tw-bar"><i style="width:${g ? Math.min(100, (n / g) * 100) : 0}%"></i></span></div>${boss() ? `<form data-user="${s.id}"><input name="n" type="number" min="0" max="999" value="${g || ""}" placeholder="0" aria-label="Target for ${esc(s.name)}"><button class="btn line">Set</button></form><button type="button" class="btn line" data-who="${s.id}">Students</button>` : ""}</li>`).join("")}</ul>${boss() ? "" : `<p class="fine">Your team lead or manager sets this.</p>`}`);
  $$("form", el).forEach((f) => (f.onsubmit = (e) => { e.preventDefault(); put({ do: "target", user: f.dataset.user, n: +f.n.value || 0 }, "Target set"); })); $$("[data-who]", el).forEach((b) => (b.onclick = () => app.go("students", { owner: b.dataset.who })));
}
function board(el) {
  const list = data?.notices || [];
  el.innerHTML = box("Notice board", "Everybody in the office sees this", `${boss() ? `<form class="tw-add"><input name="t" maxlength="240" required placeholder="Tell the whole office something" aria-label="Tell the whole office something" autocomplete="off"><button class="btn main">Put it up</button></form>` : ""}<div class="tw-notes">${list.map((x, i) => `<article style="--r:${((i * 37) % 5) - 2}deg" class="n${i % 4}"><p>${esc(x.text)}</p><footer>${esc(x.by)}, ${ago(x.ts)}${boss() ? `<button type="button" class="link" data-down="${x.id}">Take down</button>` : ""}</footer></article>`).join("") || `<p class="none">Nothing on the board.</p>`}</div>`);
  if ($("form", el)) $("form", el).onsubmit = (e) => { e.preventDefault(); put({ do: "notice", text: e.target.t.value }, "Everybody has been told"); }; $$("[data-down]", el).forEach((b) => (b.onclick = () => put({ do: "down", id: b.dataset.down }, "Taken down")));
}
