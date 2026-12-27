// The pipeline: a coloured column for each stage. A card shows the chance of joining and how long the student has been there.
import { send as nudge } from "./nudge.js";
import { $, $$, esc, icon } from "./ui.js";
import { flip } from "./anim.js";
import { score, isLate, isOpen, likely, moves, stay } from "./insights.js";
import { passing } from "./road.js";
import { avatar } from "./today.js";
import { canWrite } from "./writer.js";
import { lean, carry, settle, spark, menuAt, still } from "./lively.js";

const CARDS = 40, view = { course: "", who: "", pick: "" };
const folded = new Set(JSON.parse(localStorage.getItem("shut-stages") || "[]")), was = new Map(), moved = new Map(); // closed columns, where each student was last seen, and when they last moved
export const picking = () => view.pick;
export const only = (change) => Object.assign(view, { course: "", who: "", pick: "" }, change);
const fits = (l) => (!view.course || l.course === view.course) && (!view.who || l.owner === view.who);

// The one label on a card: what the student needs from us, or how likely they are.
function tag(S, l, label) {
  if (l.stage === S.stages.at(-1)) return ["good", "Joined"];
  if (l.wait) return canWrite(l) ? ["ai", "Reply"] : ["bad", "Waiting"];
  return isLate(l) ? ["bad", "Overdue"] : label === "Hot" ? ["hot", "Hot"] : label === "Cold" ? ["cold", "Cold"] : ["warm", "Warm"];
}
const CHIPS = [["", "Everyone", () => true], ["wait", "Needs a reply", (l) => !!l.wait], ["hot", "Hot", (l, S) => isOpen(l, S.lost) && score(l, S.stages).label === "Hot"], ["late", "Overdue", (l, S) => isOpen(l, S.lost) && isLate(l)], ["stuck", "Stuck", (l, S) => stay(l, S.stages).stuck]];
const DO = { reply: (n) => `Reply to ${n}`, call: (n) => `Call ${n} back`, due: (n) => `Follow up with ${n}`, stage: (n, to) => `Move ${n} to ${to}`, chase: (n) => `Win ${n} back` };

