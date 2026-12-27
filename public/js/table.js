// The all-students table: views, filters, columns and bulk actions. No export, on purpose.
import { choose } from "./nudge.js";
import { drawWaiting } from "./waiting.js";
import { $, esc, icon, CH, ago, day, clock, until, cameBy, toast, modal } from "./ui.js";
import * as A from "./api.js";
import { score, isCold, isLate, waitLevel, dueToday, noNext, followUps, savedOf, fill, reach, held } from "./insights.js";
import { TEMPLATES, PRICE, template, suited, offered } from "./templates.js";
import { avatar, waited, stars } from "./today.js";

const keep = (k, d) => { try { return JSON.parse(localStorage.getItem("tb-" + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem("tb-" + k, JSON.stringify(v)); } catch { /* private window */ } };
const blank = () => ({ q: "", stage: "", course: "", source: "", owner: "", rules: [], any: false, view: "All students" });
let S, app, f = blank(), sort = ["touched", -1], page = 0, picked = new Set(), shown = [], panel = "";
// Another page asks for a view or a stage, such as { view: "Overdue" } or { stage: "Applied" }.
export const show = (how) => { if (how.view || how.stage || how.ids || how.owner) f = { ...blank(), ...how }; page = 0; panel = ""; };

// How many students are on each ready-made list, and which list is open now.
export const tally = (state) => { S = state; return Object.fromEntries(Object.entries(VIEWS).map(([k, is]) => [k, S.leads.filter(is).length])); };
export const viewing = () => (f.ids || f.stage ? "" : f.view);

const owner = (l) => S.staff.find((s) => s.id === l.owner)?.name || "Nobody";
const pts = (l) => score(l, S.stages).points;
const COLS = [
  ["stage", "Stage", (l) => `<span class="tg1 s${S.stages.indexOf(l.stage)}">${esc(l.stage)}</span>`, (l) => S.stages.indexOf(l.stage)],
  ["score", "Chance", (l) => stars(l, S), pts],
  ["rank", "Rank", (l, rank) => `Top ${rank.get(l.id)}%`, pts],
  ["course", "Course", (l) => esc(l.course), (l) => l.course],
  ["source", "Came by", (l) => esc(cameBy(l.source)), (l) => l.source],
  ["city", "City", (l) => esc(l.city || "–"), (l) => l.city || ""],
  ["owner", "Counsellor", (l) => `<span class="ow1">${avatar(owner(l))}${esc(owner(l))}</span>`, owner],
  ["touched", "Last activity", (l) => (l.wait ? `<span class="tag ${waitLevel(l.wait)}">Waiting ${waited(l.wait).toLowerCase()}</span>` : l.touched ? ago(l.touched) : "–"), (l) => l.touched || 0],
  ["created", "Added", (l) => day(l.created), (l) => l.created],
  ["due", "Follow-up", (l) => (!l.due ? "–" : isLate(l) ? `<span class="bad">${until(l.due).replace(" late", " overdue")}</span>` : `${day(l.due)}, ${clock(l.due)}`), (l) => l.due || 9e15],
];
let cols = keep("cols", ["stage", "score", "course", "source", "owner", "touched", "due"]);
let per = keep("per", 25);
const FIELDS = [["name", "Name", (l) => l.name], ["roll", "Roll number", (l) => l.roll], ["stage", "Stage", (l) => l.stage], ["course", "Course", (l) => l.course], ["source", "Came by", (l) => cameBy(l.source)], ["city", "City", (l) => l.city || ""], ["lang", "Language", (l) => l.lang], ["owner", "Counsellor", owner], ["heat", "Hot, warm or cold", (l) => score(l, S.stages).label]];
const live = (l) => l.stage !== "Enrolled" && l.stage !== S.lost;
// The tabs over the table. The other lists stand in the menu on the left, and get a tab while they are open.
const TABS = ["All students", "Waiting", "Overdue", "Due today", "Hot", "Not contacted yet", "No next step"];
const VIEWS = { "All students": () => true, Waiting: (l) => live(l) && !!l.wait, Overdue: (l) => live(l) && isLate(l), "Due today": (l) => live(l) && dueToday(l), Hot: (l) => live(l) && score(l, S.stages).label === "Hot", "Not contacted yet": (l) => l.stage === "New", "No next step": (l) => noNext(l, S.lost),
  "Gone quiet": (l) => isCold(l, S.lost), "New this week": (l) => Date.now() - l.created < 6048e5, "Fee due": (l) => ["Applied", "Enrolled"].includes(l.stage) && !l.fee, "Papers to check": (l) => Object.values(l.docs || {}).some((d) => d.s === 1) };

const test = (l, [field, op, val]) => {
  if (!val) return true;
  const have = String(FIELDS.find((x) => x[0] === field)[2](l)).toLowerCase(), want = val.toLowerCase();
  return op === "is" ? have === want : op === "not" ? have !== want : have.includes(want);
};
function rows() {
  const mine = keep("views", {}), q = f.q.toLowerCase();
  const base = VIEWS[f.view] || (() => true), rules = f.rules.filter((r) => r[2]);
  const get = COLS.find((c) => c[0] === sort[0])?.[3] || ((l) => l.name);
  if (!VIEWS[f.view] && !mine[f.view]) f.view = "All students";
  return S.leads.filter((l) => base(l) && (!f.ids || f.ids.includes(l.id)) && (!q || `${l.name} ${l.roll} ${l.course} ${l.city}`.toLowerCase().includes(q))
    && (!f.stage || l.stage === f.stage) && (!f.course || l.course === f.course) && (!f.source || l.source === f.source) && (!f.owner || l.owner === f.owner)
    && (!rules.length || (f.any ? rules.some((r) => test(l, r)) : rules.every((r) => test(l, r)))))
    .sort((a, b) => { const x = get(a), y = get(b); return (x > y ? 1 : x < y ? -1 : 0) * sort[1]; });
}

const arrow = (k) => (sort[0] === k ? (sort[1] > 0 ? " ↑" : " ↓") : "");
const opts = (list, now, all) => `<option value="">${all}</option>` + list.map(([v, n]) => `<option value="${esc(v)}" ${v === now ? "selected" : ""}>${esc(n)}</option>`).join("");
const pairs = (get, name = (v) => v) => [...new Set(S.leads.map(get).filter(Boolean))].map((v) => [v, name(v)]).sort((a, b) => (a[1] > b[1] ? 1 : -1));
const uniq = (get) => [...new Set(S.leads.map(get).filter(Boolean))].sort().map((v) => [v, v]);

export function drawTable(host, state, tools) {
  S = state; app = tools;
  if (f.view === "Waiting" && !f.ids && !f.stage && !keep("waitlist", false)) return drawWaiting(host, S, app, { views: Object.entries(VIEWS).filter(([k]) => TABS.includes(k)).map(([k, is]) => [k, S.leads.filter(is).length]), asList: () => { save("waitlist", true); drawTable(host, S, app); } });
  if (!$(".tbl", host)) { host.innerHTML = `<div class="tbl"></div>`; page = 0; }
  const boss = S.me.role !== "counsellor", mine = keep("views", {});
  const all = rows(), pages = Math.max(1, Math.ceil(all.length / per)); page = Math.min(page, pages - 1);
  shown = all.slice(page * per, (page + 1) * per);
  picked = new Set([...picked].filter((id) => S.leads.some((l) => l.id === id)));
  const by = [...S.leads].sort((a, b) => pts(b) - pts(a)), rank = new Map(by.map((l, i) => [l.id, Math.max(1, Math.ceil(((i + 1) / by.length) * 100))]));
  const use = COLS.filter((c) => cols.includes(c[0]) && (boss || c[0] !== "owner"));
  const pager = () => `<span class="tb-p"><button type="button" data-do="prev" aria-label="The page before" ${page ? "" : "disabled"}>${icon("back")}</button><b>${all.length ? page * per + 1 : 0}-${Math.min(all.length, (page + 1) * per)}</b> of ${all.length}<button type="button" data-do="next" aria-label="The next page" ${page < pages - 1 ? "" : "disabled"}>${icon("back")}</button></span>${mine[f.view] ? `<button class="link" data-do="drop">Delete this view</button>` : ""}`;
  const at = document.activeElement?.dataset?.k, caret = at ? document.activeElement.selectionStart : null;
  $(".tbl", host).innerHTML = `
    <div class="tb-h"><div><h2>${f.ids ? esc(f.name || "Picked students") : esc(f.view)}</h2><p class="tb-say">Every star is a student. The closer to the middle, the closer to joining. Press one to open it.</p></div><button type="button" class="tb-r" data-do="clear" title="Show everyone again" aria-label="Show everyone again">${icon("undo")}</button>${f.view === "Waiting" && !f.ids ? `<button type="button" class="btn tb-one" data-do="focus">${icon("people")}One at a time</button>` : ""}<div class="tb-sw" role="group" aria-label="Show as">${S.me.role === "counsellor" ? "" : `<button type="button" data-do="charts" title="As a chart" aria-label="As a chart">${icon("chart")}</button><button type="button" aria-pressed="true" title="As a list" aria-label="As a list">${icon("list")}</button>`}</div></div>
    <nav class="lt" aria-label="Views">${[...new Set([...TABS, f.ids ? TABS[0] : f.view, ...Object.keys(mine)])].map((v) => `<button data-view="${esc(v)}" aria-pressed="${v === f.view && !f.ids}">${esc(v)}<em>${VIEWS[v] ? S.leads.filter(VIEWS[v]).length : ""}</em></button>`).join("")}</nav>
    ${picked.size ? `<div class="tools1 tb-bulk"><b>${picked.size} ticked</b>
      <button class="btn main" data-do="send">Send a message</button>
      <select data-bulk="stage" aria-label="Move to a stage">${opts(S.stages.map((s) => [s, s]), "", "Move to…")}</select>
      <select data-bulk="due" aria-label="Set a follow-up">${opts(followUps().map(([k, t]) => [String(t), k]), "", "Follow up…")}</select>
      ${boss ? `<select data-bulk="owner" aria-label="Give to">${opts(S.staff.filter((s) => s.role === "counsellor").map((s) => [s.id, `${s.name} (${held(S, s.id)})`]), "", "Give to…")}</select>` : ""}
      ${boss && S.leads.some((l) => picked.has(l.id) && l.wait) ? `<button class="btn line" data-do="nudge">${icon("bell")}Nudge their counsellors</button>` : ""}
      <button class="btn line" data-do="none">Untick all</button></div>`
    : `<div class="tools1">${f.ids ? `<button class="btn line only1" data-do="clear" title="Show everyone again"><span>${esc(f.name)}</span>${icon("close")}</button>` : ""}<label class="field1">${icon("search")}<input type="search" data-k="q" placeholder="Filter by name, roll number, course or city" value="${esc(f.q)}" aria-label="Filter students"></label>
      <select data-k="stage" aria-label="Stage">${opts(S.stages.concat(S.lost).map((s) => [s, s]), f.stage, "Any stage")}</select>
      <select data-k="course" aria-label="Course">${opts(uniq((l) => l.course), f.course, "Any course")}</select>
      ${boss ? `<select data-k="owner" aria-label="Counsellor">${opts(S.staff.filter((s) => s.role === "counsellor").map((s) => [s.id, s.name]), f.owner, "Any counsellor")}</select>` : `<select data-k="source" aria-label="Came by">${opts(pairs((l) => l.source, cameBy), f.source, "Came by any way")}</select>`}
</div><div class="tb-2">${pager()}<button class="btn line" data-do="filters" aria-expanded="${panel === "filters"}">More filters${f.rules.length ? ` (${f.rules.length})` : ""}</button>
      <button class="btn line" data-do="cols" aria-expanded="${panel === "cols"}">Columns</button>
      <button class="btn line" id="exp" data-do="export">Export</button><label class="tb-n">Rows <select data-k="per" aria-label="Rows on a page">${[10, 25, 50, 100].map((n) => `<option ${n === per ? "selected" : ""}>${n}</option>`).join("")}</select></label></div>`}
    ${panel === "cols" ? `<div class="tb-panel"><p>Show these columns</p>${COLS.filter((c) => boss || c[0] !== "owner").map((c) => `<label><input type="checkbox" data-col="${c[0]}" ${cols.includes(c[0]) ? "checked" : ""}>${c[1]}</label>`).join("")}</div>` : ""}
    ${panel === "filters" ? `<div class="tb-panel rules"><p>Show students where <select data-k="any" aria-label="Match"><option value="">all</option><option value="1" ${f.any ? "selected" : ""}>any</option></select> of these fit</p>${f.rules.map((r, i) => `<div><select data-rule="${i}" data-part="0" aria-label="Field">${FIELDS.map((x) => `<option value="${x[0]}" ${x[0] === r[0] ? "selected" : ""}>${x[1]}</option>`).join("")}</select><select data-rule="${i}" data-part="1" aria-label="Test">${[["is", "is"], ["not", "is not"], ["has", "contains"]].map(([v, n]) => `<option value="${v}" ${v === r[1] ? "selected" : ""}>${n}</option>`).join("")}</select><input data-rule="${i}" data-part="2" data-k="rule${i}" list="vals${i}" value="${esc(r[2])}" placeholder="Type or choose" aria-label="Value"><datalist id="vals${i}">${uniq(FIELDS.find((x) => x[0] === r[0])[2]).map(([v]) => `<option value="${esc(v)}">`).join("")}</datalist><button class="btn line" data-cut="${i}" aria-label="Remove this line">✕</button></div>`).join("")}
      <div><button class="btn line" data-do="add">Add a line</button><button class="btn line" data-do="save">Save as a view</button><button class="btn line" data-do="clear">Clear all</button></div></div>` : ""}
    <div class="scroll"><table><thead><tr><th><input type="checkbox" data-do="all" aria-label="Tick this page" ${shown.length && shown.every((l) => picked.has(l.id)) ? "checked" : ""}></th><th><button data-sort="name">Student${arrow("name")}</button></th>${use.map((c) => `<th><button data-sort="${c[0]}">${c[1]}${arrow(c[0])}</button></th>`).join("")}</tr></thead>
    <tbody>${shown.map((l) => `<tr data-open="${l.id}" class="${picked.has(l.id) ? "on" : ""}"><td><input type="checkbox" data-tick="${l.id}" aria-label="Tick ${esc(l.name)}" ${picked.has(l.id) ? "checked" : ""}></td><td><button class="person" data-open="${l.id}">${avatar(l.name)}<span><b>${esc(l.name)}</b><em>${esc(l.roll)}</em></span></button></td>${use.map((c) => `<td>${c[2](l, rank)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${use.length + 2}" class="none">Nobody fits. Clear a filter to see more.</td></tr>`}</tbody></table></div>
    `;
  if (at) { const e = $(`[data-k="${at}"]`, host); e?.focus(); if (caret != null) e?.setSelectionRange?.(caret, caret); }
  wire(host);
}

function wire(host) {
  const again = () => drawTable(host, S, app), root = $(".tbl", host);
  root.oninput = (e) => {
    const d = e.target.dataset, v = e.target.value;
    if (d.k === "q") { f.q = v; page = 0; again(); }
    if (d.rule && d.part === "2") { f.rules[d.rule][2] = v; page = 0; again(); }
  };
  root.onchange = (e) => {
    const d = e.target.dataset, v = e.target.value, on = e.target.checked;
    if (d.k === "q" || d.part === "2") return;
    if (d.k === "per") save("per", (per = +v));
    else if (d.k === "any") f.any = !!v;
    else if (d.k) { f[d.k] = v; page = 0; }
    else if (d.col) save("cols", (cols = on ? [...cols, d.col] : cols.filter((c) => c !== d.col)));
    else if (d.rule) f.rules[d.rule][+d.part] = v;
    else if (d.tick) on ? picked.add(d.tick) : picked.delete(d.tick);
    else if (d.do === "all") shown.forEach((l) => (on ? picked.add(l.id) : picked.delete(l.id)));
    else if (d.bulk && v) return bulk(d.bulk, v, e.target.selectedOptions[0].text, again);
    again();
  };
  root.onclick = (e) => {
    const b = e.target.closest("button"), line = !b && !e.target.closest("input,select,label") && e.target.closest("tr[data-open]");
    if (line || b?.dataset.open) return app.pick((line || b).dataset.open, false, rows().map((l) => l.id));
    if (!b) return;
    const d = b.dataset;
    if (d.view) { const m = keep("views", {})[d.view]; f = m ? { ...blank(), ...m, view: d.view } : { ...blank(), view: d.view }; page = 0; }
    else if (d.sort) sort = [d.sort, sort[0] === d.sort ? -sort[1] : 1];
    else if (d.cut) f.rules.splice(+d.cut, 1);
    else if (d.do === "filters" || d.do === "cols") { panel = panel === d.do ? "" : d.do; if (panel === "filters" && !f.rules.length) f.rules.push(["stage", "is", ""]); }
    else if (d.do === "add") f.rules.push(["course", "is", ""]);
    else if (d.do === "clear") f = blank();
    else if (d.do === "focus") save("waitlist", false);
    else if (d.do === "prev") page--;
    else if (d.do === "next") page++;
    else if (d.do === "nudge") return choose(app, S.leads.filter((l) => picked.has(l.id) && l.wait).map((l) => l.id));
    else if (d.do === "none") picked.clear();
    else if (d.do === "send") return compose(again);
    else if (d.do === "export") return app.takeAll(); else if (d.do === "charts") return app.go("reports", { part: "charts" });
    else if (d.do === "drop") { const m = keep("views", {}); delete m[f.view]; save("views", m); f = blank(); }
    else if (d.do === "save") return modal(`<h2>Save this view</h2><form class="form"><label>Name<input name="n" required maxlength="24" autocomplete="off"></label><button class="btn main">Save</button></form>`, (dlg, close) => {
      $("form", dlg).onsubmit = (ev) => { ev.preventDefault(); const n = ev.target.n.value.trim(); if (!n || VIEWS[n]) return toast("Pick another name.", "bad"); const m = keep("views", {}); m[n] = { ...f, view: n }; save("views", m); f.view = n; close(); again(); };
    });
    again();
  };
}

// One at a time through the same checks as a single action, so ownership, stop requests and the log all still apply.
async function each(path, body, done) {
  let ok = 0, why = "";
  for (const id of [...picked]) {
    try { await A.api("POST", typeof path === "function" ? path(id) : `/lead/${id}/${path}`, typeof body === "function" ? body(id) : body); ok++; }
    catch (e) { why = e.message; if (e.gate === "locked" || e.status === 401) break; }
  }
  toast(`${done} ${ok} of ${picked.size}${why ? `. ${why}` : ""}`, why ? "bad" : "good");
  picked.clear();
}
async function bulk(kind, v, label, again) {
  if (kind === "stage") await each("stage", { stage: v }, `Moved to ${label}:`);
  if (kind === "due") await each("due", { due: +v }, "Follow-up set for");
  if (kind === "owner") await each(() => "/assign", (id) => ({ lead: id, to: v }), `Given to ${label}:`);
  again();
}
// One message to many. WhatsApp allows only its ready messages here, and the window says who gets it, who does not, and what it costs.
function compose(again) {
  const list = S.leads.filter((l) => picked.has(l.id)), someone = list.find((l) => !l.stop);
  if (!someone) return toast("Everyone ticked has asked not to be contacted.", "bad");
  let ch = "whatsapp", tpl = suited({ ...someone, wch: "" }).id, text = savedOf(S)[0][1];
  modal(`<h2>Message ${list.length} student${list.length === 1 ? "" : "s"}</h2><form class="form many"><div class="opts" role="group" aria-label="Send by">${["whatsapp", "sms", "email"].map((c) => `<button type="button" data-ch="${c}">${icon(c)}${CH[c]}</button>`).join("")}</div>
    <div class="body"></div><dl></dl><button class="btn main wide"></button></form>`, (dlg, close) => {
    const form = $("form", dlg), rupees = (n) => (n ? "₹" + n.toFixed(2) : "Free"), kind = () => TEMPLATES.find((t) => t.id === tpl).kind;
    const count = () => {
      const { go, skipped, cost } = reach(list, ch, text, kind());
      $("dl", form).innerHTML = `<dt>Goes to</dt><dd>${go.length} student${go.length === 1 ? "" : "s"}</dd>${skipped.length ? `<dt>Left out</dt><dd>${skipped.map(([why, n]) => `${n} ${n === 1 && why.startsWith("no ") ? "has" : why.startsWith("no ") ? "have" : ""} ${why}`.replace("  ", " ")).join(", ")}</dd>` : ""}<dt>Cost</dt><dd>${rupees(cost)}${cost ? `<span>${ch === "sms" ? "at 25 paise a part" : `${go.length} × ${rupees(PRICE[kind()])}`}, before tax</span>` : ""}</dd>`;
      const b = $(".btn.main", form); b.textContent = go.length ? `Send to ${go.length}` : "Nobody to send to"; b.disabled = !go.length;
      const eg = go[0], p = $(".eg", form); if (p) p.textContent = eg ? `${eg.name.split(" ")[0]} will read: ${ch === "whatsapp" ? template(tpl, eg, S.me.name) : fill(text, eg)}` : "";
      return go;
    };
    const draw = () => {
      for (const b of dlg.querySelectorAll("[data-ch]")) b.setAttribute("aria-pressed", b.dataset.ch === ch);
      $(".body", form).innerHTML = ch === "whatsapp" ? `<p class="fine">WhatsApp lets a college send only these to many people at once.</p><div class="opts" role="group" aria-label="Ready message">${offered({}).map((t) => `<button type="button" data-tpl="${t.id}" aria-pressed="${t.id === tpl}">${esc(t.name)}</button>`).join("")}</div><p class="eg"></p>`
        : `<label>Start from<select name="t">${savedOf(S).map(([k, v], i) => `<option value="${i}" ${v === text ? "selected" : ""}>${esc(k[0].toUpperCase() + k.slice(1))}</option>`).join("")}</select></label><label>Message<textarea name="m" rows="4" required maxlength="900">${esc(text)}</textarea></label><p class="eg"></p>`;
      for (const b of form.querySelectorAll("[data-tpl]")) b.onclick = () => { tpl = b.dataset.tpl; draw(); $(`[data-tpl="${tpl}"]`, form).focus(); };
      if (form.t) form.t.onchange = () => { text = form.m.value = savedOf(S)[form.t.value][1]; count(); }; if (form.m) form.m.oninput = () => { text = form.m.value; count(); };
      count();
    };
    for (const b of dlg.querySelectorAll("[data-ch]")) b.onclick = () => { ch = b.dataset.ch; draw(); };
    draw();
    form.onsubmit = async (ev) => {
      ev.preventDefault(); const go = count(); if (!go.length) return; close(); picked = new Set(go.map((l) => l.id));
      await each("send", (id) => ({ channel: ch, ...(ch === "whatsapp" ? { template: tpl } : { text: fill(text, S.leads.find((l) => l.id === id)) }) }), "Sent to");
      again();
    };
  });
}
