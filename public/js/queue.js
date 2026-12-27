// Queueing by hand. A document, a worry or a message is dragged onto the next follow-up, and a student onto a day or a colleague.
// Everything here can also be pressed: the plus in the follow-up box lists the same things, for a keyboard or a phone.
import { $, $$, esc, icon, toast, clock, day } from "./ui.js";
import { OUT, SPRING, still, clamp, menuAt } from "./lively.js";
import { PAPERS, RIGHT, SENT, papersOf } from "./papers.js";
import { followUps, held, initials, tone } from "./insights.js";
import { minds } from "./minds.js";
import { sound } from "./sound.js";
import * as A from "./api.js";

let app, thread = () => [], fresh = "";
export const setup = (tools) => { app = tools; };
export const reads = (fn) => { thread = fn; };
const first = (l) => l.name.split(" ")[0], short = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
const closed = (l) => !!l.stop || l.stage === "Enrolled" || l.stage === app.S.lost;
const PIC = { paper: "file", mind: "bulb", say: "chat" }, HUE = { paper: "file", mind: "note", say: "chat" };
const cut = (k) => [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
const small = (name) => name.replace(/^(Degree|Photo)/, (w) => w.toLowerCase());

// What one queued thing is called: as something to do when the time comes, or only its name.
export function called(l, k, brief) {
  const [kind, what] = cut(k);
  if (kind === "mind") return brief ? what : `Talk about ${what === "Exam" ? "the exam" : what.toLowerCase()}`;
  if (kind === "paper") { const s = l.docs?.[what]?.s; return brief ? PAPERS[what] : `${s === SENT ? "Check" : s === RIGHT ? "Checked" : "Ask for"} the ${small(PAPERS[what])}`; }
  const e = thread().find((x) => String(x.id) === what); return e ? (brief ? `“${short(e.text, 34)}”` : `Answer “${short(e.text, 46)}”`) : brief ? "their message" : "Answer their message";
}
export const toCover = (l) => (l.plan || []).filter((x) => !x.done);
export const covers = (l) => { const n = toCover(l).map((x) => called(l, x.k, true)); return n.length ? "To cover: " + n.slice(0, 2).join(", ") + (n.length > 2 ? ` and ${n.length - 2} more` : "") : ""; };

// ---------- the list inside the follow-up box ----------
export const grip = (k, name) => `<button type="button" class="qg" tabindex="-1" data-q="${esc(k)}" title="Drag onto the next follow-up, or press to add it" aria-label="Add ${esc(name)} to the next follow-up"><svg viewBox="0 0 10 16" aria-hidden="true">${[3, 8, 13].map((y) => `<circle cx="2.500" cy="${y}" r="1.300"/><circle cx="7.500" cy="${y}" r="1.300"/>`).join("")}</svg></button>`;
export const hand = (l, k) => (closed(l) ? "" : ` data-q="${esc(k)}"`);
export function box(l) {
  if (closed(l)) return ""; const list = l.plan || [];
  return `<div class="qb" id="qb">${list.length ? `<ul>${list.map((x) => { const [kind] = cut(x.k), name = called(l, x.k); return `<li class="${x.done ? "done" : ""} ${x.k === fresh ? "new" : ""}" data-ch="${HUE[kind]}"><button type="button" class="qb-ok" data-tick="${esc(x.k)}" aria-pressed="${!!x.done}" aria-label="${esc(name)}, covered">${icon("check")}</button><span title="${esc(name)}">${esc(name)}</span><button type="button" class="qb-x" data-off="${esc(x.k)}" title="Take it off" aria-label="Take off ${esc(name)}">${icon("close")}</button></li>`; }).join("")}</ul>` : ""}
    <button type="button" class="qb-add" aria-haspopup="menu">${icon("plus")}<span>${list.length ? "Add more" : "Drag things to cover here"}</span><b>Drop it here</b></button></div>`;
}
export function wire(el, l) {
  const b = $("#qb", el); if (!b) return;
  $$("[data-tick]", b).forEach((x) => (x.onclick = () => { const done = x.getAttribute("aria-pressed") !== "true"; x.setAttribute("aria-pressed", done); x.closest("li").classList.toggle("done", done); if (done) sound("tick"); set(l, { k: x.dataset.tick, done }); }));
  $$("[data-off]", b).forEach((x) => (x.onclick = () => set(l, { k: x.dataset.off, on: false })));
  $(".qb-add", b).onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), has = new Set((l.plan || []).map((x) => x.k)), said = [...thread()].reverse().find((x) => x.dir === "in" && !["file", "call", "video", "walkin", "form"].includes(x.ch));
    const list = [...papersOf(l).filter((p) => p.s !== RIGHT).map((p) => "paper:" + p.kind), ...minds(thread()).map((m) => "mind:" + m.topic), ...(said ? ["say:" + said.id] : [])].filter((k) => !has.has(k));
    list.length ? menuAt(r.left, r.bottom + 4, list.map((k) => [PIC[cut(k)[0]], called(l, k), () => add(l, k)]), "Cover at the next follow-up") : toast("Everything is on the list already.");
  };
}
const set = (l, data) => app.act(() => A.api("POST", `/lead/${l.id}/plan`, data));
export async function add(l, k) {
  if ((l.plan || []).some((x) => x.k === k)) return toast("That is on the list already.");
  fresh = k; setTimeout(() => { if (fresh === k) fresh = ""; }, 1500);
  if (!(await set(l, { k, on: true }))) return; sound("tick");
  toast(l.due && l.due < Date.now() ? "Queued. This follow-up is overdue, so pick a new time" : l.due ? `Queued for ${day(l.due) === "Today" ? "today" : new Date(l.due).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${clock(l.due)}` : "Queued. Now pick a time for the follow-up", "good");
}

