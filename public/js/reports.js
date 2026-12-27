// Reports, on short pages of their own: how it is going, where students come from, the team, and the cost.
import { $, $$, esc, CH, cameBy, modal } from "./ui.js";
import * as A from "./api.js";
import { enter } from "./anim.js";
import { pins } from "./pins.js";
import { isLate, came } from "./insights.js";
import { findings } from "./minds.js";
import { lost, whatif } from "./lost.js";
import { tiles } from "./today.js";
import * as B from "./boss.js";

let part = "overview";
export const start = () => (part = "overview");
const box = (title, sub, body, cls = "") => `<section class="bx ${cls}"><header><h2>${title}</h2>${sub ? `<span>${sub}</span>` : ""}</header>${body}</section>`;
const column = (list, label) => { const top = Math.max(1, ...list.map((x) => x[1])); return `<div class="cl" role="img" aria-label="${label}">${list.map(([name, v, full]) => `<div title="${full || name}: ${v}"><b>${v || ""}</b><i style="height:${(v / top) * 100}%"></i><em>${name}</em></div>`).join("")}</div>`; };
const middle = (list) => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : null);

export const open = (p) => (part = p);
export function drawReports(host, S, app, first) {
  const parts = [["overview", "Overview"], ["lost", "Why they left"], ["whatif", "What if"], ["where", "Where from"], ["team", "Team"], ...(S.me.role === "manager" ? [["cost", "Cost"]] : [])];
  if ($("input:active", host)) return;
  if ($(".rp", host)?.dataset.part !== part) host.innerHTML = `<div class="rp" data-part="${part}"><nav class="lt" aria-label="Reports">${parts.map(([k, n]) => `<button data-part="${k}" aria-current="${k === part ? "page" : "false"}">${n}</button>`).join("")}</nav><div class="rp-in"></div></div>`, (first = true);
  $$(".lt button", host).forEach((b) => (b.onclick = () => { part = b.dataset.part; app.redraw(); host.scrollTop = 0; }));
  const el = $(".rp-in", host), seats = +($("#money input")?.value || Math.max(20, S.staff.filter((s) => s.role === "counsellor").length));
  ({ overview, lost, whatif, where, team, cost })[part](el, S, B.stats(app.redraw), part === "cost" ? seats : app);
  if (first) enter($$(":scope > *", el), { y: 10, step: 40 });
}

