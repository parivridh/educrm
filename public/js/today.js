// Home. A counsellor sees who needs them now, in order, with one button each. A lead or a manager sees what needs them, then the team.
import { findings } from "./minds.js";
import { $, $$, esc, icon, until, clock, ago } from "./ui.js";
import { enter } from "./anim.js";
import { initials, tone, isLate, dueToday, waitLevel, noNext } from "./insights.js";
import { tally } from "./counsel.js";
import * as A from "./api.js";
import * as B from "./boss.js";

const HOUR = 36e5, RANG = { call: "Tried to call you", video: "Tried to video call you", walkin: "Came to the office" };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const active = (S) => S.leads.filter((l) => l.stage !== "Enrolled" && l.stage !== S.lost && (!l.stop || l.wait));
export const avatar = (name) => `<span class="av t${tone(name)}" aria-hidden="true">${esc(initials(name))}</span>`;
export const waited = (ts) => (Date.now() - ts < 6e4 ? "Just now" : ago(ts).replace(" ago", ""));

// The order anyone can check: on their page right now, then the longest wait, then late follow-ups, then what is due today.
export function tasks(S) {
  const live = active(S), here = (l) => !!(l.online && l.wait);
  return [
    ...live.filter((l) => l.wait).sort((a, b) => here(b) - here(a) || a.wait - b.wait).map((l) => ({ l, verb: !l.phone && !l.email && !l.chat ? "Get number" : RANG[l.wch] ? "Call back" : "Reply", why: here(l) ? "Online now" : `Waiting ${waited(l.wait)}`, said: RANG[l.wch] || (l.ask ? `“${l.ask}”` : "Wrote to you"), level: here(l) ? "here" : waitLevel(l.wait) })),
    ...live.filter((l) => isLate(l)).sort((a, b) => a.due - b.due).map((l) => ({ l, verb: "Follow up", why: until(l.due).replace(" late", " overdue"), said: "You planned to get back to them", level: "red" })),
    ...live.filter((l) => !l.wait && !isLate(l) && dueToday(l)).sort((a, b) => a.due - b.due).map((l) => ({ l, verb: "Follow up", why: `Today, ${clock(l.due)}`, said: "Follow-up planned for today", level: "" })),
  ];
}
export function greeting(S) {
  const h = new Date().getHours(), live = active(S), wait = live.filter((l) => l.wait).length, late = live.filter((l) => isLate(l)).length;
  const say = wait ? `${plural(wait, "student is", "students are")} waiting for a reply.` : late ? `Nobody is waiting. ${plural(late, "follow-up is", "follow-ups are")} overdue.` : "Nobody is waiting. You are all caught up.";
  return [`Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}, ${S.me.name.split(" ")[0]}`, say + (wait && S.me.role === "counsellor" ? " Start at the top." : "")];
}

export function drawHome(host, S, app, first) {
  app.title(...greeting(S));
  S.me.role === "counsellor" ? mine(host, S, app, first) : team(host, S, app, first);
}

const SHOW = 8;
function mine(host, S, app, first) {
  const list = tasks(S), t = tally(S.me.id), live = active(S), soon = live.filter((l) => l.due && l.due > Date.now()).sort((a, b) => a.due - b.due).slice(0, 4), most = Math.max(1, ...S.stages.map((s) => S.leads.filter((l) => l.stage === s).length));
  host.innerHTML = `<div class="hm"><section class="hm-do"><header><h2>Do these next</h2><span>${list.length ? `${plural(list.length, "student", "students")}` : ""}</span></header>
      <ul>${list.slice(0, SHOW).map(({ l, verb, why, said, level }, i) => `<li class="do ${i ? "" : "top1"}" data-id="${l.id}">${avatar(l.name)}<div><b>${esc(l.name)}</b><i class="rn">${esc(l.roll)}</i><span class="tag ${level}">${esc(why)}</span><p>${esc(said)}</p></div><button class="btn ${i ? "line" : "main"}" data-do="${verb}">${verb}</button></li>`).join("")
        || `<li class="none">${icon("check")}<b>All caught up</b><p>New enquiries show up here by themselves.</p></li>`}</ul>
      ${list.length > SHOW ? `<button class="more" data-to="inbox">See all ${list.length} in the inbox</button>` : ""}</section>
    <aside class="hm-side"><section><h2>Today so far</h2><dl class="nums"><div><dd>${t.sent}</dd><dt>replies</dt></div><div><dd>${t.calls}</dd><dt>calls</dt></div><div><dd>${t.who.length}</dd><dt>helped</dt></div></dl></section>
      <section><h2>Your students</h2><ul class="stages">${S.stages.map((s, i) => { const n = S.leads.filter((l) => l.stage === s).length; return `<li><button data-stage="${esc(s)}"><i class="sd s${i}"></i><span>${esc(s)}</span><b class="track"><i class="s${i}" style="width:${(n / most) * 100}%"></i></b><em>${n}</em></button></li>`; }).join("")}</ul></section>
      <section><h2>Coming up</h2><ul class="soon">${soon.map((l) => `<li><button data-open="${l.id}"><span>${esc(l.name)}</span><em>${until(l.due)}</em></button></li>`).join("") || `<li class="fine">No follow-ups planned.</li>`}</ul></section></aside></div>`;
  $$(".do", host).forEach((r) => (r.onclick = (e) => { const b = e.target.closest("[data-do]"); if (b?.dataset.do === "Get number") return app.askNumber(app.lead(r.dataset.id)); app.pick(r.dataset.id, true).then(() => b?.dataset.do === "Call back" && app.ring()); }));
  wire(host, app);
  if (first) enter($$(".do", host), { y: 10, step: 28 });
}

