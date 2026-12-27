// The menu on the left. Under each page stand its smaller pages and lists, with live numbers, so that everything is one press away.
// A menu made slim shows the pages alone. Which parts are open, and who was opened last, is kept in this browser tab only.
import { $, $$, esc, icon } from "./ui.js";
import { avatar } from "./today.js";
import { tally, viewing } from "./table.js";
import { picking } from "./pipeline.js";

const LISTS = [["Waiting", "bad"], ["Overdue", "warn"], ["Due today", "s1"], ["Hot", "s4"], ["Not contacted yet", "act"], ["No next step", "s3"], ["Gone quiet", "s2"], ["New this week", "s1"], ["Fee due", "warn"], ["Papers to check", "s0"]];
const PARTS = {
  inbox: [["waiting", "Waiting for a reply"], ["today", "Today"], ["late", "Overdue"]],
  pipeline: [["wait", "Needs a reply"], ["hot", "Hot"], ["late", "Overdue"], ["stuck", "Stuck"]],
  tools: [["todo", "My to-do list"], ["calls", "Call list"], ["plan", "Fee plan"], ["seats", "Seats left"], ["targets", "Targets"], ["day", "Day report"], ["board", "Notice board"]],
  channels: [["live", "Live"], ["website", "Website and posters"], ["messages", "Works by itself"]],
  reports: [["overview", "Overview"], ["charts", "Charts"], ["team", "Team"], ["lost", "Why they left"], ["whatif", "What if"], ["where", "Where from"], ["custom", "Custom report"], ["cost", "Cost", "manager"], ["yearly", "Yearly check", "manager"]],
  security: [["overview", "Safety check"], ["all", "Protections"], ["changes", "Changes"], ["people", "People"], ["devices", "Devices"], ["rules", "Rules"], ["log", "Activity log"]],
};
const MAY = { inbox: ["counsellor", "lead", "manager"], pipeline: ["counsellor", "lead", "manager"], tools: ["counsellor", "lead", "manager"], students: ["counsellor", "lead", "manager"], channels: ["lead", "manager"], reports: ["lead", "manager"], security: ["manager"] };
export function under(role, tab) {
  if (!MAY[tab]?.includes(role)) return [];
  return tab === "students" ? LISTS.map(([view, tone]) => ({ view, name: view, tone })) : PARTS[tab].filter(([, , only]) => !only || only === role).map(([part, name]) => ({ part, name }));
}
export const recent = (list, id) => (id ? [id, ...list.filter((x) => x !== id)].slice(0, 3) : list);

const load = (k, or) => { try { return JSON.parse(sessionStorage.getItem(k)) ?? or; } catch { return or; } };
const save = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
let shown = new Set(), seen = [], place = "", last = "", lent = ""; // lent: a part that is open only because the person is on its page
const roomy = () => innerHeight > 940; // tall enough for the whole menu with everything open

// The buttons, once for each time somebody signs in.
export function side(role, tabs, item) {
  const has = tabs.filter((t) => under(role, t).length); shown = new Set(load("educrm:side", roomy() ? has : ["students", "tools"])); last = lent = "";
  const small = (t) => (x) => `<button type="button" data-under="${t}" ${x.view ? `data-view="${x.view}"` : `data-to="${x.part}"`}>${x.tone ? `<i style="--c:var(--${x.tone})"></i>` : ""}<span>${esc(x.name)}</span><b></b></button>`;
  const page = (t) => (has.includes(t) ? `<div class="nav-g">${item(t)}<button type="button" class="nav-x" data-x="${t}" aria-expanded="${shown.has(t)}" aria-controls="nav-${t}" aria-label="More under ${t}">${icon("down1")}</button><div class="nav-s" id="nav-${t}"${shown.has(t) ? "" : " hidden"}>${under(role, t).map(small(t)).join("")}</div></div>` : item(t));
  return tabs.map(page).join("") + `<div class="nav-r" id="nav-r" hidden></div>`;
}
function unfold(t, yes) {
  const box = $("#nav-" + t); if (!box) return;
  box.hidden = !yes; $(`[data-x=${t}]`)?.setAttribute("aria-expanded", yes);
}
export function wire(app, office) {
  place = `educrm:recent:${office}:${app.S.me.id}`; seen = load(place, []);
  $$(".nav [data-x]").forEach((b) => (b.onclick = () => { const t = b.dataset.x, yes = $("#nav-" + t).hidden; if (yes) shown.add(t); else shown.delete(t); if (lent === t) lent = ""; unfold(t, yes); save("educrm:side", [...shown]); }));
  $$(".nav [data-under]").forEach((b) => (b.onclick = () => app.go(b.dataset.under, b.dataset.view ? { view: b.dataset.view } : { part: b.dataset.to })));
}
// The numbers, the place where the person is, and the students they opened last.
export function drawSide(app, tab, lead) {
  const box = $("#nav-r"); if (!box) return;
  if (tab !== last) {
    if (lent && lent !== tab) unfold(lent, false);
    last = tab; lent = shown.has(tab) ? "" : tab; unfold(tab, true);
    // A low screen: the page and its parts are brought into sight.
    const nav = $(".nav"), mine = $(`.nav [data-tab=${tab}]`)?.parentElement; if (nav && mine?.matches(".nav-g")) nav.scrollTop = Math.min(Math.max(nav.scrollTop, mine.offsetTop + mine.offsetHeight + 12 - nav.clientHeight), mine.offsetTop - 56);
  }
  const n = tally(app.S), at = tab === "students" ? viewing() : tab === "inbox" ? $("#shelves [aria-pressed=true]")?.dataset.shelf : tab === "pipeline" ? picking() : $("#view .lt [data-part][aria-current=page]")?.dataset.part;
  $$(".nav [data-under]").forEach((b) => {
    const { under: t, view, to } = b.dataset, count = view ? n[view] : to === "devices" ? app.S.devices?.filter((d) => d.status === "pending").length : to === "changes" ? app.S.edits : 0;
    b.setAttribute("aria-current", t === tab && (view || to) === at ? "true" : "false"); $("b", b).textContent = count || "";
  });
  const was = seen.join(); seen = recent(seen, lead); if (seen.join() !== was) save(place, seen);
  const list = seen.map(app.lead).filter(Boolean), key = list.map((l) => l.id + l.name).join(); if (box.dataset.k === key) return;
  box.dataset.k = key; box.hidden = !list.length;
  box.innerHTML = `<h2>Opened last</h2>${list.map((l) => `<button type="button" data-id="${l.id}">${avatar(l.name)}<span>${esc(l.name)}</span></button>`).join("")}`;
  $$("[data-id]", box).forEach((b) => (b.onclick = () => app.pick(b.dataset.id)));
}