// The two or three things that cost the most students, each with the students behind it.
const fixes = (S, st) => { const list = findings(S, st).slice(0, 3); return box("What to fix first", "Found by counting, not by guessing", list.length ? `<ol class="fix">${list.map((f, i) => `<li><i>${i + 1}</i><div><b>${esc(f.title)}</b><p>${esc(f.why)}</p></div><button class="btn line" data-fix="${i}">See them</button></li>`).join("")}</ol>` : `<p class="fine">Nothing stands out. Everyone was answered and nobody was forgotten.</p>`, "wide"); };
function overview(el, S, st, app) {
  const n = S.leads.length, reach = S.stages.map((s, i) => (i ? S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length : n)), lost = S.leads.filter((l) => l.stage === S.lost);
  const why = S.reasons.map((r) => [r, lost.filter((l) => l.lost === r).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]), won = reach.at(-1), wait = S.leads.filter((l) => l.wait).length;
  const day = (i) => new Date(Date.now() - (13 - i) * 864e5);
  el.innerHTML = `${tiles([["Students", n, `${lost.length} not joining`, "people", "h-blue"], ["Enrolled", won, `${n ? Math.round((won / n) * 100) : 0}% of all enquiries`, "cap", "h-violet"], ["First reply", st ? B.span(middle(Object.values(st.reply))) : "…", "the usual wait", "clock", "h-cyan"], ["Waiting now", wait, "for a reply", "inbox", "h-red"]])}
    ${st ? fixes(S, st) : ""}${box("From enquiry to enrolment", "How many students got this far", B.bars(S.stages.map((s, i) => [s === "New" ? "Enquired" : s, reach[i] / Math.max(1, n), `${reach[i]} <small>${n ? Math.round((reach[i] / n) * 100) : 0}%</small>`, `s${i}`])))}
    ${box("New enquiries", "Last 14 days", st ? column(st.days.map((v, i) => [String(day(i).getDate()), v, day(i).toLocaleDateString("en-IN", { day: "numeric", month: "short" })]), "New enquiries each day") : `<p class="fine">Counting…</p>`)}
    ${seats(S)}${why.length ? box("Why students are lost", "", B.bars(why.map(([r, k]) => [r, k / why[0][1], k, "dim"]))) : ""}`;
  if ($("#seats", el)) $("#seats", el).onclick = () => plan(S, app);
  const list = st ? findings(S, st) : []; $$("[data-fix]", el).forEach((b) => (b.onclick = () => app.go("students", { ids: list[b.dataset.fix].ids, name: list[b.dataset.fix].title })));
}
// Seats per course: how many are taken, and how many more have applied than there is room for.
function seats(S) {
  const list = S.courses.map((c) => { const at = S.leads.filter((l) => l.course === c), won = at.filter((l) => l.stage === "Enrolled").length, asked = at.filter((l) => l.stage === "Applied").length; return [c, won, asked, S.seats?.[c] || 0]; }).filter((x) => x[3] || x[1] || x[2]), boss = S.me.role === "manager";
  if (!list.length && !boss) return "";
  return box("Seats", "Taken, and how many more have applied", `<ul class="seats">${list.map(([c, won, asked, n]) => { const left = n - won, full = n && left <= 0; return `<li><b>${esc(c)}</b><i class="fillbar" role="img" aria-label="${won} of ${n} seats taken, ${asked} applied"><i style="width:${n ? Math.min(100, (won / n) * 100) : 0}%"></i><u style="width:${n ? Math.max(0, Math.min(100 - (won / n) * 100, (asked / n) * 100)) : 0}%"></u></i><span>${n ? `${won} of ${n}` : `${won}, no limit set`}</span><em class="${full ? "bad" : n && asked > left ? "warn" : ""}">${full ? "Full" : n && asked > left ? `${asked - left} too many applied` : `${asked} applied`}</em></li>`; }).join("")}</ul>${boss ? `<button class="btn line" id="seats">Change the seats</button>` : ""}`);
}
function plan(S, app) {
  modal(`<h2>Seats per course</h2><p>Reports then shows how full each course is.</p><form class="form seatf">${S.courses.map((c, i) => `<label>${esc(c)}<input name="s${i}" type="number" min="0" max="99999" value="${S.seats?.[c] || ""}" placeholder="No limit"></label>`).join("")}<button class="btn main wide">Save</button></form>`, (d, close) => {
    $("form", d).onsubmit = async (e) => { e.preventDefault(); const f = e.target.elements, r = await app.act(() => A.api("POST", "/seats", { seats: Object.fromEntries(S.courses.map((c, i) => [c, +f["s" + i].value || 0])) }), "Seats saved"); if (r) { S.seats = r.seats; close(); app.redraw(); } };
  });
}
function where(el, S) {
  const places = came(S.leads);
  const src = {}, course = {};
  for (const l of S.leads) { const k = cameBy(l.source); src[k] = (src[k] || 0) + 1; const c = (course[l.course] ||= [0, 0]); c[0]++; if (l.stage === "Enrolled") c[1]++; }
  const list = Object.entries(src).sort((a, b) => b[1] - a[1]);
  el.innerHTML = box("Where students come from", "Press a town to see what its students want to study", `<div id="pins"></div>`, "wide") + box("How they first reached us", "", B.bars(list.map(([k, v]) => [k, v / list[0][1], v])))
    + (places.length ? box("Which poster, fair or link", "Counted by the code each one carries", B.bars(places.map(([k, n, won]) => [k, n / places[0][1], won ? `${n}, ${won} joined` : n]))) : "")
    + box("Courses", "Enrolled, out of everyone who asked", B.bars(Object.entries(course).sort((a, b) => b[1][0] - a[1][0]).map(([k, [all, won]]) => [k, won / all, `${won} of ${all}`, "good"])));
  pins($("#pins"), S.leads, S.staff);
}
function team(el, S, st) {
  const cs = S.staff.filter((s) => s.role === "counsellor"), sum = {}, slow = Math.max(1, ...cs.map((c) => st?.reply[c.id] || 0));
  for (const l of S.leads) for (const [c, k] of Object.entries(l.n)) if (c !== "note" && c !== "system") { const ch = c === "missed" ? "call" : c; sum[ch] = (sum[ch] || 0) + k; }
  const chans = Object.entries(sum).sort((a, b) => b[1] - a[1]), hours = st ? st.hours.map((v, h) => [h % 3 ? "" : `${h % 12 || 12}${h < 12 ? "am" : "pm"}`, v, `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`]).slice(7, 23) : [];
  el.innerHTML = box("Counsellors", "", `<div class="scroll"><table><thead><tr><th>Name</th><th>Students</th><th>Applied</th><th>Enrolled</th><th>Overdue follow-ups</th><th>Uses most</th></tr></thead><tbody>${cs.map((c) => { const m = S.leads.filter((l) => l.owner === c.id), late = m.filter((l) => isLate(l)).length, most = Object.entries(st?.used[c.id] || {}).sort((a, b) => b[1] - a[1])[0]; return `<tr><td><b>${esc(c.name)}</b></td><td>${m.length}</td><td>${m.filter((l) => l.stage === "Applied").length}</td><td>${m.filter((l) => l.stage === "Enrolled").length}</td><td class="${late ? "bad" : ""}">${late}</td><td>${most ? `${CH[most[0]]}, ${most[1]} sent` : "–"}</td></tr>`; }).join("")}</tbody></table></div>`, "wide")
    + box("How fast they reply", "The usual wait for a first answer", st ? B.bars(cs.map((c) => [c.name, (st.reply[c.id] || 0) / slow, B.span(st.reply[c.id])])) : `<p class="fine">Counting…</p>`)
    + box("Messages and calls", "By channel", B.bars(chans.map(([c, k]) => [CH[c], k / chans[0][1], k])))
    + box("When students write in", "Have people on when the bars are tall. India time", st ? column(hours, "Messages from students by hour of the day") : `<p class="fine">Counting…</p>`, "wide");
}
function cost(el, S, st, seats) {
  el.innerHTML = box("What this costs a year", "Slide to your number of counsellors", `<div id="money"></div>`, "wide") + box("What 1,000 applicants cost", "Slide to how much you write to each one", `<div id="thou"></div>`, "wide")
    + box("Hosting bill today: ₹0", "The free plan stops at its limit. It never sends a bill", B.bars([["Requests", S.use.req, 1e5], ["Database reads", S.use.read, 5e6], ["Database writes", S.use.written, 1e5], ...(S.ai ? [["AI summaries", S.use.ai || 0, 1e4]] : [])].map(([k, v, m]) => [k, v / m, `${((v / m) * 100).toFixed(2)}%`, "good"])), "wide");
  B.money($("#money"), seats); B.thousand($("#thou"));
}