function team(host, S, app, first) {
  const live = active(S), wait = live.filter((l) => l.wait), hour = wait.filter((l) => Date.now() - l.wait > HOUR), late = live.filter((l) => isLate(l)), idle = live.filter((l) => noNext(l, S.lost)), won = S.leads.filter((l) => l.stage === "Enrolled").length;
  const boss = S.me.role === "manager", cs = S.staff.filter((s) => s.role === "counsellor"), of = (id) => live.filter((l) => l.owner === id), most = Math.max(1, ...cs.map((c) => of(c.id).length)), st = B.stats(app.redraw);
  const tiles = [["Waiting for a reply", wait.length, hour.length ? `${hour.length} for over an hour` : "None for over an hour", "Waiting", hour.length ? "bad" : ""], ["Overdue follow-ups", late.length, late.length ? "Someone was promised a call" : "Every promise is kept", "Overdue", late.length ? "warn" : ""],
    ["No next step", idle.length, idle.length ? "Nobody has planned these" : "Everyone has a plan", "No next step", ""], ["Enrolled", won, `${Math.round((won / Math.max(1, S.leads.length)) * 100)}% of all enquiries`, "Enrolled", "good"]];
  const locked = boss ? S.staff.filter((s) => s.locked) : [], door = boss ? S.devices.filter((d) => d.status === "pending") : [], loads = cs.filter((c) => !c.locked).map((c) => of(c.id).length), uneven = loads.length > 1 && Math.max(...loads) - Math.min(...loads) > 3;
  const unheard = st && findings(S, st).find((x) => x.kind === "open");
  const need = [
    ...locked.map((s) => ["bad", "lock", `${s.name} is locked out`, `${s.lock_reason}. Nothing left the server.`, `<button class="btn main" data-unlock="${s.id}">Unlock</button>`]),
    ...door.map((d) => ["warn", "shield", `${d.label} wants to join`, "Approve it only if you know whose computer it is.", `<button class="btn main" data-dev="${d.id}">Approve</button>`]),
    ...(hour.length ? [["warn", "clock", `${plural(hour.length, "student has", "students have")} waited over an hour`, "Ask their counsellor, or give them to someone else.", `<button class="btn line" data-view="Waiting">See them</button>`]] : []),
    ...(unheard ? [["warn", "chat", unheard.title, unheard.why, `<button class="btn line" data-heard>See them</button>`]] : []),
    ...(uneven ? [["", "people", "The work is not shared evenly", `One counsellor has ${Math.max(...loads)} open students, another has ${Math.min(...loads)}.`, `<button class="btn line" data-even>Share evenly</button>`]] : []),
  ];
  const longest = [...wait, ...late].sort((a, b) => (a.wait || a.due) - (b.wait || b.due)).slice(0, 8);
  host.innerHTML = `<div class="hm boss"><div class="tl">${tiles.map(([name, n, sub, v, tone]) => `<button data-view="${v}" class="${tone}"><span>${name}</span><b>${n}</b><em>${sub}</em></button>`).join("")}</div>
    <section class="hm-need"><header><h2>Needs you</h2></header><ul>${need.map(([c, i, t, p, b]) => `<li class="${c}">${icon(i)}<div><b>${esc(t)}</b><p>${esc(p)}</p></div>${b}</li>`).join("") || `<li class="none">${icon("check")}<div><b>Nothing needs you right now</b><p>${boss ? "Nobody is locked out and no unknown device is waiting." : "Everyone is being looked after."}</p></div></li>`}</ul></section>
    <section class="hm-team"><header><h2>Your team</h2><span>Press a name to see their students</span></header><div class="scroll"><table><thead><tr><th>Counsellor</th><th>Open students</th><th>Waiting</th><th>Overdue</th><th>Enrolled</th><th>First reply</th></tr></thead><tbody>${cs.map((c) => { const o = of(c.id), w = o.filter((l) => l.wait).length, d = o.filter((l) => isLate(l)).length; return `<tr data-who="${c.id}"><td><button class="person">${avatar(c.name)}<span><b>${esc(c.name)}</b><em class="${c.locked ? "bad" : c.online ? "good" : ""}">${c.locked ? "Locked" : c.online ? "Online" : "Offline"}</em></span></button></td><td><span class="load"><b class="track"><i style="width:${(o.length / most) * 100}%"></i></b>${o.length}</span></td><td>${w || "–"}</td><td class="${d ? "bad" : ""}">${d || "–"}</td><td>${S.leads.filter((l) => l.owner === c.id && l.stage === "Enrolled").length}</td><td>${st ? (st.reply[c.id] == null ? "–" : B.span(st.reply[c.id])) : "…"}</td></tr>`; }).join("")}</tbody></table></div></section>
    ${longest.length ? `<section class="hm-long"><header><h2>Waiting longest</h2><span>Change the name on the right to give a student to someone else</span></header><div class="scroll"><table><thead><tr><th>Student</th><th>Why</th><th>Course</th><th>Counsellor</th></tr></thead><tbody>${longest.map((l) => `<tr><td><button class="person" data-open="${l.id}">${avatar(l.name)}<span><b>${esc(l.name)}</b><em>${esc(l.roll)}</em></span></button></td><td><span class="tag ${l.wait ? waitLevel(l.wait) : "red"}">${l.wait ? `Waiting ${waited(l.wait)}` : until(l.due).replace(" late", " overdue")}</span></td><td>${esc(l.course)}</td><td><select data-own="${l.id}" aria-label="Counsellor for ${esc(l.name)}">${cs.map((s) => `<option value="${s.id}" ${s.id === l.owner ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table></div></section>` : ""}</div>`;
  $$("[data-unlock]", host).forEach((b) => (b.onclick = () => app.act(() => A.api("POST", "/unlock", { user: b.dataset.unlock }), `${app.staffName(b.dataset.unlock)} is unlocked`)));
  $$("[data-dev]", host).forEach((b) => (b.onclick = () => app.act(() => A.api("POST", "/devices", { id: b.dataset.dev, status: "approved" }), "Approved")));
  $$("[data-who]", host).forEach((r) => (r.onclick = () => app.go("pipeline", { who: r.dataset.who })));
  $$("[data-own]", host).forEach((s) => (s.onchange = () => app.act(() => A.api("POST", "/assign", { lead: s.dataset.own, to: s.value }), `Moved to ${app.staffName(s.value)}`)));
  $$("[data-view]", host).forEach((b) => (b.onclick = () => app.go("students", b.dataset.view === "Enrolled" ? { stage: "Enrolled" } : { view: b.dataset.view })));
  const heard = $("[data-heard]", host); if (heard) heard.onclick = () => app.go("students", { ids: unheard.ids, name: unheard.title });
  const even = $("[data-even]", host); if (even) even.onclick = () => B.shareEvenly(S, app.sure);
  wire(host, app);
  if (first) enter($$(".tl button, .hm section", host), { y: 12, step: 40 });
}
function wire(host, app) {
  $$("[data-open]", host).forEach((b) => (b.onclick = () => app.pick(b.dataset.open)));
  $$("[data-stage]", host).forEach((b) => (b.onclick = () => app.go("students", { stage: b.dataset.stage })));
  $$("[data-to]", host).forEach((b) => (b.onclick = () => app.go(b.dataset.to)));
}
