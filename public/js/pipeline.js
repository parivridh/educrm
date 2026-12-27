// The pipeline: a ribbon on top that shows where students stop, the best next move, and a column of students for each stage.
import { $, $$, esc, icon, until, toast } from "./ui.js";
import { flip } from "./anim.js";
import { score, days, isCold, isLate, isOpen, noNext, likely, moves } from "./insights.js";
import { drawFlow } from "./road.js";
import { avatar, waited } from "./today.js";
import { canWrite } from "./writer.js";

const CARDS = 40, view = { q: "", course: "", who: "", pick: "" }, later = new Set(); // moves this person has skipped
let typing = false;
export const only = (change) => Object.assign(view, { q: "", course: "", who: "", pick: "" }, change);
const fits = (l) => (!view.course || l.course === view.course) && (!view.who || l.owner === view.who) && (!view.q || `${l.name} ${l.roll} ${l.city} ${l.course}`.toLowerCase().includes(view.q.toLowerCase()));

// One line at the bottom of a card: the most useful thing to know, and nothing else.
function fact(S, l) {
  if (l.wait) return ["bad", canWrite(l) ? waited(l.wait) : `Waiting ${waited(l.wait).toLowerCase()}`, "Waiting for a reply this long"];
  if (isLate(l)) return ["bad", `Follow-up ${until(l.due).replace(" late", " overdue")}`];
  if (isCold(l, S.lost)) return ["cold", `Quiet for ${days(l.touched)} days`];
  if (l.due && l.stage !== "Enrolled") return ["", `Follow-up ${until(l.due)}`];
  return noNext(l, S.lost) ? ["", "No next step"] : ["", ""];
}
const CHIPS = [["", "Everyone", () => true], ["wait", "Needs a reply", (l) => !!l.wait], ["hot", "Hot", (l, S) => isOpen(l, S.lost) && score(l, S.stages).label === "Hot"], ["late", "Overdue", (l, S) => isOpen(l, S.lost) && isLate(l)], ["cold", "Gone quiet", (l, S) => isCold(l, S.lost) && !l.stop]];
const DO = { reply: (n) => `Reply to ${n}`, call: (n) => `Call ${n} back`, due: (n) => `Follow up with ${n}`, stage: (n, to) => `Move ${n} to ${to}`, chase: (n) => `Win ${n} back` };

