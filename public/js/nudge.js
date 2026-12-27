// The nudge: a lead or a manager presses a bell, and the counsellor's screen says which students are waiting. The bell then counts the
// answers as they go out. Who has been answered is read from the students themselves, so nobody has to report anything.
import { $, $$, esc, icon, modal, toast, calm } from "./ui.js";
import { OUT, SPRING, still, spark } from "./lively.js";
import { avatar, waited } from "./today.js";
import { canWrite } from "./writer.js";
import { sound } from "./sound.js";
import * as A from "./api.js";

const HOUR = 36e5, LONG = 6 * HOUR, AGAIN = 5 * 6e4, FRESH = 45 * 6e4;
const first = (n) => n.split(" ")[0], many = (n) => `${n} student${n === 1 ? "" : "s"}`;
const open = (S, l) => l.stage !== "Enrolled" && l.stage !== S.lost;
export const waiting = (S, owner) => S.leads.filter((l) => l.wait && open(S, l) && (!owner || l.owner === owner)).sort((a, b) => a.wait - b.wait);
const of = (S, id) => (S.nudges || []).find((n) => n.to === id);
// Still open: the same counsellor, and the same question that was waiting when the bell rang.
export const left = (S, n) => S.leads.filter((l) => n.ids.includes(l.id) && l.owner === n.to && l.wait && l.wait <= n.ts).sort((a, b) => a.wait - b.wait);
const ring = (done, all) => `<svg class="ng-ring" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.500"/><circle cx="10" cy="10" r="7.500" pathLength="100" style="stroke-dasharray:${(done / all) * 100} 100"/></svg>`;

// The bell beside a counsellor. It is quiet for an hour, asks to be pressed after that, and turns red after six.
export function bell(S, who) {
  const w = waiting(S, who.id), n = of(S, who.id), l = n && left(S, n), age = n && Date.now() - n.ts;
  if (n && l.length && age < 6 * HOUR) { const done = n.ids.length - l.length; return `<button type="button" class="ng on" data-nudge="${who.id}" title="Nudged ${esc(waited(n.ts).toLowerCase())}. ${age < AGAIN ? "" : "Press to nudge again"}">${ring(done, n.ids.length)}${done ? `${done} of ${n.ids.length} answered` : n.ok ? "On it" : "Nudged"}</button>`; }
  if (n && !l.length && age < FRESH) return `<span class="ng ok">${icon("check")}All answered</span>`;
  if (!w.length || Date.now() - w[0].wait < HOUR || who.locked) return "";
  return `<button type="button" class="ng${Date.now() - w[0].wait > LONG ? " hot" : ""}" data-nudge="${who.id}" title="Remind ${esc(first(who.name))} about ${many(w.length)}">${icon("bell")}Nudge ${esc(first(who.name))}</button>`;
}
// The bell in the row of one student. It rings for the counsellor who owes them an answer, so it carries the counsellor's name.
export function bellOne(S, l) {
  const n = of(S, l.owner), asked = n?.ids.includes(l.id) && l.wait <= n.ts, who = S.staff.find((s) => s.id === l.owner); if (!who) return "";
  return l.wait ? `<button type="button" class="ng ${asked ? "on" : Date.now() - l.wait > LONG ? "hot" : ""}" data-nudge1="${l.id}" ${asked ? "disabled" : ""} title="${asked ? `Nudged ${esc(waited(n.ts).toLowerCase())}` : `Remind ${esc(first(who.name))} to answer ${esc(first(l.name))}`}">${icon(asked ? "check" : "bell")}${asked ? `${esc(first(who.name))} nudged` : `Nudge ${esc(first(who.name))}`}<i class="sr"> about ${esc(l.name)}</i></button>` : "";
}
export function wireBells(root, app) {
  $$("[data-nudge]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); choose(app, waiting(app.S, b.dataset.nudge).map((l) => l.id), b); }));
  $$("[data-nudge1]", root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const l = app.lead(b.dataset.nudge1); swing(b); send(app, [l.id], "", b); }));
}

