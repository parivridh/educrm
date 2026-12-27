// Every follow-up: the chosen day as a sky with the sun on the clock, four weeks under it, and the day's list beside it.
import { $, $$, esc, clock, until, icon, calm } from "./ui.js";
import { sash } from "./sash.js";
import { avatar } from "./today.js";
import { toCover, covers } from "./queue.js";
import * as A from "./api.js";
import { isLate, nextDay, first } from "./insights.js";
import { FROM, TO, spot, hourAt, onDate, sky, stack, left } from "./sky.js";

const key = (t) => new Date(t).toDateString(), at = (t) => new Date(t).getHours() + new Date(t).getMinutes() / 60, label = (h) => clock(onDate(Date.now(), h)).replace(":00", "");
const OUT = "cubic-bezier(.23,1,.32,1)", still = () => calm || "still" in document.documentElement.dataset;
// Four weeks at a time, this week first.
const monday = (t, weeks = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + weeks * 7); return d; };
let month, chosen = key(Date.now()), sun = null, run = 0, ticker, held = null, last = {};

// The college under the sky. Our own drawing: a few buildings whose windows light up at dusk.
const block = (x, w, h, cols) => { let s = `<path d="M${x} 60V${60 - h}h${w}V60z"/>`; for (let y = 60 - h + 6; y < 50; y += 8) for (let i = 0; i < cols; i++) s += `<rect class="${(x + i * 3 + y) % 4 ? "lit" : "dim"}" x="${x + 5 + (i * (w - 8)) / cols}" y="${y}" width="4" height="4"/>`; return s; };
const CAMPUS = `<svg class="sk-town" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path class="hill" d="M0 60V40C120 18 230 22 350 36s230 12 330-4 230-14 320 6v22z"/><g>${block(70, 74, 30, 6)}${block(152, 40, 42, 3)}${block(610, 60, 26, 5)}${block(676, 92, 38, 8)}${block(776, 52, 24, 4)}<path d="M700 22l22-13 22 13zM172 18l0-12M172 6l12 3-12 4z"/></g><path class="turf" d="M0 60V51c180-6 340 3 520-1s320-4 480 1v9z"/></svg>`;
const cloud = (n) => `<svg class="sk-cloud c${n}" viewBox="0 0 120 44" aria-hidden="true"><path d="M20 40a14 14 0 0 1 2-28 22 22 0 0 1 40-4 17 17 0 0 1 28 10 11 11 0 0 1 8 22z"/></svg>`;
const STARS = Array.from({ length: 46 }, (_, i) => `<i style="left:${(i * 61.8) % 100}%;top:${(i * 37.3) % 66}%;--d:${(i % 7) * 0.5}s;--s:${1 + (i % 3)}px"></i>`).join("");
const ARC = "M" + Array.from({ length: 41 }, (_, i) => { const s = spot(FROM + ((TO - FROM) * i) / 40); return `${s.x} ${s.y.toFixed(2)}`; }).join("L");

