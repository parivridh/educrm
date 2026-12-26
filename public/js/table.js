// The all-students table: views, filters, columns and bulk actions. No export, on purpose.
import { $, $$, esc, ago, day, clock, toast, modal } from "./ui.js";
import * as A from "./api.js";
import { score, isLate, dueToday, followUps, SAVED, fill } from "./insights.js";

const keep = (k, d) => { try { return JSON.parse(localStorage.getItem("tb-" + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem("tb-" + k, JSON.stringify(v)); } catch { /* private window */ } };
const blank = () => ({ q: "", stage: "", course: "", source: "", owner: "", rules: [], any: false, view: "All students" });
let S, open, f = blank(), sort = ["touched", -1], page = 0, picked = new Set(), shown = [], panel = "";

const owner = (l) => S.staff.find((s) => s.id === l.owner)?.name || "Nobody";
const pts = (l) => score(l, S.stages).points;
const COLS = [
  ["stage", "Stage", (l) => `<span class="pill s${S.stages.indexOf(l.stage)}">${esc(l.stage)}</span>`, (l) => S.stages.indexOf(l.stage)],
  ["score", "Score", (l) => { const h = score(l, S.stages); return `<span class="meter ${h.label.toLowerCase()}" title="${esc(h.why.join(", "))}"><i style="width:${h.points}%"></i></span><b>${h.points}</b>`; }, pts],
  ["rank", "Strength", (l, rank) => `Top ${rank.get(l.id)}%`, pts],
  ["course", "Course", (l) => esc(l.course), (l) => l.course],
  ["source", "Source", (l) => esc(l.source), (l) => l.source],
  ["city", "City", (l) => esc(l.city || "—"), (l) => l.city || ""],
  ["owner", "Counsellor", (l) => esc(owner(l)), owner],
  ["touched", "Last activity", (l) => (l.touched ? ago(l.touched) : "—"), (l) => l.touched || 0],
  ["created", "Added", (l) => day(l.created), (l) => l.created],
  ["due", "Follow-up", (l) => (l.due ? `<span class="${isLate(l) ? "late" : ""}">${day(l.due)}, ${clock(l.due)}</span>` : "—"), (l) => l.due || 9e15],
];
let cols = keep("cols", ["stage", "score", "course", "source", "owner", "touched", "due"]);
let per = keep("per", 25);
const FIELDS = [["name", "Name", (l) => l.name], ["roll", "Roll number", (l) => l.roll], ["stage", "Stage", (l) => l.stage], ["course", "Course", (l) => l.course], ["source", "Source", (l) => l.source], ["city", "City", (l) => l.city || ""], ["lang", "Language", (l) => l.lang], ["owner", "Counsellor", owner], ["heat", "Hot, warm or cold", (l) => score(l, S.stages).label]];
const VIEWS = { "All students": () => true, Untouched: (l) => l.stage === "New", Hot: (l) => score(l, S.stages).label === "Hot", "Due today": (l) => dueToday(l), Late: (l) => isLate(l) };

const test = (l, [field, op, val]) => {
  if (!val) return true;
  const have = String(FIELDS.find((x) => x[0] === field)[2](l)).toLowerCase(), want = val.toLowerCase();
  return op === "is" ? have === want : op === "not" ? have !== want : have.includes(want);
};
function rows() {
  const mine = keep("views", {}), q = f.q.toLowerCase();
  const base = VIEWS[f.view] || (() => true), live = f.rules.filter((r) => r[2]);
  const get = COLS.find((c) => c[0] === sort[0])?.[3] || ((l) => l.name);
  if (!VIEWS[f.view] && !mine[f.view]) f.view = "All students";
  return S.leads.filter((l) => base(l) && (!q || `${l.name} ${l.roll} ${l.course} ${l.city}`.toLowerCase().includes(q))
    && (!f.stage || l.stage === f.stage) && (!f.course || l.course === f.course) && (!f.source || l.source === f.source) && (!f.owner || l.owner === f.owner)
    && (!live.length || (f.any ? live.some((r) => test(l, r)) : live.every((r) => test(l, r)))))
    .sort((a, b) => { const x = get(a), y = get(b); return (x > y ? 1 : x < y ? -1 : 0) * sort[1]; });
}

const opts = (list, now, all) => `<option value="">${all}</option>` + list.map(([v, n]) => `<option value="${esc(v)}" ${v === now ? "selected" : ""}>${esc(n)}</option>`).join("");
const uniq = (get) => [...new Set(S.leads.map(get).filter(Boolean))].sort().map((v) => [v, v]);

export function drawTable(host, state, onOpen) {
  S = state; open = onOpen;
  if (!$(".tbl", host)) { host.innerHTML = `<div class="tbl"></div>`; page = 0; }
  const boss = S.me.role !== "counsellor", mine = keep("views", {});
  const all = rows(), pages = Math.max(1, Math.ceil(all.length / per)); page = Math.min(page, pages - 1);
  shown = all.slice(page * per, (page + 1) * per);
  picked = new Set([...picked].filter((id) => S.leads.some((l) => l.id === id)));
  const by = [...S.leads].sort((a, b) => pts(b) - pts(a)), rank = new Map(by.map((l, i) => [l.id, Math.max(1, Math.ceil(((i + 1) / by.length) * 100))]));
  const use = COLS.filter((c) => cols.includes(c[0]) && (boss || c[0] !== "owner"));
  const at = document.activeElement?.dataset?.k, caret = at ? document.activeElement.selectionStart : null;
  $(".tbl", host).innerHTML = `
    <div class="tb-views">${[...Object.keys(VIEWS), ...Object.keys(mine)].map((v) => `<button data-view="${esc(v)}" aria-pressed="${v === f.view}">${esc(v)} <em>${VIEWS[v] ? S.leads.filter(VIEWS[v]).length : ""}</em></button>`).join("")}</div>
    <div class="tb-bar">
      <input type="search" data-k="q" placeholder="Search name, roll number, course, city" value="${esc(f.q)}" aria-label="Search students">
      <select data-k="stage" aria-label="Stage">${opts(uniq((l) => l.stage), f.stage, "Any stage")}</select>
      <select data-k="course" aria-label="Course">${opts(uniq((l) => l.course), f.course, "Any course")}</select>
      <select data-k="source" aria-label="Source">${opts(uniq((l) => l.source), f.source, "Any source")}</select>
      ${boss ? `<select data-k="owner" aria-label="Counsellor">${opts(S.staff.filter((s) => s.role === "counsellor").map((s) => [s.id, s.name]), f.owner, "Anyone")}</select>` : ""}
      <button class="btn line" data-do="filters" aria-expanded="${panel === "filters"}">Filters${f.rules.length ? ` (${f.rules.length})` : ""}</button>
      <button class="btn line" data-do="cols" aria-expanded="${panel === "cols"}">Columns</button>
      <button class="btn line" data-do="save">Save view</button>
      ${mine[f.view] ? `<button class="btn line" data-do="drop">Delete view</button>` : ""}
    </div>
    ${panel === "cols" ? `<div class="tb-panel">${COLS.filter((c) => boss || c[0] !== "owner").map((c) => `<label><input type="checkbox" data-col="${c[0]}" ${cols.includes(c[0]) ? "checked" : ""}> ${c[1]}</label>`).join("")}</div>` : ""}
    ${panel === "filters" ? `<div class="tb-panel rules">${f.rules.map((r, i) => `<div><select data-rule="${i}" data-part="0" aria-label="Field">${FIELDS.map((x) => `<option value="${x[0]}" ${x[0] === r[0] ? "selected" : ""}>${x[1]}</option>`).join("")}</select><select data-rule="${i}" data-part="1" aria-label="Test">${[["is", "is"], ["not", "is not"], ["has", "contains"]].map(([v, n]) => `<option value="${v}" ${v === r[1] ? "selected" : ""}>${n}</option>`).join("")}</select><input data-rule="${i}" data-part="2" data-k="rule${i}" list="vals${i}" value="${esc(r[2])}" aria-label="Value"><datalist id="vals${i}">${uniq(FIELDS.find((x) => x[0] === r[0])[2]).map(([v]) => `<option value="${esc(v)}">`).join("")}</datalist><button class="btn line" data-cut="${i}" aria-label="Remove condition">✕</button></div>`).join("")}
      <div><button class="btn line" data-do="add">Add condition</button><select data-k="any" aria-label="Match"><option value="">Match all</option><option value="1" ${f.any ? "selected" : ""}>Match any</option></select><button class="btn line" data-do="clear">Clear</button></div></div>` : ""}
    ${picked.size ? `<div class="tb-bulk"><b>${picked.size} ticked</b>
      <select data-bulk="stage" aria-label="Change stage">${opts(S.stages.map((s) => [s, s]), "", "Change stage…")}</select>
      <select data-bulk="due" aria-label="Set follow-up">${opts(followUps().map(([k, t]) => [String(t), k]), "", "Set follow-up…")}</select>
      ${boss ? `<select data-bulk="owner" aria-label="Give to">${opts(S.staff.filter((s) => s.role === "counsellor").map((s) => [s.id, s.name]), "", "Give to…")}</select>` : ""}
      <button class="btn main" data-do="send">Send message</button><button class="btn line" data-do="none">Untick all</button></div>` : ""}
    <div class="tb-wrap"><table><thead><tr><th><input type="checkbox" data-do="all" aria-label="Tick this page" ${shown.length && shown.every((l) => picked.has(l.id)) ? "checked" : ""}></th><th><button data-sort="name">Student</button></th>${use.map((c) => `<th><button data-sort="${c[0]}">${c[1]}${sort[0] === c[0] ? (sort[1] > 0 ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr></thead>
    <tbody>${shown.map((l) => `<tr class="${l.stage === "New" ? "untouched" : ""}"><td><input type="checkbox" data-tick="${l.id}" aria-label="Tick ${esc(l.name)}" ${picked.has(l.id) ? "checked" : ""}></td><td><button class="nm" data-open="${l.id}"><b>${esc(l.name)}</b><small>${esc(l.roll)}</small></button></td>${use.map((c) => `<td>${c[2](l, rank)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${use.length + 2}" class="none">Nobody matches. Clear a filter to see more.</td></tr>`}</tbody></table></div>
    <div class="tb-foot"><span>${all.length} students. Red edge means nobody has touched them yet. There is no download button, on purpose.</span>
      <label>Rows <select data-k="per">${[10, 25, 50, 100].map((n) => `<option ${n === per ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <button class="btn line" data-do="prev" ${page ? "" : "disabled"}>Back</button><span>${page + 1} / ${pages}</span><button class="btn line" data-do="next" ${page < pages - 1 ? "" : "disabled"}>Next</button></div>`;
  if (at) { const e = $(`[data-k="${at}"]`, host); e?.focus(); if (caret != null) e?.setSelectionRange?.(caret, caret); }
  wire(host);
}

function wire(host) {
  const again = () => drawTable(host, S, open), root = $(".tbl", host);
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
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.open) return open(d.open);
    if (d.view) { const m = keep("views", {})[d.view]; f = m ? { ...blank(), ...m, view: d.view } : { ...blank(), view: d.view }; page = 0; }
    else if (d.sort) sort = [d.sort, sort[0] === d.sort ? -sort[1] : 1];
    else if (d.cut) f.rules.splice(+d.cut, 1);
    else if (d.do === "filters" || d.do === "cols") { panel = panel === d.do ? "" : d.do; if (panel === "filters" && !f.rules.length) f.rules.push(["stage", "is", ""]); }
    else if (d.do === "add") f.rules.push(["course", "is", ""]);
    else if (d.do === "clear") f = blank();
    else if (d.do === "prev") page--;
    else if (d.do === "next") page++;
    else if (d.do === "none") picked.clear();
    else if (d.do === "send") return compose(again);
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
function compose(again) {
  const list = S.leads.filter((l) => picked.has(l.id)), can = list.filter((l) => !l.stop);
  if (!can.length) return toast("Everyone ticked has asked not to be contacted.", "bad");
  modal(`<h2>Message ${can.length} students</h2><p>${list.length - can.length ? `${list.length - can.length} asked us to stop, so they are skipped.` : "Nobody ticked has asked us to stop."}</p>
    <form class="form"><label>Template<select name="t">${SAVED.map(([k], i) => `<option value="${i}">${esc(k)}</option>`).join("")}</select></label>
    <label>Send by<select name="ch"><option value="whatsapp">WhatsApp</option><option value="sms">SMS</option><option value="email">Email</option></select></label>
    <label>Message<textarea name="m" rows="4" required maxlength="900">${esc(SAVED[0][1])}</textarea></label><p class="peek"></p>
    <button class="btn main">Send to ${can.length}</button></form>`, (dlg, close) => {
    const form = $("form", dlg), peek = () => ($(".peek", dlg).textContent = `${can[0].name.split(" ")[0]} will read: ${fill(form.m.value, can[0])}`);
    form.t.onchange = () => { form.m.value = SAVED[form.t.value][1]; peek(); }; form.m.oninput = peek; peek();
    form.onsubmit = async (ev) => {
      ev.preventDefault(); const text = form.m.value, channel = form.ch.value; close();
      picked = new Set(can.map((l) => l.id));
      await each("send", (id) => ({ channel, text: fill(text, S.leads.find((l) => l.id === id)) }), "Sent to");
      again();
    };
  });
}
