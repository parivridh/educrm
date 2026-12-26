// The pipeline: a road with one stop for each stage, and the students of that stage in a column under it.
import { $, $$, esc, icon, until } from "./ui.js";
import { flip } from "./anim.js";
import { score, days, isCold, isLate, noNext } from "./insights.js";
import { drawRoad } from "./road.js";
import { avatar } from "./today.js";

const CARDS = 40, view = { q: "", course: "", who: "" };
let typing = false;
export const only = (change) => Object.assign(view, { q: "", course: "", who: "" }, change);
const fits = (l) => (!view.course || l.course === view.course) && (!view.who || l.owner === view.who) && (!view.q || `${l.name} ${l.roll} ${l.city} ${l.course}`.toLowerCase().includes(view.q.toLowerCase()));

// One line under the name: the most useful thing to know, and nothing else.
function fact(S, l) {
  if (l.wait) return ["bad", "Needs a reply"];
  if (isLate(l)) return ["bad", `Follow-up ${until(l.due).replace(" late", " overdue")}`];
  if (isCold(l, S.lost)) return ["", `Quiet for ${days(l.touched)} days`];
  if (l.due && l.stage !== "Enrolled") return ["", `Follow-up ${until(l.due)}`];
  return noNext(l, S.lost) ? ["", "No next step"] : ["", ""];
}
export function drawPipeline(host, S, app, first) {
  if ($("#pq:focus", host) && !typing) return;
  const points = new Map(S.leads.map((l) => [l.id, score(l, S.stages).points])), lost = S.leads.filter((l) => l.stage === S.lost && fits(l)), boss = S.me.role !== "counsellor";
  const card = (l, next) => { const [tone, text] = fact(S, l); return `<div class="pl-card" draggable="true" data-id="${l.id}"><button data-open="${l.id}">${avatar(l.name)}<b>${esc(l.name)}</b><span>${esc(l.roll)}</span><em>${esc(boss ? app.staffName(l.owner).split(" ")[0] : l.course)}${text ? `<i class="${tone}">${esc(text)}</i>` : ""}</em></button>${next ? `<button class="pl-move" data-adv="${l.id}" data-to="${esc(next)}" title="Move to ${esc(next)}" aria-label="Move ${esc(l.name)} to ${esc(next)}">→</button>` : ""}</div>`; };
  flip(host, ".pl-card", () => (host.innerHTML = `<div class="pl"><div class="tools1"><label class="field1">${icon("search")}<input id="pq" type="search" placeholder="Filter by name, roll number or city" aria-label="Filter the pipeline" value="${esc(view.q)}" autocomplete="off"></label>
      <select id="pcourse" aria-label="Course"><option value="">Every course</option>${S.courses.map((c) => `<option ${c === view.course ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      ${boss ? `<select id="pwho" aria-label="Counsellor"><option value="">Every counsellor</option>${S.staff.filter((s) => s.role === "counsellor").map((s) => `<option value="${s.id}" ${s.id === view.who ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>` : ""}</div>
    <div class="pl-wide"><div class="road" id="road"></div><div class="pl-cols">${S.stages.map((s, i) => { const ls = S.leads.filter((l) => l.stage === s && fits(l)).sort((a, b) => points.get(b.id) - points.get(a.id)); return `<section data-col="${esc(s)}" class="s${i}" aria-label="${esc(s)}, ${ls.length} students"><div class="pl-cards">${ls.slice(0, CARDS).map((l) => card(l, S.stages[i + 1])).join("") || `<p class="none">Nobody here</p>`}${ls.length > CARDS ? `<p class="none">and ${ls.length - CARDS} more</p>` : ""}</div></section>`; }).join("")}</div></div>
    <section class="pl-lost" data-col="${S.lost}"><b>${S.lost}</b><i>${lost.length}</i>${lost.slice(0, 10).map((l) => `<button class="pl-gone" data-open="${l.id}" title="${esc(l.lost)}">${esc(l.name)}</button>`).join("")}<span>Drag a card here if a student is not joining</span></section></div>`), first);
  drawRoad($("#road", host), S, fits, app.pick);
  const redraw = () => { typing = true; drawPipeline(host, S, app); typing = false; };
  const q = $("#pq", host); q.oninput = () => { view.q = q.value; const at = q.selectionStart; redraw(); const n = $("#pq", host); n.focus(); n.setSelectionRange(at, at); };
  $("#pcourse", host).onchange = (e) => { view.course = e.target.value; redraw(); };
  if (boss) $("#pwho", host).onchange = (e) => { view.who = e.target.value; redraw(); };
  const step = (id, to) => { const was = app.lead(id)?.stage; if (!was || was === to) return; app.moveTo(id, to); if (to !== S.lost) undo(app, id, was, to); };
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