export function drawPipeline(host, S, app, first) {
  if ($("#pq:focus", host) && !typing) return;
  const boss = S.me.role !== "counsellor", all = S.leads.filter(fits), chance = new Map(S.leads.map((l) => [l.id, score(l, S.stages)])), chip = CHIPS.find((c) => c[0] === view.pick), lost = all.filter((l) => l.stage === S.lost), live = all.filter((l) => l.stage !== S.lost), sum = likely(all, S.stages, S.lost);
  const todo = moves(all, S.stages, S.lost).filter((m) => !later.has(m.id + m.kind)), best = todo[0], bl = best && app.lead(best.id), name = bl?.name.split(" ")[0];
  const ring = (l) => { const c = chance.get(l.id), done = !isOpen(l, S.lost); return `<span class="pl-ring" style="--p:${done ? 100 : c.points}" title="${done ? "Joined" : `Chance of joining: ${c.points} out of 100. ${esc(c.why.join(", "))}`}">${avatar(l.name)}</span>`; };
  const card = (l, next) => { const [tone, text, tip = ""] = fact(S, l); return `<div class="pl-card" draggable="true" data-id="${l.id}"><button data-open="${l.id}">${ring(l)}<b>${esc(l.name)}</b><span>${esc(l.roll)}</span></button>${text || boss ? `<p><i class="${tone}" title="${tip}">${esc([text, boss && app.staffName(l.owner).split(" ")[0]].filter(Boolean).join(", "))}</i>${canWrite(l) ? `<button data-ai="${l.id}" title="Read an AI draft, then approve it">${icon("spark")}Draft</button>` : ""}</p>` : ""}${next ? `<button class="pl-move" data-adv="${l.id}" data-to="${esc(next)}" title="Move to ${esc(next)}" aria-label="Move ${esc(l.name)} to ${esc(next)}">→</button>` : ""}</div>`; };
  flip(host, ".pl-card", () => (host.innerHTML = `<div class="pl"><div class="tools1"><div class="pl-chips" role="group" aria-label="Show">${CHIPS.map(([k, t, f]) => { const n = live.filter((l) => f(l, S)).length; return n || !k || k === view.pick ? `<button data-chip="${k}" class="c-${k || "all"}" aria-pressed="${k === view.pick}">${t}<b>${n}</b></button>` : ""; }).join("")}</div>
      <label class="field1">${icon("search")}<input id="pq" type="search" placeholder="Name or roll number" aria-label="Filter the pipeline" value="${esc(view.q)}" autocomplete="off"></label>
      <select id="pcourse" aria-label="Course"><option value="">Every course</option>${S.courses.map((c) => `<option ${c === view.course ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      ${boss ? `<select id="pwho" aria-label="Counsellor"><option value="">Every counsellor</option>${S.staff.filter((s) => s.role === "counsellor").map((s) => `<option value="${s.id}" ${s.id === view.who ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>` : ""}</div>
    <div class="pl-next">${best ? `<span class="pl-star">${icon("spark")}</span><p><b>${esc(DO[best.kind](name, best.to))}</b><span>${esc(best.why)}. Chance of joining ${chance.get(bl.id).points} out of 100</span></p><button class="btn main" data-best>${{ reply: canWrite(bl) ? "Draft the reply" : "Open the chat", call: "Open and call", due: "Open the chat", stage: `Move to ${esc(best.to)}`, chase: "Open the chat" }[best.kind]}</button><button class="btn line" data-later>Later</button>` : `<span class="pl-star done">${icon("check")}</span><p><b>Nothing is waiting</b><span>Every student here has an answer and a next step</span></p>`}
      <div class="pl-sum" title="Everyone’s chance of joining, added up. It is an estimate from plain rules, not a promise."><b>${Math.round(sum)}</b><span>likely to join<br>out of ${live.length}</span></div></div>
    <div class="pl-wide"><div class="fl" id="flow"></div><div class="pl-cols">${S.stages.map((s, i) => { const ls = live.filter((l) => l.stage === s && chip[2](l, S)).sort((a, b) => chance.get(b.id).points - chance.get(a.id).points); return `<section data-col="${esc(s)}" class="s${i}" aria-label="${esc(s)}, ${ls.length} students"><div class="pl-cards">${ls.slice(0, CARDS).map((l) => card(l, S.stages[i + 1])).join("") || `<p class="none">Nobody here</p>`}${ls.length > CARDS ? `<p class="none">and ${ls.length - CARDS} more</p>` : ""}</div></section>`; }).join("")}</div></div>
    <section class="pl-lost" data-col="${S.lost}"><b>${S.lost}</b><i>${lost.length}</i>${lost.slice(0, 10).map((l) => `<button class="pl-gone" data-open="${l.id}" title="${esc(l.lost)}">${esc(l.name)}</button>`).join("")}<span>Drag a card here if a student is not joining</span></section></div>`), first);
  drawFlow($("#flow", host), S, live, app.pick);
  const redraw = () => { typing = true; drawPipeline(host, S, app); typing = false; };
  const q = $("#pq", host); q.oninput = () => { view.q = q.value; const at = q.selectionStart; redraw(); const n = $("#pq", host); n.focus(); n.setSelectionRange(at, at); };
  $("#pcourse", host).onchange = (e) => { view.course = e.target.value; redraw(); };
  if (boss) $("#pwho", host).onchange = (e) => { view.who = e.target.value; redraw(); };
  $$("[data-chip]", host).forEach((b) => (b.onclick = () => { view.pick = b.dataset.chip; redraw(); $(`[data-chip="${view.pick}"]`, host)?.focus(); }));
  const step = (id, to) => { const was = app.lead(id)?.stage; if (!was || was === to) return; app.moveTo(id, to); if (to !== S.lost) undo(app, id, was, to); };
  const go = $("[data-best]", host); if (go) {
    go.onclick = () => best.kind === "stage" ? step(bl.id, best.to) : best.kind === "reply" && canWrite(bl) ? app.approve([bl]) : app.pick(bl.id, true).then(() => best.kind === "call" && app.ring());
    $("[data-later]", host).onclick = () => { later.add(best.id + best.kind); if (todo.length === 1) toast("That was the last one for now."); redraw(); };
  }
  $$("[data-ai]", host).forEach((b) => (b.onclick = () => app.approve([app.lead(b.dataset.ai)])));
  $$("[data-open]", host).forEach((b) => (b.onclick = () => app.pick(b.dataset.open)));
  $$("[data-adv]", host).forEach((b) => (b.onclick = () => step(b.dataset.adv, b.dataset.to)));
  $$(".pl-card", host).forEach((c) => { c.ondragstart = (e) => { e.dataTransfer.setData("text/plain", c.dataset.id); c.classList.add("lift"); }; c.ondragend = () => c.classList.remove("lift"); });
  $$("[data-col]", host).forEach((c) => { c.ondragover = (e) => { e.preventDefault(); c.classList.add("over"); }; c.ondragleave = () => c.classList.remove("over"); c.ondrop = (e) => { e.preventDefault(); c.classList.remove("over"); step(e.dataTransfer.getData("text/plain"), c.dataset.col); }; });
}
function undo(app, id, was, to) {
  $(".movedbar")?.remove();
  const el = document.createElement("div"); el.className = "movedbar"; el.setAttribute("role", "status");
  el.innerHTML = `<span>${esc(app.lead(id).name)} moved to ${esc(to)}</span><button class="btn line">Undo</button>`;
  $("button", el).onclick = () => { el.remove(); app.moveTo(id, was); };
  document.body.append(el); setTimeout(() => el.remove(), 6000);
}