function shell(host) {
  host.innerHTML = `<div class="cd"><section class="sk" id="sk" aria-label="The day as a sky"><div class="sk-stars" aria-hidden="true">${STARS}<b></b></div><i class="sk-moon" aria-hidden="true"></i>${cloud(1)}${cloud(2)}${cloud(3)}
      <svg class="sk-arc" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${ARC}"/></svg><svg class="sk-arc done" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${ARC}"/></svg>
      <i class="sk-sun" aria-hidden="true"></i>${CAMPUS}<ol class="sk-hours" aria-hidden="true">${[8, 10, 12, 14, 16, 18, 20].map((h) => `<li style="left:${spot(h).x}%">${label(h)}</li>`).join("")}</ol>
      <header><button type="button" data-step="-1" aria-label="Day before">${icon("back")}</button><div><h2 id="sk-day"></h2><p id="sk-next" aria-live="polite"></p></div><button type="button" data-step="1" class="on1" aria-label="Day after">${icon("back")}</button></header>
      <div class="sk-faces" id="sk-faces"></div><output class="sk-tip" id="sk-tip" hidden></output></section>
    <section class="cd-m"><header><h2 id="cd-name"></h2><button class="btn line" data-go="-1" aria-label="Four weeks before">‹</button><button class="btn line" data-go="0">Today</button><button class="btn line" data-go="1" aria-label="Four weeks after">›</button></header><div class="cd-grid" id="cd-grid"></div></section>
    <aside>${sash("cd")}<div id="cd-day"></div></aside></div>`;
  $("#sk-faces").onpointerdown = grab; last = {}; sun = null;
}
// The sun, the light and everything that depends on the hour. One call for each frame.
function light(h) {
  const el = $("#sk"); if (!el) return; sun = h;
  const s = spot(((h % 24) + 24) % 24), c = sky(h), set = (k, v) => el.style.setProperty(k, v);
  c.colours.forEach((x, i) => set("--k" + i, x)); set("--n", c.night.toFixed(3)); set("--sx", s.x.toFixed(2) + "%"); set("--sy", Math.min(130, s.y).toFixed(2) + "%");
}
// Moving to another day runs the clock through the night: the sun sets, the stars come out, and it rises on the new day.
function travel(to, night, swap) {
  const id = ++run, from = sun ?? 5, end = night > 0 ? 24 + to : night < 0 ? to - 24 : to, ms = night ? 1500 : 1700, t0 = performance.now(), turn = night > 0 ? 24 : night < 0 ? 0 : -99;
  if (still() || Math.abs(end - from) < 0.4) { swap(true); return light(to); }
  let done = turn === -99; if (done) swap(false);
  const step = (t) => {
    if (id !== run || !$("#sk")) return; const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, h = from + (end - from) * e;
    if (!done && (night > 0 ? h >= turn : h <= turn)) { done = true; swap(false); }
    light(h); $$(".sk-f:not(.in)").forEach((f) => { if (done && (+f.dataset.h <= (h % 24) || p === 1)) f.classList.add("in"); });
    p < 1 ? requestAnimationFrame(step) : (light(to), $$(".sk-f").forEach((f) => f.classList.add("in")));
  };
  requestAnimationFrame(step);
  setTimeout(() => { if (id === run && $("#sk")) { if (!done) { done = true; swap(true); } $$(".sk-f").forEach((f) => f.classList.add("in")); light(to); } }, ms + 400); // a tab in the background draws no frames
}