function swing(el) { const i = el && $(".i", el); if (i && !still()) i.animate([0, 22, -18, 13, -9, 5, 0].map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 620, easing: "ease-out" }); }
export async function send(app, ids, note, from) {
  const face = from && ($(".hm-team [data-who='" + app.lead(ids[0])?.owner + "'] .av") || $(".ng1-who .av")), r = await app.act(() => A.api("POST", "/nudge", { ids, note })); if (!r) return false;
  sound("tick"); if (face && from.isConnected) spark(from, face, "#ff9f5a");
  const names = r.sent.map((x) => first(app.staffName(x.to))), n = r.sent.reduce((s, x) => s + x.n, 0), away = r.sent.every((x) => !app.S.staff.find((s) => s.id === x.to)?.online);
  toast(`${names.length > 2 ? `${names.length} counsellors` : names.join(" and ")} nudged to answer ${many(n)}${away ? `. They are away, so it waits on their screen` : ""}`, "good"); return true;
}

// Which students, and a word with it if you like. Everyone is ticked already, so two presses are enough.
export function choose(app, ids, from) {
  const S = app.S, list = ids.map(app.lead).filter((l) => l?.wait).sort((a, b) => a.wait - b.wait); if (!list.length) return toast("Nobody is waiting any more.");
  const own = [...new Set(list.map((l) => l.owner))], one = own.length === 1 && S.staff.find((s) => s.id === own[0]), picked = new Set(list.map((l) => l.id));
  modal(`<div class="ng1"><header>${one ? `<span class="ng1-who">${avatar(one.name)}<i class="ng1-bell">${icon("bell")}</i></span>` : `<i class="ng1-bell">${icon("bell")}</i>`}<div><h2>Nudge ${one ? esc(first(one.name)) : `${own.length} counsellors`}</h2><p>${one ? (one.online ? `${esc(first(one.name))} is online and sees it at once.` : `${esc(first(one.name))} is away. It is the first thing on their screen when they are back.`) : "Each one sees only their own students."}</p></div></header>
      <h3>${one ? `Students ${esc(first(one.name))} has to answer` : "Students they have to answer"}</h3><ul>${list.map((l) => `<li><label><input type="checkbox" value="${l.id}" checked>${avatar(l.name)}<span><b>${esc(l.name)}</b><em>${one ? esc(l.course) : esc(app.staffName(l.owner))}</em></span><i class="tag ${Date.now() - l.wait > LONG ? "red" : "amber"}">${esc(waited(l.wait))}</i></label></li>`).join("")}</ul>
      <div class="ng1-say">${["Please answer these first", "Call them if you can", "Need a hand?"].map((t) => `<button type="button" data-word="${t}" aria-pressed="false">${t}</button>`).join("")}</div>
      <button class="btn main" data-send>${icon("bell")}<span></span></button></div>`, (d, close) => {
    d.classList.add("ngbox"); const b = $("[data-send]", d), say = () => { $("span", b).textContent = picked.size ? `Nudge ${one ? first(one.name) : "the counsellors"} to answer ${picked.size === 1 ? "this student" : `these ${picked.size}`}` : "Tick a student first"; b.disabled = !picked.size; }; let note = ""; say();
    $$("input", d).forEach((i) => (i.onchange = () => { i.checked ? picked.add(i.value) : picked.delete(i.value); say(); }));
    $$("[data-word]", d).forEach((x) => (x.onclick = () => { note = note === x.dataset.word ? "" : x.dataset.word; $$("[data-word]", d).forEach((y) => y.setAttribute("aria-pressed", y.dataset.word === note)); }));
    b.onclick = async () => { b.disabled = true; swing($(".ng1-bell", d)); if (await send(app, [...picked], note)) { setTimeout(close, calm ? 0 : 420); from?.focus?.(); } else say(); };
    b.focus({ preventScroll: true });
  });
}