// The next working days at ten, after whatever is still possible today.
function slots(now = Date.now()) {
  const soon = followUps(now).filter(([k]) => /hour|Today/.test(k)).map(([k, t]) => [k.startsWith("Today") ? "Today" : k, t]);
  for (let i = 1; soon.length < 6; i++) { const d = new Date(now); d.setDate(d.getDate() + i); d.setHours(10, 0, 0, 0); if (d.getDay()) soon.push([i === 1 ? "Tomorrow" : d.toLocaleDateString("en-IN", { weekday: "long" }), +d]); }
  return soon;
}
// ---------- the days that rise when a student is picked up ----------
const face = (name) => `<i class="av t${tone(name)}">${esc(initials(name))}</i>`;
function dock(l) {
  const S = app.S, boss = S.me.role !== "counsellor", days = l.stop ? [] : slots(), staff = boss ? S.staff.filter((s) => s.role === "counsellor" && s.id !== l.owner && !s.locked) : [], d = document.createElement("div");
  d.className = "app qd"; d.setAttribute("aria-hidden", "true");
  d.innerHTML = `${days.length ? `<section><h3>${icon("clock")}Follow up with ${esc(first(l))}</h3><div>${days.map(([name, t]) => `<span data-qz="due" data-t="${t}"><b>${name}</b><em>${/^(To|In)/.test(name) ? "" : `${new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, `}${clock(t).replace(":00", "")}</em></span>`).join("")}</div></section>` : ""}
    ${staff.length ? `<section><h3>${icon("people")}Or give ${esc(first(l))} to</h3><div>${staff.map((s) => `<span data-qz="own" data-to="${s.id}">${face(s.name)}<b>${esc(s.name.split(" ")[0])}</b><em>${held(S, s.id)} students</em></span>`).join("")}</div></section>` : ""}`;
  document.body.append(d); if (!still()) { d.animate([{ opacity: 0, transform: "translate(-50%,60px)" }, { opacity: 1, transform: "translate(-50%,0)" }], { duration: 380, easing: SPRING }); $$("[data-qz]", d).forEach((x, i) => x.animate([{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 40 + i * 26, easing: OUT, fill: "backwards" })); }
  return () => { if (still()) return d.remove(); d.animate([{}, { opacity: 0, transform: "translate(-50%,50px)" }], { duration: 170, easing: "ease-in", fill: "forwards" }).onfinish = () => d.remove(); };
}
async function plant(l, z) {
  if (z.dataset.qz === "own") {
    const was = l.owner, to = z.dataset.to, give = (x) => app.act(() => A.api("POST", "/assign", { lead: l.id, to: x }));
    if (await give(to)) toast(`${first(l)} is with ${app.staffName(to)} now`, "good", ["Undo", () => give(was)]); return;
  }
  const t = +z.dataset.t, was = l.due, put = (due) => app.act(() => A.api("POST", `/lead/${l.id}/due`, { due }));
  if (await put(t)) { sound("tick"); toast(`${first(l)}: follow up ${day(t) === "Today" ? "today" : new Date(t).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${clock(t)}`, "good", was && was < Date.now() - 864e5 ? undefined : ["Undo", () => put(was || 0)]); }
}

// ---------- the hand ----------
const ROWS = ".ib-row[data-id],.do[data-id],.hm-long tr";
function lift(e) {
  if (!app || e.button || $("dialog[open]")) return;
  const q = e.target.closest?.("[data-q]"), row = !q && e.target.closest?.(ROWS); if (!q && !row) return;
  if (e.target.closest(q ? ".btn,a,em" : ".btn,select,input,.ng") || (e.pointerType !== "mouse" && !e.target.closest(".qg"))) return;
  const l = q ? app.open() : app.lead(row.dataset.id || $("[data-open]", row)?.dataset.open); if (!l || (row && (closed(l) || l.guest))) return;
  const x0 = e.clientX, y0 = e.clientY, id = e.pointerId; let g = null, over = null, x = x0, y = y0, vx = 0, tilt = 0, frame, away = null;
  const start = () => {
    g = document.createElement("div"); g.className = "app qh"; g.setAttribute("aria-hidden", "true");
    g.innerHTML = q ? `<span data-ch="${HUE[cut(q.dataset.q)[0]]}">${icon(PIC[cut(q.dataset.q)[0]])}<b>${esc(called(l, q.dataset.q, true))}</b></span>` : `<span>${face(l.name)}<b>${esc(l.name)}</b></span>`;
    document.body.append(g); (q?.closest("li,article") || q || row).classList.add("qaway"); const root = document.documentElement.dataset; root.carrying = ""; root.queue = q ? "item" : "student"; getSelection()?.removeAllRanges();
    if (q) $("#qb")?.scrollIntoView({ block: "nearest" }); else away = dock(l); tick();
  };
  const tick = () => { if (!g) return; tilt += (clamp(vx * 0.8, -12, 12) - tilt) * 0.18; vx *= 0.86; g.style.transform = `translate(${x}px,${y}px) translate(-50%,-62%) rotate(${still() ? 0 : tilt.toFixed(2)}deg)`; frame = requestAnimationFrame(tick); };
  const move = (m) => {
    if (m.pointerId !== id) return; if (!g) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < 7) return; start(); }
    vx = vx * 0.5 + (m.clientX - x) * 0.5; x = m.clientX; y = m.clientY; m.preventDefault();
    const at = document.elementFromPoint(x, y)?.closest(q ? ".due1" : "[data-qz]") || null; if (at !== over) { over?.classList.remove("over"); over = at; over?.classList.add("over"); }
  };
  const end = (u) => {
    if (u.pointerId !== undefined && u.pointerId !== id) return;
    for (const [n, f, c] of [["pointermove", move], ["pointerup", end], ["pointercancel", end], ["keydown", quit, true]]) removeEventListener(n, f, c); if (!g) return;
    const eat = (k) => { k.stopPropagation(); k.preventDefault(); }; addEventListener("click", eat, { capture: true, once: true }); setTimeout(() => removeEventListener("click", eat, true), 60);
    cancelAnimationFrame(frame); const h = g, z = u.type === "pointerup" ? over : null, root = document.documentElement.dataset; g = null; over?.classList.remove("over"); delete root.carrying; delete root.queue; $$(".qaway").forEach((k) => k.classList.remove("qaway"));
    if (still()) h.remove();
    else if (z) { const r = (q ? $("#qb") || z : z).getBoundingClientRect(); h.animate([{ transform: h.style.transform }, { transform: `translate(${r.left + r.width / 2}px,${r.top + r.height / 2}px) translate(-50%,-50%) scale(.6)`, opacity: 0 }], { duration: 230, easing: OUT }).onfinish = () => h.remove(); z.animate([{ transform: "scale(1)" }, { transform: "scale(1.035)" }, { transform: "scale(1)" }], { duration: 340, delay: 110, easing: OUT }); }
    else h.animate([{ transform: h.style.transform }, { transform: `translate(${x0}px,${y0}px) translate(-50%,-62%) scale(.8)`, opacity: 0 }], { duration: 260, easing: OUT }).onfinish = () => h.remove();
    if (z) q ? add(app.lead(l.id) || l, q.dataset.q) : plant(l, z); if (away) z ? setTimeout(away, 260) : away();
  };
  const quit = (k) => { if (k.key === "Escape" && g) { k.stopPropagation(); end({ type: "cancel" }); } };
  for (const [n, f, c] of [["pointermove", move], ["pointerup", end], ["pointercancel", end], ["keydown", quit, true]]) addEventListener(n, f, c);
}
addEventListener("pointerdown", lift);
addEventListener("dragstart", (e) => { if (e.target.closest?.("[data-q]," + ROWS)) e.preventDefault(); });
// A press on the small handle, without dragging, adds it as well.
addEventListener("click", (e) => { const b = e.target.closest?.(".qg"); if (b && app?.open()) { e.stopPropagation(); e.preventDefault(); add(app.open(), b.dataset.q); } }, true);