export function drawCalendar(host, S, app) {
  const now = Date.now(), today = key(now), fresh = !$("#sk", host); month ||= monday(now);
  if (fresh) shell(host); if (held) return; // never redraw under a hand that is dragging somebody
  const due = S.leads.filter((l) => l.due && !l.wait && l.stage !== "Enrolled" && l.stage !== S.lost && !l.stop).sort((a, b) => a.due - b.due), days = {}, came = {};
  for (const l of due) (days[key(l.due)] ||= []).push(l);
  for (const l of S.leads) if (l.created) came[key(l.created)] = (came[key(l.created)] || 0) + 1;
  const list = days[chosen] || [], c = (l) => `s${S.stages.indexOf(l.stage)}`, who = (l) => S.staff.find((s) => s.id === l.owner)?.name.split(" ")[0] || "Nobody";

  // ----- the sky -----
  const name = new Date(chosen).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }), isToday = chosen === today;
  const faces = () => {
    const put = stack(list.map((l) => ({ l, h: at(l.due) }))), over = put.filter((x) => x.over);
    return put.filter((x) => !x.over).map(({ l, h, x, y, lane, up }) => `<button type="button" class="sk-f ${c(l)} ${isLate(l) ? "late" : ""} ${up ? "up" : ""}" data-f="${l.id}" data-h="${h}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--lane:${lane};--w:${(x % 5) * -0.7}s" title="${esc(l.name)}, ${clock(l.due)}. Drag to move, press to open"><span>${avatar(l.name)}<b>${esc(first(l))}</b><i class="sr">${esc(l.name.split(" ").slice(1).join(" "))}, ${clock(l.due)}</i></span></button>`).join("") + (over.length ? `<i class="sk-more" style="left:${over[0].x}%;top:${over[0].y}%">+${over.length} more</i>` : "");
  };
  const says = () => {
    const el = $("#sk-next"); if (!el) return clearInterval(ticker);
    const next = list.find((l) => l.due > Date.now()), n = list.length, how = `${n} follow-up${n === 1 ? "" : "s"}`;
    el.textContent = !n ? "Nothing planned. Drop a face on this day to fill it." : next && key(Date.now()) === chosen ? `${how}. Next is ${first(next)}, ${left(next.due - Date.now())}.` : isToday ? `${how}, all past their time.` : `${how}. Drag a face to change the time.`;
    if (isToday && !held && +el.dataset.run === run) light(at(Date.now()));
  };
  const swap = (quick) => { const box = $("#sk-faces"); box.innerHTML = faces(); $("#sk-day").textContent = isToday ? `Today, ${name}` : name; says(); if (quick) $$(".sk-f", box).forEach((f) => f.classList.add("in")); };
  const sig = JSON.stringify([chosen, list.map((l) => [l.id, l.due, l.stage, isLate(l)])]), to = isToday ? at(now) : list.length ? at(list[0].due) : 10;
  if (last.day !== chosen) { const way = fresh ? 0 : Math.sign(new Date(chosen) - new Date(last.day)); if (way) $$(".sk-f").forEach((f) => f.classList.remove("in")); travel(to, way, swap); }
  else if (last.sig !== sig) swap(true);
  last = { ...last, day: chosen, sig }; $("#sk-next").dataset.run = run; clearInterval(ticker); ticker = setInterval(says, 20000);

  // ----- the weeks -----
  const weeks = Array.from({ length: 28 }, (_, i) => { const d = new Date(month); d.setDate(month.getDate() + i); return d; }), turned = +month - (last.month ?? 0), short = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long" });
  $("#cd-name").textContent = `${short(weeks[0])} to ${short(weeks[27])}`;
  $("#cd-grid").innerHTML = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<i>${d}</i>`).join("") + weeks.map((d) => {
    const k = key(d), ls = days[k] || [], n = came[k] || 0;
    return `<button data-day="${k}" class="${k === today ? "now" : ""} ${ls.some((l) => isLate(l)) ? "late" : ""} ${+d < now && k !== today ? "gone" : ""}" style="--heat:${Math.min(5, ls.length)}" aria-pressed="${k === chosen}"><b>${d.getDate()}${d.getDate() === 1 ? ` ${d.toLocaleDateString("en-IN", { month: "short" })}` : ""}</b><i class="sr">${d.toLocaleDateString("en-IN", { month: "long" })}${ls.length ? `, ${ls.length} to follow up` : ""}</i>${n ? `<em title="${n} new enquir${n === 1 ? "y" : "ies"} came in">+${n} new</em>` : ""}<span class="cd-w">${ls.slice(0, 4).map((l) => avatar(l.name)).join("")}${ls.length > 4 ? `<u>+${ls.length - 4}</u>` : ""}</span></button>`;
  }).join("");
  if (turned && !still()) $$("#cd-grid button").forEach((b, i) => b.animate([{ opacity: 0, transform: `perspective(500px) rotateX(${last.month && turned < 0 ? 75 : -75}deg) translateY(${last.month && turned < 0 ? -14 : 14}px)` }, { opacity: 1, transform: "none" }], { duration: 420, delay: ((i % 7) + Math.floor(i / 7)) * 32, easing: OUT, fill: "backwards" }));
  last.month = +month;

  // ----- the list -----
  const card = (l, late) => `<article class="dp-one ${c(l)} ${late || isLate(l) ? "late" : ""}"><button class="person" data-open="${l.id}">${avatar(l.name)}<span><b>${esc(l.name)}</b><em>${late ? until(l.due).replace(" late", " overdue") : key(l.due) === chosen ? clock(l.due) : `${new Date(l.due).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${clock(l.due)}`}, ${esc(S.me.role === "counsellor" ? l.stage : who(l))}</em>${toCover(l).length ? `<i class="qn" title="${esc(covers(l))}">${icon("check")}${toCover(l).length} to cover</i>` : ""}</span></button><button class="btn line icon1" data-later="${l.id}" title="Move to the next day" aria-label="+1 day, move ${esc(l.name)} to the next day">+1 day</button><button class="btn line icon1 ok1" data-done="${l.id}" title="Done" aria-label="Follow-up with ${esc(l.name)} is done">${icon("check")}</button></article>`;
  const rest = due.filter((l) => isLate(l) && key(l.due) !== chosen), soon = due.filter((l) => l.due > now && key(l.due) !== chosen).slice(0, Math.max(2, 6 - list.length));
  $("#cd-day").innerHTML = `${rest.length ? `<div class="dp-late"><h3>${icon("alert")}Overdue from earlier</h3>${rest.slice(0, 8).map((l) => card(l, true)).join("")}</div>` : ""}
    <div class="dp-set"><h3>${icon("clock")}${isToday ? "Today" : new Date(chosen).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}<span>${list.length || ""}</span></h3>${list.map((l) => card(l)).join("") || `<p>Nobody to get back to.</p>`}</div>
    ${soon.length ? `<div class="dp-set soon1"><h3>${icon("calendar")}Coming up</h3>${soon.map((l) => card(l)).join("")}</div>` : ""}`;

  host.onclick = (e) => {
    const b = e.target.closest("button"), d = b?.dataset; if (!d) return;
    if (d.open) return app.pick(d.open);
    if (d.f) return e.detail === 0 ? app.pick(d.f) : undefined; // a mouse is handled by grab(), a keyboard here
    const l = S.leads.find((x) => x.id === (d.done || d.later));
    if (d.done) { cheer(l.id, b); return app.act(() => A.api("POST", `/lead/${l.id}/due`, { due: 0 }), `Follow-up with ${first(l)} done`); }
    if (d.later) return app.act(() => A.api("POST", `/lead/${l.id}/due`, { due: nextDay(l.due) }), "Moved by a day");
    if (d.day) chosen = d.day;
    if (d.step) { const n = new Date(chosen); n.setDate(n.getDate() + +d.step); chosen = key(n); if (n < month || n - month > 27.5 * 864e5) month = monday(n); }
    if (d.go) { const n = +d.go; month = n ? monday(month, n * 4) : monday(Date.now()); if (!n) chosen = key(Date.now()); }
    if (d.day || d.go || d.step) { drawCalendar(host, S, app); if (d.day) $(`[data-day="${d.day}"]`, host)?.focus({ preventScroll: true }); }
  };
  move = (id, t) => app.act(() => A.api("POST", `/lead/${id}/due`, { due: t }), `Moved to ${key(t) === key(Date.now()) ? "today" : new Date(t).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${clock(t)}`);
  open = (id) => app.pick(id); again = () => { last.sig = ""; drawCalendar(host, S, app); };
}
let move, open, again;

// Picking a face up: along the sky it changes the hour, let go over the month it changes the day.
function grab(e) {
  const f = e.target.closest(".sk-f"); if (!f || e.button) return;
  const box = $("#sk"), tip = $("#sk-tip"), x0 = e.clientX, y0 = e.clientY, id = f.dataset.f, was = +f.dataset.h; let far = false, h = was, cell = null;
  f.setPointerCapture(e.pointerId); held = id;
  f.onpointermove = (m) => {
    if (!far && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
    if (!far) { far = true; f.classList.add("held"); tip.hidden = false; }
    const r = box.getBoundingClientRect(), over = document.elementsFromPoint(m.clientX, m.clientY).find((x) => x.dataset?.day);
    if (cell !== over) { cell?.classList.remove("drop"); cell = over && !over.classList.contains("gone") ? over : null; cell?.classList.add("drop"); }
    const px = ((m.clientX - r.left) / r.width) * 100, py = ((m.clientY - r.top) / r.height) * 100;
    if (over || py > 104) { f.style.left = px + "%"; f.style.top = py + "%"; f.classList.add("loose"); tip.textContent = cell ? `${new Date(cell.dataset.day).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${label(was)}` : over ? "That day is over" : "Drop on a day"; }
    else { h = hourAt(px, chosen === key(Date.now()) ? at(Date.now()) + 0.02 : 0); const s = spot(h); f.style.left = s.x + "%"; f.style.top = s.y + "%"; f.classList.remove("loose"); light(h); tip.textContent = label(h); }
    tip.style.left = f.style.left; tip.style.top = f.style.top;
  };
  const end = (ok) => {
    f.onpointermove = f.onpointerup = f.onpointercancel = null; held = null; tip.hidden = true; cell?.classList.remove("drop"); f.classList.remove("held", "loose");
    if (!far) return ok && open(id);
    const day = cell ? cell.dataset.day : chosen, t = onDate(day, cell ? was : h), loose = !cell && +f.style.top.slice(0, -1) > 104;
    if (chosen === key(Date.now())) light(at(Date.now()));
    if (!ok || loose || t < Date.now() || (day === chosen && h === was)) { again(); return; }
    if (cell && !still()) cell.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 420, easing: OUT });
    Promise.resolve(move(id, t)).finally(again);
  };
  f.onpointerup = () => end(true); f.onpointercancel = () => end(false);
}
// Done: the face flies off and the sky lights up for a second.
function cheer(id, from) {
  if (still()) return; const f = $(`.sk-f[data-f="${id}"]`), box = $("#sk").getBoundingClientRect(), r = (f || from).getBoundingClientRect(), z = $("#sk").offsetWidth / box.width || 1;
  const bits = document.createElement("div"); bits.className = "sk-bits"; bits.style.cssText = `left:${(r.left + r.width / 2 - box.left) * z}px;top:${Math.min(box.height - 20, Math.max(20, r.top + r.height / 2 - box.top)) * z}px`;
  bits.innerHTML = "<i></i>".repeat(26); $("#sk").append(bits);
  [...bits.children].forEach((b, i) => { const a = (i / 26) * 6.283, d = 60 + ((i * 37) % 90); b.style.background = `var(--s${i % 5})`; b.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) rotate(${i * 60}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${Math.cos(a) * d * 1.1}px,${Math.sin(a) * d + 70}px) rotate(${i * 120}deg) scale(.4)`, opacity: 0 }], { duration: 1300, easing: OUT, fill: "forwards" }); });
  setTimeout(() => bits.remove(), 1400);
}