// ---------- what the counsellor sees ----------
let shown = 0, thanked = 0; const was = new Map();
export const forget = () => { shown = thanked = 0; was.clear(); };
export function heard(app, n) {
  const S = app.S, old = of(S, n.to); S.nudges = [...(S.nudges || []).filter((x) => x.to !== n.to), n];
  if (n.to === S.me.id) { if (old?.ts !== n.ts) sound("arrive"); } else if (n.ok && !old?.ok) toast(`${first(app.staffName(n.to))} is on it`, "good");
  app.soon();
}
// Drawn with every change. For a manager it says once when a nudge has done its work.
export function draw(app) {
  const S = app.S, el = $("#ndg"); if (!el) return;
  if (S.me.role !== "counsellor") {
    for (const n of S.nudges || []) { const l = left(S, n).length, key = n.to + n.ts; if (was.get(key) > 0 && !l) { toast(`${first(app.staffName(n.to))} answered ${n.ids.length > 1 ? `all ${many(n.ids.length)}` : "the student"} you nudged about`, "good"); sound("win"); } was.set(key, l); }
    return;
  }
  const n = of(S, S.me.id), l = n ? left(S, n) : [], by = n && esc(first(n.by));
  if (!n || (!l.length && shown !== n.ts)) { if (!thanked) el.hidden = true; return; }
  if (!l.length) {
    if (thanked === n.ts) return; thanked = n.ts; el.className = "ndg done"; el.innerHTML = `<i class="ndg-bell">${icon("check")}</i><p><b>All answered.</b> ${by} can see it.</p>`; sound("win");
    setTimeout(() => { const gone = () => { el.hidden = true; thanked = 0; draw(app); }; still() ? gone() : (el.animate([{}, { opacity: 0, transform: "translateY(-14px)" }], { duration: 200, easing: "ease-in" }).onfinish = gone); }, 3600); return;
  }
  const fresh = shown !== n.ts, done = n.ids.length - l.length; shown = n.ts; thanked = 0; el.hidden = false; el.className = `ndg${n.ok ? " calm" : ""}`;
  el.innerHTML = `<i class="ndg-bell">${icon("bell")}</i><p><b>${by} nudged you.</b> ${l.length === 1 ? `${esc(l[0].name)} has waited ${esc(waited(l[0].wait).toLowerCase())}` : `${many(l.length)} are waiting, the longest for ${esc(waited(l[0].wait).toLowerCase())}`}.${n.note ? ` <q>${esc(n.note)}</q>` : ""}</p>
    <span class="ndg-who">${l.slice(0, 4).map((x) => `<button type="button" data-id="${x.id}" title="${esc(x.name)}, waiting ${esc(waited(x.wait).toLowerCase())}" >${avatar(x.name)}<i class="sr">Open ${esc(x.name)}</i></button>`).join("")}${l.length > 4 ? `<em>+${l.length - 4}</em>` : ""}</span>${done ? `<span class="ndg-n">${ring(done, n.ids.length)}${done} of ${n.ids.length}</span>` : ""}
    ${n.ok ? "" : `<button type="button" class="btn line" data-ok>On it</button>`}<button type="button" class="btn main" data-now>${l.length === 1 ? `Answer ${esc(first(l[0].name))}` : `Answer all ${l.length}`}</button>`;
  const ok = () => n.ok || A.api("POST", "/nudge/ok").catch(() => {});
  $$("[data-id]", el).forEach((b) => (b.onclick = () => { ok(); app.pick(b.dataset.id, true); }));
  const b = $("[data-ok]", el); if (b) b.onclick = () => { b.disabled = true; ok(); };
  // Written questions come one after another with a draft to approve. A missed call or a document opens the student instead.
  $("[data-now]", el).onclick = () => { ok(); const w = l.filter(canWrite); w.length ? app.approve(w) : app.pick(l[0].id, true); };
  if (fresh && !still()) { el.animate([{ opacity: 0, transform: "translateY(-26px) scale(.97)" }, { opacity: 1, offset: 0.35 }, { transform: "none" }], { duration: 560, easing: SPRING }); setTimeout(() => swing($(".ndg-bell", el)), 260); $$(".ndg-who>*", el).forEach((a, i) => a.animate([{ opacity: 0, transform: "translateX(18px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 180 + i * 50, easing: OUT, fill: "backwards" })); }
}
