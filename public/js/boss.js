// What the pipeline, the team lead and the manager get on top: filters, speed of reply, safety at a glance and the money.
import { $, $$, esc, icon, modal, toast, CH, ago } from "./ui.js";
import * as A from "./api.js";
import { score, days, isCold, noNext, isLate } from "./insights.js";

const bar = (name, part, text, cls = "") => `<div><span>${esc(name)}</span><b><i class="${cls}" style="width:${Math.min(100, Math.max(0.4, part * 100))}%"></i></b><em>${text}</em></div>`;
export const bars = (rows, cls = "") => `<div class="hbars ${cls}">${rows.map((r) => bar(...r)).join("")}</div>`;
export const span = (ms) => (ms == null ? "No replies yet" : ms < 36e5 ? `${Math.max(1, Math.round(ms / 6e4))} min` : ms < 864e5 ? `${(ms / 36e5).toFixed(1)} h` : `${(ms / 864e5).toFixed(1)} days`);

// Counts are fetched when a screen that shows them is opened, and then kept for half a minute.
let kept = null, at = 0, asking = false;
export const forget = () => { kept = null; at = 0; };
export function stats(redraw) {
  if (!asking && Date.now() - at > 3e4) { asking = true; A.api("GET", "/stats").then((r) => { kept = r; at = Date.now(); asking = false; redraw(); }, () => { asking = false; at = Date.now(); }); }
  return kept;
}

