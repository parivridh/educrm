// A report the reader builds: what the rows are, what the columns are, and what is counted. It holds counts and never a name, so
// there is nothing in it to walk away with.
import { $, $$, esc, icon, cameBy, toast } from "./ui.js";
import { pivot, COUNTS } from "./insights.js";

const START = { title: "Custom report 1", by: "course", across: "stage", want: ["students", "waiting"] }, KEY = "educrm:report";
let R = { ...START }; try { R = { ...START, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* private window */ }
let saved = JSON.stringify(R);
const keys = (S) => ({ course: ["Course", (l) => l.course], owner: ["Counsellor", (l) => S.staff.find((s) => s.id === l.owner)?.name || "Nobody yet"], stage: ["Stage", (l) => l.stage], source: ["Came by", (l) => cameBy(l.source)], city: ["Town", (l) => l.city], lang: ["Language", (l) => l.lang], month: ["Month", (l) => new Date(l.created).toLocaleDateString("en-IN", { month: "short", year: "numeric" })] });

export function custom(el, S) {
  const K = keys(S), draw = () => {
    if (!K[R.by]) R.by = "course"; if (R.across && !K[R.across]) R.across = "";
    const t = pivot(S.leads, K[R.by][1], R.across ? K[R.across][1] : null, R.want, [...S.stages, S.lost]), say = (k, v) => (k === "rate" ? v + "%" : v || "–"), many = R.want.length;
    const cellsOf = (r) => [...r.cells, r.total].map((c, i) => c.map((v, j) => `<td class="${i === r.cells.length ? "sum" : ""}${j ? "" : " edge"}">${say(R.want[j], v)}</td>`).join("")).join(""), opts = (v, none) => (none ? `<option value="">None</option>` : "") + Object.entries(K).map(([k, [n]]) => `<option value="${k}" ${k === v ? "selected" : ""}>${n}</option>`).join("");
    el.innerHTML = `<section class="cr wide"><div class="cr-main"><header><label class="cr-t"><input value="${esc(R.title)}" maxlength="50" aria-label="Name of this report"><svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/></svg></label><span>${S.leads.length} students</span><button class="btn main" id="crsave" ${JSON.stringify(R) === saved ? "disabled" : ""}>${JSON.stringify(R) === saved ? "Saved" : "Save"}</button></header>
      <div class="scroll" tabindex="0" role="group" aria-label="The report"><table><thead><tr><th rowspan="2">${K[R.by][0]}</th>${t.cols.map((c) => `<th colspan="${many}" class="edge">${esc(c)}</th>`).join("")}<th colspan="${many}" class="edge sum">All</th></tr><tr>${[...t.cols, ""].map((_, i) => R.want.map((k, j) => `<th class="sub${j ? "" : " edge"}${i === t.cols.length ? " sum" : ""}">${COUNTS[k][0]}</th>`).join("")).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr><th scope="row">${esc(r.name)}</th>${cellsOf(r)}</tr>`).join("")}</tbody><tfoot><tr><th scope="row">Total</th>${cellsOf(t)}</tr></tfoot></table></div><p class="fine">${icon("lock")}Counts only. No name is in this table, so it cannot be used to take the student list.</p></div>
      <aside><header><h2>Table format</h2><button class="link" id="crback">Reset</button></header>
        <label>Rows<select id="crby">${opts(R.by)}</select></label><label>Columns<select id="cracross">${opts(R.across, true)}</select></label>
        <fieldset><legend>Column values</legend>${Object.entries(COUNTS).map(([k, [n]]) => `<label class="tick"><input type="checkbox" value="${k}" ${R.want.includes(k) ? "checked" : ""}><span>${n}</span></label>`).join("")}</fieldset></aside></section>`;
    const set = (v) => { Object.assign(R, v); draw(); };
    $("#crby", el).onchange = (e) => { set({ by: e.target.value, across: e.target.value === R.across ? "" : R.across }); $("#crby", el).focus(); };
    $("#cracross", el).onchange = (e) => { if (e.target.value === R.by) toast("The rows show that already.", "look"); set({ across: e.target.value === R.by ? "" : e.target.value }); $("#cracross", el).focus(); };
    $$("fieldset input", el).forEach((b) => (b.onchange = () => { const want = Object.keys(COUNTS).filter((k) => (k === b.value ? b.checked : R.want.includes(k))); if (!want.length) { b.checked = true; return toast("Keep at least one value.", "look"); } set({ want }); $(`fieldset [value=${b.value}]`, el).focus(); }));
    $("#crback", el).onclick = () => set({ ...START, title: R.title });
    $(".cr-t input", el).onchange = (e) => set({ title: e.target.value.trim() || START.title });
    $("#crsave", el).onclick = () => { saved = JSON.stringify(R); try { localStorage.setItem(KEY, saved); } catch { /* private window */ } draw(); toast("Saved on this computer", "good"); };
  };
  if (!el.contains(document.activeElement) || !$(".cr", el)) draw();
}