export function drawPipeline(host, S, app, first) {
  const boss = S.me.role !== "counsellor", all = S.leads.filter(fits), chance = new Map(S.leads.map((l) => [l.id, score(l, S.stages)])), chip = CHIPS.find((c) => c[0] === view.pick), lost = all.filter((l) => l.stage === S.lost), live = all.filter((l) => l.stage !== S.lost), sum = likely(all, S.stages, S.lost);
  const best = moves(all, S.stages, S.lost)[0], bl = best && app.lead(best.id), name = bl?.name.split(" ")[0];
  const card = (l, next) => {
    const c = chance.get(l.id), t = stay(l, S.stages), open = isOpen(l, S.lost), [tone, text] = tag(S, l, c.label), points = open ? c.points : 100;
    if (was.has(l.id) && was.get(l.id) !== l.stage) moved.set(l.id, Date.now());
    return `<div class="pl-card${Date.now() - (moved.get(l.id) || 0) < 1500 ? " just" : ""}" data-id="${l.id}"><button data-open="${l.id}"><b>${esc(l.name)}</b><span>${esc(l.roll)}</span><strong title="${open ? `Chance of joining: ${points} out of 100. ${esc(c.why.join(", "))}` : "Joined"}">${esc(l.course === "Not decided" ? "Undecided" : l.course)}<em>${points}%</em></strong><i class="pl-bar${points >= 70 ? " high" : ""}"><u style="width:${points}%"></u></i></button><button class="pl-dots" data-menu="${l.id}" aria-label="More for ${esc(l.name)}" aria-haspopup="menu" title="More"><svg viewBox="0 0 16 4" aria-hidden="true"><circle cx="2" cy="2" r="1.7"/><circle cx="8" cy="2" r="1.7"/><circle cx="14" cy="2" r="1.7"/></svg></button>
      ${tone === "ai" ? `<button class="pl-tag ai" data-ai="${l.id}" title="Read an AI draft, then approve it">${icon("spark")}${text}</button>` : `<span class="pl-tag ${tone}">${text}</span>`}
      <p>${avatar(l.name)}${boss ? `<span>${esc(app.staffName(l.owner).split(" ")[0])}</span>` : ""}<time class="${t.stuck ? "stuck" : ""}" title="${t.limit ? `${esc(l.stage)} should take ${t.limit} day${t.limit > 1 ? "s" : ""} at most.` : ""}">${t.text}${boss ? "" : " in stage"}</time>${next ? `<button class="pl-move" data-adv="${l.id}" data-to="${esc(next)}" title="Move to ${esc(next)}" aria-label="Move ${esc(l.name)} to ${esc(next)}">→</button>` : ""}</p></div>`;
  };
  const on = passing(live, S.stages);
  flip(host, ".pl-card", () => (host.innerHTML = `<div class="pl"><div class="tools1"><div class="pl-chips" role="group" aria-label="Show">${CHIPS.map(([k, t, f]) => { const n = live.filter((l) => f(l, S)).length; return n || !k || k === view.pick ? `<button data-chip="${k}" class="c-${k || "all"}" aria-pressed="${k === view.pick}">${t}<b>${n}</b></button>` : ""; }).join("")}</div>
      ${best ? `<button class="pl-best" data-best title="${esc(best.why)}. Chance of joining ${chance.get(bl.id).points} out of 100">${icon("spark")}${esc(DO[best.kind](name, best.to))}</button>` : `<span class="pl-best">${icon("check")}Nothing is waiting</span>`}
      <select id="pcourse" aria-label="Course"><option value="">Every course</option>${S.courses.map((c) => `<option ${c === view.course ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      ${boss ? `<select id="pwho" aria-label="Counsellor"><option value="">Every counsellor</option>${S.staff.filter((s) => s.role === "counsellor").map((s) => `<option value="${s.id}" ${s.id === view.who ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>` : ""}</div>
    <div class="pl-wide"><div class="pl-cols" style="grid-template-columns:${S.stages.map((x) => (folded.has(x) ? "58px" : "minmax(0,1fr)")).join(" ")}">${S.stages.map((s, i) => {
      const ls = live.filter((l) => l.stage === s && chip[2](l, S)).sort((a, b) => chance.get(b.id).points - chance.get(a.id).points), shut = folded.has(s);
      return `<section data-col="${esc(s)}" class="s${i}${shut ? " shut" : ""}" aria-label="${esc(s)}, ${ls.length} students"><header><button data-shut="${esc(s)}" aria-expanded="${!shut}" title="${shut ? "Open" : "Fold away"} ${esc(s)}"><b>${esc(s)}</b><i>${ls.length}<span> student${ls.length === 1 ? "" : "s"}</span></i>${on[i].on === null ? "" : `<em class="${on[i].weak ? "weak" : ""}" title="Of the ${on[i].reached} who reached ${esc(s)}, ${on[i].on}% have gone further.${on[i].weak ? " This is where most students stop." : ""}">${on[i].on}%<small>${on[i].weak ? "weak spot" : "move on"}</small></em>`}</button></header>${shut ? "" : `<div class="pl-cards">${ls.slice(0, CARDS).map((l) => card(l, S.stages[i + 1])).join("") || `<p class="none">Nobody here</p>`}${ls.length > CARDS ? `<p class="none">and ${ls.length - CARDS} more</p>` : ""}${i ? "" : `<button class="pl-add" data-new>+ Add student</button>`}</div>`}</section>`;
    }).join("")}</div></div>
    <section class="pl-lost" data-col="${S.lost}"><b>${S.lost}</b><i>${lost.length}</i>${lost.slice(0, 10).map((l) => `<button class="pl-gone" data-open="${l.id}" title="${esc(l.lost)}">${esc(l.name)}</button>`).join("")}<span>Drag a card here if a student is not joining</span></section></div>`), first);
  for (const l of S.leads) was.set(l.id, l.stage);
  const sub = $("#sub"); if (sub) sub.textContent = `${Math.round(sum)} of ${live.length} students likely to join. Drag a card, or right-click it for more.`;
  const plus = $("[data-new]", host); if (plus) plus.onclick = () => $(".top>.btn.main")?.click();
  const redraw = () => drawPipeline(host, S, app);
  $$("[data-shut]", host).forEach((b) => (b.onclick = () => { const s = b.dataset.shut; folded.delete(s) || folded.add(s); try { localStorage.setItem("shut-stages", JSON.stringify([...folded])); } catch {} redraw(); $(`[data-shut="${s}"]`, host)?.focus(); }));
  $("#pcourse", host).onchange = (e) => { view.course = e.target.value; redraw(); };
  if (boss) $("#pwho", host).onchange = (e) => { view.who = e.target.value; redraw(); };
  $$("[data-chip]", host).forEach((b) => (b.onclick = () => { view.pick = b.dataset.chip; redraw(); $(`[data-chip="${view.pick}"]`, host)?.focus(); }));
  const step = (id, to) => { const from = app.lead(id)?.stage; if (!from || from === to) return; app.moveTo(id, to); };
  const go = $("button[data-best]", host); if (go) go.onclick = () => best.kind === "stage" ? step(bl.id, best.to) : best.kind === "reply" && canWrite(bl) ? app.approve([bl]) : app.pick(bl.id, true).then(() => best.kind === "call" && app.ring());
  $$("[data-ai]", host).forEach((b) => (b.onclick = () => app.approve([app.lead(b.dataset.ai)])));
  $$("[data-open]", host).forEach((b) => (b.onclick = () => app.pick(b.dataset.open)));
  $$("[data-adv]", host).forEach((b) => (b.onclick = () => step(b.dataset.adv, b.dataset.to)));
  lean(host, ".pl-card"); hand = { app, S, step, chance };
  carry(host, { card: ".pl-card", place: "[data-col]", drop: (id, to, at) => { landing = { id, at }; hand.step(id, to); } });
  if (!host.dataset.menus) { host.dataset.menus = 1; host.addEventListener("contextmenu", (e) => { const c = e.target.closest(".pl-card"); if (c) { e.preventDefault(); more(c.dataset.id, e.clientX, e.clientY); } }); }
  $$("[data-menu]", host).forEach((b) => (b.onclick = () => { const r = b.getBoundingClientRect(); more(b.dataset.menu, r.left, r.bottom + 4); }));
  // Whoever has just moved: the card settles into its new column, and the counter at the top answers.
  const now = [...moved].find(([id, t]) => Date.now() - t < 400 && !shown.has(id + t)); if (!now) return;
  shown.add(now[0] + now[1]); const c = $(`.pl-card[data-id="${now[0]}"]`, host), col = c?.closest("[data-col]"); if (!c) return;
  settle(c, landing?.id === now[0] ? landing.at : null); landing = null;
  if (!still()) $("header i", col).animate([{ transform: "scale(1)" }, { transform: "scale(1.35)", color: "var(--c)" }, { transform: "scale(1)" }], { duration: 520 });
  spark(c, $("header b", col), getComputedStyle(col).getPropertyValue("--c"));
}
let hand, landing = null; const shown = new Set();
// Everything that can be done to one student from the board, without leaving it.
function more(id, x, y) {
  const { app, S, step, chance } = hand, l = app.lead(id); if (!l) return; const at = S.stages.indexOf(l.stage), next = S.stages[at + 1], n = l.name.split(" ")[0];
  menuAt(x, y, [["inbox", "Open the conversation", () => app.pick(id)], ...(canWrite(l) ? [["spark", "Read an AI draft", () => app.approve([l])]] : []), ...(isOpen(l, S.lost) && l.phone && !l.stop ? [["call", `Call ${n}`, () => app.pick(id, true).then(() => app.ring())]] : []), ...(isOpen(l, S.lost) && !l.stop ? [["clock", "Follow up tomorrow", () => app.tomorrow(id)]] : []),
    ...(l.wait && S.me.role !== "counsellor" ? [["bell", `Nudge ${app.staffName(l.owner).split(" ")[0]} to answer`, () => nudge(app, [id])]] : []), null, ...(next ? [["arrow", `Move to ${next}`, () => step(id, next)]] : []), ...(at > 0 ? [["back", `Back to ${S.stages[at - 1]}`, () => step(id, S.stages[at - 1])]] : []), ...(isOpen(l, S.lost) ? [["close", "Not joining", () => app.moveTo(id, S.lost), "bad"]] : [])], `${l.name}, ${isOpen(l, S.lost) ? `${chance.get(id).points}% likely to join` : "joined"}`);
}