// ---------- pipeline ----------
export const board = { q: "", course: "", who: "" };
export const onBoard = (l) => (!board.course || l.course === board.course) && (!board.who || l.owner === board.who) && (!board.q || [l.name, l.roll, l.city, l.course].some((x) => x.toLowerCase().includes(board.q.toLowerCase())));
export const boardTools = (S) => `<div class="boardtools"><input id="bq" type="search" placeholder="Search the pipeline" aria-label="Search the pipeline" value="${esc(board.q)}" autocomplete="off">
  <select id="bcourse" aria-label="Course"><option value="">Every course</option>${S.courses.map((c) => `<option ${c === board.course ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
  ${S.me.role === "counsellor" ? "" : `<select id="bwho" aria-label="Counsellor"><option value="">Every counsellor</option>${S.staff.filter((s) => s.role === "counsellor").map((s) => `<option value="${s.id}" ${s.id === board.who ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>`}</div>`;
export function wireBoard(redraw) {
  const q = $("#bq"); if (q) q.oninput = () => { board.q = q.value; redraw(); const n = $("#bq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  const c = $("#bcourse"); if (c) c.onchange = () => { board.course = c.value; redraw(); };
  const w = $("#bwho"); if (w) w.onchange = () => { board.who = w.value; redraw(); };
}
export const byHeat = (S) => (a, b) => score(b, S.stages).points - score(a, S.stages).points;
export function cardFacts(S, l) {
  const h = score(l, S.stages), quiet = days(l.touched), from = CH[l.source] || (l.source === "import" ? "Old list" : l.source);
  return `<span class="facts"><i class="heat ${h.label.toLowerCase()}" title="${esc(h.why.join(", "))}">${h.label}</i><i>${esc(from)}</i><i>${quiet ? `${quiet} d quiet` : "today"}</i>${noNext(l, S.lost) ? `<i class="warnchip">No next step</i>` : ""}</span>`;
}
export const cardClass = (S, l) => (isCold(l, S.lost) ? "cold" : "");

// ---------- team lead ----------
const picked = new Set();
export function teamExtras(S, s) {
  const cs = S.staff.filter((x) => x.role === "counsellor"), open = S.leads.filter((l) => l.stage !== "Enrolled" && l.stage !== S.lost);
  const hour = open.filter((l) => l.wait && Date.now() - l.wait > 36e5), late = open.filter((l) => isLate(l)), idle = open.filter((l) => noNext(l, S.lost));
  const todo = [[hour.length, "waiting over an hour. Ask their counsellor, or move them."], [late.length, "follow-ups are late."], [idle.length, "have no next step set."]];
  const rank = cs.map((c) => ({ c, won: S.leads.filter((l) => l.owner === c.id && l.stage === "Enrolled").length, speed: s?.reply[c.id] })).sort((a, b) => b.won - a.won || (a.speed ?? 9e15) - (b.speed ?? 9e15));
  const max = Math.max(1, ...cs.map((c) => s?.reply[c.id] || 0));
  return `${hour.length ? `<p class="strip">${icon("chat")}<b>${hour.length} student${hour.length === 1 ? " has" : "s have"} been waiting over an hour.</b></p>` : ""}
    <div class="tiles"><section class="corners panel"><h3>Today’s three things</h3><ol class="todo">${todo.map(([n, t]) => `<li class="${n ? "" : "done"}"><b>${n}</b> ${t}</li>`).join("")}</ol></section>
    <section class="corners panel"><h3>How fast they reply</h3>${s ? bars(cs.map((c) => [c.name, (s.reply[c.id] || 0) / max, span(s.reply[c.id])])) : `<p class="fine">Counting…</p>`}<p class="fine">The middle time from a student’s first message to the first reply.</p></section>
    <section class="corners panel"><h3>Leaderboard</h3><ol class="todo">${rank.map((r) => `<li><b>${esc(r.c.name)}</b> ${r.won} enrolled, ${r.speed == null ? "no replies yet" : "replies in " + span(r.speed)}</li>`).join("")}</ol></section>
    <section class="corners panel"><h3>Channels they use</h3><ul class="plain">${cs.map((c) => `<li><span><b>${esc(c.name)}</b><em>${Object.entries(s?.used[c.id] || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${CH[k]} ${n}`).join(", ") || "Nothing yet"}</em></span></li>`).join("")}</ul></section></div>`;
}
export function bulk(S) {
  const cs = S.staff.filter((x) => x.role === "counsellor" && !x.locked);
  return `<div class="bulk"><span id="npick">Tick students to move them together.</span><select id="bulkto" aria-label="Move ticked students to">${cs.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select><button class="btn line" id="bulkgo">Move ticked</button><button class="btn line" id="even">Share evenly</button></div>`;
}
export const tick = (l) => `<input type="checkbox" data-tick="${l.id}" aria-label="Choose ${esc(l.name)}" ${picked.has(l.id) ? "checked" : ""}>`;
export function wireBulk(S, sure) {
  const note = () => picked.size && ($("#npick").textContent = `${picked.size} ticked`);
  $$("[data-tick]").forEach((c) => (c.onchange = () => { c.checked ? picked.add(c.dataset.tick) : picked.delete(c.dataset.tick); note(); }));
  note();
  const move = async (list, to) => { for (const id of list) await A.api("POST", "/assign", { lead: id, to }); };
  $("#bulkgo").onclick = async () => {
    if (!picked.size) return toast("Tick some students first.");
    const to = $("#bulkto").value, list = [...picked]; picked.clear();
    try { await move(list, to); toast(`${list.length} moved`, "good"); } catch (e) { toast(e.message, "bad"); }
  };
  // Takes from whoever has most and gives to whoever has least, until nobody is more than one ahead.
  $("#even").onclick = () => {
    const cs = S.staff.filter((x) => x.role === "counsellor" && !x.locked), load = new Map(cs.map((c) => [c.id, S.leads.filter((l) => l.owner === c.id && l.stage !== "Enrolled" && l.stage !== S.lost && !l.wait)])), moves = [];
    for (let n = 0; n < 60; n++) {
      const sorted = [...load].sort((a, b) => b[1].length - a[1].length), [most, least] = [sorted[0], sorted.at(-1)];
      if (!most || most[1].length - least[1].length < 2) break;
      const l = most[1].pop(); least[1].push(l); moves.push([l.id, least[0]]);
    }
    if (!moves.length) return toast("Everyone already has a fair share.", "good");
    sure("Share students evenly?", `${moves.length} student${moves.length === 1 ? "" : "s"} who are not waiting on a reply will move from the busiest counsellors to the quietest.`, "Yes, share them", async () => { for (const [id, to] of moves) await A.api("POST", "/assign", { lead: id, to }); }, "Shared out");
  };
}

// ---------- manager: security ----------
export const logView = { q: "", kind: "" };
const KINDS = { "": "Everything", in: "Sign-ins", msg: "Messages and calls", stop: "Blocked" }, MATCH = { in: /sign|PIN|device/i, msg: /message|call|video|note|rang/i, stop: /blocked|wrong/i };
export const logFits = (a) => (!logView.kind || MATCH[logView.kind].test(a.action)) && (!logView.q || `${a.who} ${a.action} ${a.detail} ${a.on}`.toLowerCase().includes(logView.q.toLowerCase()));
export const logTools = () => `<div class="logfind"><input id="lq2" type="search" placeholder="Search the log" aria-label="Search the log" value="${esc(logView.q)}" autocomplete="off">${Object.entries(KINDS).map(([k, n]) => `<button class="btn line" data-kind="${k}" aria-pressed="${k === logView.kind}">${n}</button>`).join("")}</div>`;
export function wireLog(redraw) {
  const q = $("#lq2"); if (q) q.oninput = () => { logView.q = q.value; redraw(); const n = $("#lq2"); n?.focus(); n?.setSelectionRange(n.value.length, n.value.length); };
  $$("[data-kind]").forEach((b) => (b.onclick = () => { logView.kind = b.dataset.kind; redraw(); }));
}
export function safety(S) {
  const unknown = S.devices.filter((d) => d.status === "pending").length, locked = S.staff.filter((s) => s.locked).length;
  const list = [[true, "Numbers and emails are scrambled where they are stored"], [true, "Nobody can export the list, the manager included"], [true, `${S.devices.filter((d) => d.status === "approved").length} registered device${S.devices.filter((d) => d.status === "approved").length === 1 ? "" : "s"} can get in, and no others`], [S.nets.length > 0, "Only the office network is let in"], [!S.forged, "The log is as this computer remembers it"], [!unknown, unknown ? `${unknown} unknown device waiting for you` : "No unknown device is waiting"], [!locked, locked ? `${locked} locked out, have a word` : "Nobody is locked out"],
    [true, "Messages and notes are scrambled where they are stored"], [true, "Every change to a student is kept, with what it was before"],
    [!!S.two, S.two ? "Signing in takes a PIN, the manager’s yes and a phone code" : "Signing in takes a PIN only, so far"],
    [!!S.controls?.hours.on, S.controls?.hours.on ? `Counsellors get in only from ${S.controls.hours.from} to ${S.controls.hours.to}` : "Office hours are off: counsellors can sign in at night"],
    [(S.controls?.burst || 15) <= 15, `A screen locks after ${S.controls?.burst || 15} students opened in a minute`]];
  const score = Math.round((list.filter((x) => x[0]).length / list.length) * 100), c = S.controls || { hours: { on: false, from: "09:00", to: "19:00" }, burst: 15 };
  const types = {};
  for (const a of S.alerts) if (a.action.startsWith("Blocked")) { const k = a.action.replace("Blocked: ", ""); types[k] = (types[k] || 0) + 1; }
  const top = Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<h3>Safety check</h3><div class="score ${score >= 90 ? "good" : "fair"}"><b>${score}</b><span>out of 100, worked out from this office’s real settings</span></div><ul class="ticks">${list.map(([ok, t]) => `<li class="${ok ? "ok" : "no"}">${esc(t)}</li>`).join("")}</ul>
    <form id="controls" class="controls"><h3>Your rules</h3>
      <label class="tick"><input type="checkbox" name="on" ${c.hours.on ? "checked" : ""}> Office hours only for counsellors</label>
      <label>From<input type="time" name="from" value="${c.hours.from}" required></label><label>To<input type="time" name="to" value="${c.hours.to}" required></label>
      <label>Lock a screen after<select name="burst">${[5, 10, 15, 25].map((n) => `<option value="${n}" ${n === c.burst ? "selected" : ""}>${n} students a minute</option>`).join("")}</select></label>
      <button class="btn line">Save the rules</button></form>
    <div class="row"><button class="btn line" id="stored">${icon("lock")}What would a thief get?</button><button class="btn line" id="dpdp">${icon("shield")}Data protection law</button></div>
    ${top.length ? `<h3 class="trap">What has been blocked</h3>${bars(top.map(([k, n]) => [k[0].toUpperCase() + k.slice(1), n / top[0][1], n]), "wide1")}` : ""}`;
}
const DPDP = [["Ask before you collect", "The form and the walk-in both need a ticked consent box, saved with the date."], ["Use it only for that", "Contact details are only used to talk about admission, through the college’s own channels."], ["Let people see it", "The student’s page has “My data”, showing what the college holds."], ["Let them say stop", "One button stops all contact. Only the student can start it again."], ["Erase when asked", "The student or a manager can erase the record and every message."], ["Keep it safe", "Scrambled storage, registered devices, office network only, no export."], ["Know what happened", "Every view and change is in a log that shows if anyone tampers with it."]];
export function wireSafety() {
  const d = $("#dpdp"), s = $("#stored");
  if (d) d.onclick = () => modal(`<h2>India’s data protection law (DPDP)</h2><p>Its duties apply from May 2027. This is how EduCRM meets them today.</p><dl class="law">${DPDP.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`);
  if (s) s.onclick = async () => {
    try {
      const r = await A.api("GET", "/stored");
      modal(`<h2>What a thief would get</h2><p>Someone who copied the whole database would see this where the numbers are:</p><div class="table"><table><thead><tr><th>Roll no.</th><th>Phone, as stored</th><th>Email, as stored</th></tr></thead><tbody>${r.rows.map((x) => `<tr><td>${esc(x.roll || "")}</td><td class="seal">${esc(x.phone.slice(0, 26))}…</td><td class="seal">${x.email ? esc(x.email.slice(0, 26)) + "…" : "None"}</td></tr>`).join("")}</tbody></table></div><p>And the latest messages look like this:</p>${(r.said || []).map((t) => `<p class="seal">${esc(t.slice(3, 56))}…</p>`).join("")}<p class="fine">The key that unscrambles them is kept apart from the data.</p>`);
    } catch (e) { toast(e.message, "bad"); }
  };
}
export const lastSeen = (d) => (d.seen ? `, used ${ago(d.seen)}` : "");
export function rename(d) {
  modal(`<h2>Rename this device</h2><form class="form"><label>Name<input name="label" required minlength="2" maxlength="40" value="${esc(d.label)}" autocomplete="off"></label><button class="btn main wide">Save</button><p class="err" role="alert"></p></form>`, (el, close) => {
    $("form", el).onsubmit = async (e) => { e.preventDefault(); try { await A.api("POST", "/devices/name", { id: d.id, label: e.target.label.value }); close(); toast("Renamed", "good"); } catch (x) { $(".err", el).textContent = x.message; } };
  });
}

// ---------- manager: numbers and money ----------
export const RIVALS = [["EduCRM", 0], ["TeleCRM", 799], ["LeadSquared Sales Pro", 2500], ["LeadSquared Super", 5000]];
export const rupees = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
export function money(host, seats = 20) {
  const draw = (n) => {
    const max = n * 5000 * 12;
    $(".mbars", host).innerHTML = bars(RIVALS.map(([k, p]) => [k, (n * p * 12) / max, p ? rupees(n * p * 12) : "₹0", p ? "dim" : ""]), "wide1");
    $(".msave", host).textContent = `${n} counsellor${n === 1 ? "" : "s"} save ${rupees(n * 799 * 12)} a year against the cheapest of these.`;
    $("output", host).textContent = n;
  };
  host.innerHTML = `<label class="slide">Counsellors: <output></output><input type="range" min="1" max="100" value="${seats}" aria-label="Number of counsellors"></label><div class="mbars"></div><p class="msave"></p><p class="fine">A year of the others at their published monthly price for each user, checked 26 December 2026. EduCRM runs on the host’s free plan up to about 300 counsellors, then about $5 a month for the whole office.</p>`;
  $("input", host).oninput = (e) => draw(+e.target.value);
  draw(seats);
}
export function numberExtras(S, s) {
  const n = S.leads.length, src = {}, course = {};
  for (const l of S.leads) { const k = CH[l.source] || (l.source === "import" ? "Old list" : l.source); src[k] = (src[k] || 0) + 1; const c = (course[l.course] ||= [0, 0]); c[0]++; if (l.stage === "Enrolled") c[1]++; }
  const srcs = Object.entries(src).sort((a, b) => b[1] - a[1]), all = s ? Object.values(s.reply) : [], first = all.length ? all.sort((a, b) => a - b)[Math.floor(all.length / 2)] : null;
  const column = (list, label, height) => `<div class="cols" role="img" aria-label="${label}">${list.map(([name, v]) => `<div title="${name}: ${v}"><i style="height:${(v / height) * 100}%"></i><em>${name}</em></div>`).join("")}</div>`;
  const dayName = (i) => new Date(Date.now() - (13 - i) * 864e5).getDate(), busy = s ? s.hours.map((v, h) => [h % 3 ? "" : `${h % 12 || 12}${h < 12 ? "a" : "p"}`, v]).slice(7, 23) : [];
  return `<section class="corners panel"><h3 aria-level="2">First reply</h3><p class="bignum">${s ? span(first) : "…"}</p><p class="fine">The middle time from a student’s first message to the first reply.</p><h3 class="trap">Where enquiries come from</h3>${bars(srcs.map(([k, v]) => [k, v / Math.max(1, srcs[0][1]), v]))}</section>
    <section class="corners panel"><h3 aria-level="2">Enrolled out of each course</h3>${bars(Object.entries(course).sort((a, b) => b[1][0] - a[1][0]).map(([k, [all, won]]) => [k, won / all, `${won}/${all}`]))}<p class="fine">${n} students in all.</p></section>
    <section class="corners panel"><h3 aria-level="2">Enquiries, last 14 days</h3>${s ? column(s.days.map((v, i) => [String(dayName(i)), v]), "New enquiries each day", Math.max(1, ...s.days)) : `<p class="fine">Counting…</p>`}</section>
    <section class="corners panel"><h3 aria-level="2">When students write in</h3>${s ? column(busy, "Messages from students by hour of the day", Math.max(1, ...s.hours)) : `<p class="fine">Counting…</p>`}<p class="fine">India time. Put your people on when the bars are tall.</p></section>
    <section class="corners panel wide"><h3 aria-level="2">What this costs a year</h3><div id="money"></div></section>`;
}
