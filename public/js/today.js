// Home. A counsellor sees who needs them now, in order, with one button each. A lead or a manager sees what needs them, then the team.
import { findings } from "./minds.js";
import { $, $$, esc, icon, until, clock, ago } from "./ui.js";
import { sash } from "./sash.js";
import { enter } from "./anim.js";
import { score, initials, tone, isLate, dueToday, waitLevel, noNext, nextUp } from "./insights.js";
import { tally } from "./counsel.js";
import { canWrite } from "./writer.js";
import { guide, wireGuide } from "./guide.js";
import * as A from "./api.js";
import { DONE } from "./lively.js";
import { covers } from "./queue.js";
import { bell, bellOne, wireBells, choose } from "./nudge.js";
import * as B from "./boss.js";

const HOUR = 36e5, SENT = "Sent documents for you to check", RANG = { call: "Tried to call you", video: "Tried to video call you", walkin: "Came to the office" };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const active = (S) => S.leads.filter((l) => l.stage !== "Enrolled" && l.stage !== S.lost && (!l.stop || l.wait));
export const avatar = (name) => `<span class="av t${tone(name)}" aria-hidden="true">${esc(initials(name))}</span>`;
// The chance of joining as one to five stars, the way sales teams rate a lead.
export const stars = (l, S) => { const h = score(l, S.stages), n = Math.max(1, Math.round(h.points / 20)); return `<span class="st5" role="img" aria-label="Chance of joining: ${n} of 5 stars" title="Chance of joining: ${h.points} out of 100. ${esc(h.why.join(", "))}">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on" : ""}">${icon("star")}</i>`).join("")}</span>`; };
export const waited = (ts) => (Date.now() - ts < 6e4 ? "Just now" : ago(ts).replace(" ago", ""));

// The order anyone can check: on their page right now, then whoever tried to call, then the longest wait, then late follow-ups, then what is due today.
export function tasks(S) {
  const live = active(S), here = (l) => !!(l.online && l.wait);
  return [
    ...live.filter((l) => l.wait).sort(nextUp).map((l) => ({ l, verb: !l.phone && !l.email && !l.chat ? "Get number" : l.wch === "file" ? "Check" : RANG[l.wch] ? "Call back" : "Reply", why: here(l) ? "Online now" : `Waiting ${waited(l.wait)}`, said: l.wch === "file" ? SENT : RANG[l.wch] || (l.ask ? `“${l.ask}”` : "Wrote to you"), level: here(l) ? "here" : waitLevel(l.wait) })),
    ...live.filter((l) => isLate(l)).sort((a, b) => a.due - b.due).map((l) => ({ l, verb: "Follow up", why: until(l.due).replace(" late", " overdue"), said: covers(l) || "You planned to get back to them", level: "red" })),
    ...live.filter((l) => !l.wait && !isLate(l) && dueToday(l)).sort((a, b) => a.due - b.due).map((l) => ({ l, verb: "Follow up", why: `Today, ${clock(l.due)}`, said: covers(l) || "Follow-up planned for today", level: "" })),
  ];
}
export function greeting(S) {
  const h = new Date().getHours(), live = active(S), wait = live.filter((l) => l.wait).length, late = live.filter((l) => isLate(l)).length;
  const say = wait ? `${plural(wait, "student is", "students are")} waiting for a reply.` : late ? `Nobody is waiting. ${plural(late, "follow-up is", "follow-ups are")} overdue.` : "Nobody is waiting. You are all caught up.";
  return [`Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}, ${S.me.name.split(" ")[0]}`, say + (wait && S.me.role === "counsellor" ? " Start at the top." : "")];
}

export function drawHome(host, S, app, first) {
  app.title("Home", new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }));
  S.me.role === "counsellor" ? mine(host, S, app, first) : team(host, S, app, first);
}

// The coloured welcome, one line high: how the day stands, and the one thing to press.
const welcome = (S, press) => { const [, say] = greeting(S); return `<section class="hi1"><div><h2>Hi ${esc(S.me.name.split(" ")[0])}, <span>Happy ${new Date().toLocaleDateString("en-IN", { weekday: "long" })}!</span></h2><p>${esc(say)}</p></div>${press}</section>`; };
export const tiles = (list) => `<div class="tl">${list.map(([name, n, sub, pic, hue, view, tone = ""]) => { const t = view ? "button" : "div"; return `<${t} ${view ? `data-view="${view}"` : ""} class="${tone}"><i class="ico ${hue}">${icon(pic)}</i><b>${n}</b><span>${name}</span><em>${sub}</em></${t}>`; }).join("")}</div>`;
const head = (pic, hue, name, sub = "", press = "") => `<header><h2><i class="hi ${hue}">${icon(pic)}</i>${name}</h2>${sub ? `<span>${sub}</span>` : ""}${press}</header>`;
const wide = (attr, text, cls = "") => `<button class="btn wide2 ${cls}" ${attr}>${text}${icon("arrow")}</button>`;

const SHOW = 5;
function mine(host, S, app, first) {
  const list = tasks(S), t = tally(S.me.id), live = active(S), soon = live.filter((l) => l.due && l.due > Date.now()).sort((a, b) => a.due - b.due).slice(0, 4), most = Math.max(1, ...S.stages.map((s) => S.leads.filter((l) => l.stage === s).length));
  const wait = live.filter((l) => l.wait).length, late = live.filter((l) => isLate(l)).length, today = live.filter((l) => dueToday(l)).length, won = S.leads.filter((l) => l.stage === "Enrolled").length, top = list[0], written = list.map((x) => x.l).filter(canWrite);
  host.innerHTML = `<div class="hm">${welcome(S, top ? `<button class="btn" data-first>${top.verb === "Get number" ? "Start" : top.verb} ${top.verb === "Reply" ? "to " : top.verb === "Check" ? "documents from " : top.verb === "Follow up" ? "with " : top.verb === "Get number" ? "with " : ""}${esc(top.l.name.split(" ")[0])}${icon("arrow")}</button>` : "")}${guide(S, app)}
    ${tiles([["Waiting for a reply", wait, wait ? "The longest wait is first" : "Everyone has an answer", "inbox", "h-blue", "Waiting"], ["Overdue follow-ups", late, late ? "You promised to get back" : "Every promise is kept", "alert", "h-red", "Overdue", late ? "warn" : ""], ["Due today", today, today ? "Planned for today" : "Nothing planned", "calendar", "h-cyan", "Due today"], ["Enrolled", won, `${Math.round((won / Math.max(1, S.leads.length)) * 100)}% of your students`, "cap", "h-violet", "Enrolled", "good"]])}
    <section class="hm-do">${head("clock", "h-blue", "Do these next", list.length ? `${RANG[list[0].l.wch] && list[0].l.wait ? "Missed calls first, then the" : "The"} longest wait${RANG[list[0].l.wch] && list[0].l.wait ? "" : " comes first"}` : "", written.length > 1 ? `<button class="btn ai1" data-ap>${icon("spark")}Let AI draft ${written.length} replies</button>` : "")}
      <ul>${list.slice(0, SHOW).map(({ l, verb, why, said, level }, i) => `<li class="do ${i ? "" : "top1"}" data-id="${l.id}">${avatar(l.name)}<div><b>${esc(l.name)}</b><i class="rn">${esc(l.roll)}</i><span class="tag ${level}">${esc(why)}</span><p>${esc(said)}</p></div><button class="btn ${i ? "line" : "main"}" data-do="${verb}">${verb}</button></li>`).join("")
        || `<li class="none">${DONE}<b>All caught up</b><p>New enquiries show up here by themselves.</p></li>`}</ul>
      ${list.length > SHOW ? wide('data-to="inbox"', `See all ${list.length} in the inbox`) : ""}</section>
    <div class="hm-side">${sash("hm")}<section class="glow">${head("pipeline", "h-cyan", "Your students")}<ul class="stages">${S.stages.map((s, i) => { const n = S.leads.filter((l) => l.stage === s).length; return `<li><button data-stage="${esc(s)}"><i class="sd s${i}"></i><span>${esc(s)}</span><b class="track"><i class="s${i}" style="width:${(n / most) * 100}%"></i></b><em>${n}</em></button></li>`; }).join("")}</ul>${wide('data-to="pipeline"', "Open the pipeline")}</section>
      <section>${head("calendar", "h-violet", "Coming up")}<ul class="soon">${soon.map((l) => `<li><button data-open="${l.id}"><span>${esc(l.name)}</span><em>${until(l.due)}</em></button></li>`).join("") || `<li class="fine">No follow-ups planned.</li>`}</ul></section>
      <section>${head("chart", "h-green", "Today so far")}<dl class="nums"><div><dd>${t.sent}</dd><dt>replies</dt></div><div><dd>${t.calls}</dd><dt>calls</dt></div><div><dd>${t.who.length}</dd><dt>helped</dt></div></dl></section></div></div>`;
  const ap = $("[data-ap]", host); if (ap) ap.onclick = () => app.approve(written);
  const begin = $("[data-first]", host); if (begin) begin.onclick = () => $(".top1 .btn", host).click();
  $$("[data-view]", host).forEach((b) => (b.onclick = () => show(app, b.dataset.view)));
  $$(".do", host).forEach((r) => (r.onclick = (e) => { const b = e.target.closest("[data-do]"); if (b?.dataset.do === "Get number") return app.askNumber(app.lead(r.dataset.id)); app.pick(r.dataset.id, true).then(() => b?.dataset.do === "Call back" && app.ring()); }));
  wire(host, app, S);
  if (first) enter($$(".hi1, .tl > *, .hm > section:not(.hi1)", host), { y: 12, step: 32 });
}

const show = (app, v) => app.go("students", v === "Enrolled" ? { stage: "Enrolled" } : { view: v });
function team(host, S, app, first) {
  const live = active(S), wait = live.filter((l) => l.wait), hour = wait.filter((l) => Date.now() - l.wait > HOUR), late = live.filter((l) => isLate(l)), idle = live.filter((l) => noNext(l, S.lost)), won = S.leads.filter((l) => l.stage === "Enrolled").length;
  const boss = S.me.role === "manager", cs = S.staff.filter((s) => s.role === "counsellor"), of = (id) => live.filter((l) => l.owner === id), most = Math.max(1, ...cs.map((c) => of(c.id).length)), st = B.stats(app.redraw);
  const four = [["Waiting for a reply", wait.length, hour.length ? `${hour.length} for over an hour` : "None for over an hour", "inbox", "h-blue", "Waiting", hour.length ? "bad" : ""], ["Overdue follow-ups", late.length, late.length ? "Someone was promised a call" : "Every promise is kept", "alert", "h-red", "Overdue", late.length ? "warn" : ""],
    ["No next step", idle.length, idle.length ? "Nobody has planned these" : "Everyone has a plan", "calendar", "h-cyan", "No next step"], ["Enrolled", won, `${Math.round((won / Math.max(1, S.leads.length)) * 100)}% of all enquiries`, "cap", "h-violet", "Enrolled", "good"]];
  const locked = boss ? S.staff.filter((s) => s.locked) : [], door = boss ? S.devices.filter((d) => d.status === "pending") : [], loads = cs.filter((c) => !c.locked).map((c) => of(c.id).length), uneven = loads.length > 1 && Math.max(...loads) - Math.min(...loads) > 3;
  const fix = st ? findings(S, st).slice(0, 3) : [];
  const need = [
    ...locked.map((s) => ["bad", "lock", `${s.name} is locked out`, `${s.lock_reason}. Nothing left the server.`, `<button class="btn main" data-unlock="${s.id}">Unlock</button>`]),
    ...door.map((d) => ["warn", "shield", `${d.label} wants to join`, "Approve it only if you know whose computer it is.", `<button class="btn main" data-dev="${d.id}">Approve</button>`]),
    ...(hour.length ? [["warn", "clock", `${plural(hour.length, "student has", "students have")} waited over an hour`, "Remind the counsellors who owe them an answer.", `<button class="btn line" data-view="Waiting">See them</button><button class="btn main" data-nudgeall>${icon("bell")}Nudge counsellors</button>`]] : []),
    ...(boss && S.hire < Date.now() ? [["", "calendar", "A year with EduCRM", "Its report card is ready. Would you hire it again?", `<button class="btn line" data-year>Open it</button>`]] : []),
    ...(uneven ? [["", "people", "The work is not shared evenly", `One counsellor has ${Math.max(...loads)} open students, another has ${Math.min(...loads)}.`, `<button class="btn line" data-even>Share evenly</button>`]] : []),
  ];
  const longest = [...wait, ...late].sort((a, b) => (a.wait || a.due) - (b.wait || b.due)).slice(0, 4);
  host.innerHTML = `<div class="hm boss">${welcome(S, wait.length ? `<button class="btn" data-view="Waiting">See who is waiting${icon("arrow")}</button>` : "")}${guide(S, app)}${tiles(four)}
    <section class="hm-need">${head("alert", "h-red", "Needs you")}<ul>${need.map(([c, i, t, p, b]) => `<li class="${c}">${icon(i)}<div><b>${esc(t)}</b><p>${esc(p)}</p></div>${b}</li>`).join("") || `<li class="none">${icon("check")}<div><b>Nothing needs you right now</b><p>${boss ? "Nobody is locked out and no unknown device is waiting." : "Everyone is being looked after."}</p></div></li>`}</ul></section>
    <section class="hm-fix glow">${head("bulb", "h-cyan", "What to fix first", "Found by counting, not by guessing")}<ul>${st ? fix.map((f, i) => `<li><div><b>${esc(f.title)}</b><p>${esc(f.why)}</p></div><button class="btn line" data-fix="${i}">See them</button></li>`).join("") || `<li class="none">${icon("check")}<div><b>Nothing stands out</b><p>Everyone was answered and nobody was forgotten.</p></div></li>` : `<li class="fine">Counting…</li>`}</ul>${wide('data-to="reports"', "Open reports")}</section>
    <section class="hm-team">${head("people", "h-blue", "Your team", "Press a name to see their students", `<button class="btn line" data-board>${icon("chart")}Leaderboard</button>`)}<div class="scroll"><table><thead><tr><th>Counsellor</th><th>Open students</th><th>Waiting</th><th>Overdue</th><th>Enrolled</th><th>First reply</th></tr></thead><tbody>${cs.map((c) => { const o = of(c.id), w = o.filter((l) => l.wait).length, d = o.filter((l) => isLate(l)).length; return `<tr data-who="${c.id}"><td><button class="person">${avatar(c.name)}<span><b>${esc(c.name)}</b><em class="${c.locked ? "bad" : c.online ? "good" : ""}">${c.locked ? "Locked" : c.online ? "Online" : "Offline"}</em></span></button></td><td><span class="load"><b class="track"><i style="width:${(o.length / most) * 100}%"></i></b>${o.length}</span></td><td><span class="wt1">${w || "–"}${bell(S, c)}</span></td><td class="${d ? "bad" : ""}">${d || "–"}</td><td>${S.leads.filter((l) => l.owner === c.id && l.stage === "Enrolled").length}</td><td>${st ? (st.reply[c.id] == null ? "–" : B.span(st.reply[c.id])) : "…"}</td></tr>`; }).join("")}</tbody></table></div></section>
    ${longest.length ? `<section class="hm-long">${head("clock", "h-violet", "Waiting longest", "Change the name to give a student to someone else")}<div class="scroll"><table><thead><tr><th>Student</th><th>Why</th><th>Counsellor</th></tr></thead><tbody>${longest.map((l) => `<tr><td><button class="person" data-open="${l.id}">${avatar(l.name)}<span><b>${esc(l.name)}</b><em>${esc(l.roll)}, ${esc(l.course)}</em></span></button></td><td><span class="tag ${l.wait ? waitLevel(l.wait) : "red"}">${l.wait ? `Waiting ${waited(l.wait)}` : until(l.due).replace(" late", " overdue")}</span></td><td class="own1"><select data-own="${l.id}" aria-label="Counsellor for ${esc(l.name)}">${cs.map((s) => `<option value="${s.id}" ${s.id === l.owner ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>${bellOne(S, l)}</td></tr>`).join("")}</tbody></table></div></section>` : ""}</div>`;
  $$("[data-unlock]", host).forEach((b) => (b.onclick = () => app.act(() => A.api("POST", "/unlock", { user: b.dataset.unlock }), `${app.staffName(b.dataset.unlock)} is unlocked`)));
  $$("[data-dev]", host).forEach((b) => (b.onclick = () => app.act(() => A.api("POST", "/devices", { id: b.dataset.dev, status: "approved" }), "Approved")));
  $$("[data-who]", host).forEach((r) => (r.onclick = () => app.go("pipeline", { who: r.dataset.who })));
  $$("[data-own]", host).forEach((s) => (s.onchange = () => app.act(() => A.api("POST", "/assign", { lead: s.dataset.own, to: s.value }), `Moved to ${app.staffName(s.value)}`)));
  $$("[data-view]", host).forEach((b) => (b.onclick = () => show(app, b.dataset.view)));
  $$("[data-fix]", host).forEach((b) => (b.onclick = () => app.go("students", { ids: fix[b.dataset.fix].ids, name: fix[b.dataset.fix].title })));
  const bd = $("[data-board]", host); if (bd) bd.onclick = () => app.go("reports", { part: "team" });
  wireBells(host, app); const all1 = $("[data-nudgeall]", host); if (all1) all1.onclick = () => choose(app, hour.map((l) => l.id), all1);
  const year = $("[data-year]", host); if (year) year.onclick = () => app.go("reports", { part: "yearly" });
  const even = $("[data-even]", host); if (even) even.onclick = () => B.shareEvenly(S, app.sure);
  wire(host, app, S);
  if (first) enter($$(".hi1, .tl > *, .hm > section:not(.hi1)", host), { y: 12, step: 36 });
}
function wire(host, app, S) {
  wireGuide(host, S, app);
  $$("[data-open]", host).forEach((b) => (b.onclick = () => app.pick(b.dataset.open)));
  $$("[data-stage]", host).forEach((b) => (b.onclick = () => app.go("students", { stage: b.dataset.stage })));
  $$("[data-to]", host).forEach((b) => (b.onclick = () => app.go(b.dataset.to)));
}
