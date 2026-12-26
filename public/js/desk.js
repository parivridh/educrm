// The staff app: counsellor, team lead and manager views.
import { helpers, tour } from "./learn.js";
import { pins } from "./pins.js";
import { $, $$, esc, icon, CH, ago, until, clock, clockS, day, toast, modal, burst, calm } from "./ui.js";
import { flip, enter, grow, countTo, shutter, dissolve, wipe } from "./anim.js";
import * as A from "./api.js";
import { sound, muted, mute } from "./sound.js";
import { startCall, onSignal, dropCall } from "./call.js";
import { drawRoad, confetti } from "./road.js";
import { drawTable } from "./table.js";
import { drawCalendar } from "./calendar.js";
import { drill, drilling } from "./drill.js";
import { bringIn, addPerson, person, myPin } from "./manage.js";
import { gist } from "./brief.js";
import { sign, unsign, looks, dots, radar, recall, remember, forged, verdict, cheat } from "./watch.js";
import qrcode from "./qrcode.mjs";
import { score, waitLevel, isLate, dueToday, topics, initials, tone, smsParts, whatsappWindow, lateHour, followUps, SAVED, fill } from "./insights.js";
import * as B from "./boss.js";
import { help, palette, outcome, visit, undoable, tally, chip, waitIcon } from "./counsel.js";

const ROLE = { counsellor: "Counsellor", lead: "Team lead", manager: "Manager" };
const TABS = { counsellor: [["students", "My students"], ["leads", "All students"], ["calendar", "Calendar"], ["board", "Pipeline"]], lead: [["team", "Team"], ["students", "Students"], ["leads", "Table"], ["calendar", "Calendar"], ["board", "Pipeline"]], manager: [["security", "Security"], ["numbers", "Numbers"], ["students", "Students"], ["leads", "Table"], ["calendar", "Calendar"], ["board", "Pipeline"]] };
const SHOWN = 120, CARDS = 40, IDLE = 15 * 60e3; // rows on screen at once; minutes away before signing out
let S, tab, open, thread = [], filter = "", line, leave, channel = "whatsapp", busy = false, loadSeq = 0, controller, rawLeave, fresh = true, seen = new Set(), logSeq = 0, greeted, drawing, typer, told = 0, ai = {};
const manager = () => S.me.role === "manager";
const staffName = (id) => S.staff.find((s) => s.id === id)?.name || "Nobody";
const lead = (id) => S.leads.find((l) => l.id === id);
const SNOOP = "Opened many students, helped few";
const over = (l) => l.stage === "Enrolled" || l.stage === S.lost; // enrolled, or not joining
let shelf = "all", only = "all", pending = null, peeks = {}; // list tab, timeline filter, a message not yet sent, who else is looking
const drafts = new Map(), embedded = window.top !== window; // half-typed replies; the guided tour shows this page in a frame
const SHELVES = [["all", "All", () => true], ["waiting", "Waiting", (l) => !!l.wait], ["today", "Due today", (l) => !over(l) && dueToday(l)], ["late", "Late", (l) => !over(l) && isLate(l)]];

export async function start(onLeave) {
  B.forget();
  $("#app").innerHTML = `<div class="skel" role="status" aria-label="Loading"><i></i><i></i><i></i></div>`;
  rawLeave = onLeave;
  leave = () => { pending?.now(); drafts.clear(); peeks = {}; line?.stop(); line = null; controller?.abort(); unsign(); dropCall(); alarmOff(); onLeave(); };
  S = null; tab = null; open = null; filter = ""; shelf = "all"; only = "all"; greeted = false; seek = blank(); proof = null;
  try { S = await A.api("GET", "/state"); }
  catch (e) { if (e.gate === "locked") return lockScreen(e.message); throw e; }
  tab = TABS[S.me.role][0][0];
  frame(); guard(); seals();
  if (S.me.role === "counsellor" && innerWidth > 760) pick(queue()[0]?.id);
  connect();
}
// While locked, a ticket is refused, so a line that opens again means the manager has unlocked us.
function connect() {
  line?.stop();
  line = A.live("staff", async () => (await A.api("POST", "/ticket")).ticket, hear, (up, e) => { $("#net")?.classList.toggle("down", !up); if (up && $(".locked")) unlocked(); if (e) trouble(e); });
}
function unlocked() { $(".locked")?.remove(); document.body.classList.remove("shut"); start(rawLeave).catch(rawLeave); toast("Your manager unlocked you."); }

// A manager's browser compares the newest seal it remembers with the log it was just sent. Until that is done it remembers nothing new.
async function seals() {
  if (!manager()) return;
  const s = S, at = await forged(s); if (S !== s) return;
  s.forged ||= at; if (s.forged) soon(); else remember(s.audit[0]);
}

const bye = async (why = {}) => { line?.stop(); await A.api("POST", "/logout", why).catch(() => {}); leave(); };

// Errors that change where the person may be are handled in one place.
function trouble(e) {
  if (e.gate === "locked") return lockScreen(e.message);
  if (e.status === 401 || e.gate === "network" || e.gate === "device") { toast(e.message, "bad"); return leave(); }
  toast(e.message, "bad");
}
const act = async (fn, ok) => { try { const r = await fn(); if (ok) toast(ok); return r ?? true; } catch (e) { trouble(e); return null; } };

// The server sends the whole picture once, then only what changed. Nothing here asks for it again.
const soon = () => { drawing ||= requestAnimationFrame(() => { drawing = 0; paint(); }); };
const merge = (l) => { const i = S.leads.findIndex((x) => x.id === l.id); if (i >= 0) S.leads[i] = l; else S.leads.unshift(l); };
const ON = {
  state(m) { const was = open && lead(open)?.touched; S = m.s; if (seek.older.length) seek = blank(seek); seals(); soon(); if (open && (greeted || lead(open)?.touched !== was)) load(open); greeted = true; },
  lead(m) {
    const old = lead(m.lead.id); merge(m.lead); soon();
    if (m.lead.id !== open) return;
    if (old && (old.phone !== m.lead.phone || old.email !== m.lead.email) && $(".masked")) { $(".masked .mail").textContent = hidden(m.lead); shutter($(".masked .num")); }
    if (old && old.name !== m.lead.name && $(".th h2")) $(".th h2").textContent = m.lead.name;
    if (m.redo) return load(open);
    const news = (m.ev || []).filter((e) => !thread.some((x) => x.id === e.id));
    if (news.length) { thread.push(...news); if (news.some((e) => e.dir === "in")) typing(false); drawEvents(); }
  },
  leads(m) { const map = new Map(S.leads.map((l) => [l.id, l])); for (const l of m.leads) map.set(l.id, l); S.leads = [...map.values()]; soon(); if (m.leads.some((l) => l.id === open)) load(open); },
  gone(m) { S.leads = S.leads.filter((l) => l.id !== m.id); if (open === m.id) { open = null; drawThread(); } soon(); },
  fresh(m) { sound("arrive"); toast(`${m.name} just enquired${m.owner ? `, assigned to ${m.owner.split(" ")[0]}` : ""}`, "good"); },
  moved(m) { sound("arrive"); toast(`${m.by.split(" ")[0]} gave you ${m.name}`, "good"); },
  staff(m) { const u = S.staff.find((s) => s.id === m.u.id); u ? Object.assign(u, m.u) : S.staff.push(m.u); soon(); },
  left(m) { S.staff = S.staff.filter((s) => s.id !== m.id); soon(); },
  on(m) { Object.assign(S.staff.find((s) => s.id === m.id) || {}, { online: m.online }); soon(); },
  devices(m) { S.devices = m.devices; soon(); },
  trap(m) { S.trap = m.trap; soon(); },
  audit(m) {
    if (m.row.prev !== S.audit[0].hash) S.forged ||= S.audit[0].seq; // every entry is sealed with the one before it
    const keep = seek.older.length ? undefined : 400; // with older pages below it, the list must not lose its end
    S.audit = [m.row, ...S.audit].slice(0, keep); if (m.row.level !== "info") S.alerts = [m.row, ...S.alerts].slice(0, keep);
    S.auditTotal = m.row.seq; S.blocked = m.blocked; S.use = m.use; if (S.forged === 0) remember(m.row);
    if (m.alert && !(drilling() && m.row.who === S.me.name)) alarm(m.row); else if (m.row.action === SNOOP) { sound("arrive"); toast(`Worth a look: ${m.row.who.split(" ")[0]} is opening many students`, "look"); }
    soon();
  },
  locked(m) { lockScreen(m.reason); },
  unlocked,
  out() { toast("You were signed out. Please sign in again."); leave(); },
  enrolled(m) { burst(); sound("win"); toast(`${m.name} enrolled in ${m.course}`, "good"); },
  type(m) { if (m.id === open) typing(true); },
  peek(m) { peeks[m.id] = m.names; if (m.id === open) drawNotices(); },
  rtc(m) { onSignal(m.id, m.data); },
};
const hear = (m) => S && Object.hasOwn(ON, m.t) && ON[m.t](m);

// ---------- frame ----------
function frame() {
  document.title = `EduCRM, ${S.me.name}`;
  $("#app").innerHTML = `<div class="desk">
    <header class="bar"><h1 class="mark"><a href="/" target="_top" title="Back to the home page">EduCRM</a></h1><nav>${TABS[S.me.role].map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join("")}</nav>
      <div class="tools"><button class="tool" id="walk">${icon("plus")}<span>Walk-in</span></button>${S.me.role === "counsellor" ? "" : `<button class="tool" id="imp">${icon("up")}<span>Bring in a list</span></button>`}${S.demo ? `<button class="tool" id="sim">${icon("chat")}<span>Simulate</span></button>` : ""}<button class="tool" id="exp">${icon("down")}<span>Export</span></button>
      <button class="who" id="who"><i id="net" title="Live connection"></i><span><b>${esc(S.me.name)}</b><em>${ROLE[S.me.role]}</em></span></button></div></header>
    <main id="view" tabindex="0"></main></div>`;
  helpers($("#view"));
  // Asked for on the front page: show this person around, once.
  const q = new URLSearchParams(location.search);
  if (q.has("learn")) { q.delete("learn"); history.replaceState(null, "", location.pathname + (q.size ? "?" + q : "")); setTimeout(tour, 900); }
  $$("[data-tab]").forEach((b) => (b.onclick = () => { tab = b.dataset.tab; if (innerWidth <= 760) open = null; view(); }));
  $("#exp").onclick = () => act(() => A.api("POST", "/export"));
  if ($("#imp")) $("#imp").onclick = () => bringIn(S, trouble);
  $("#walk").onclick = walkin; if ($("#sim")) $("#sim").onclick = simulator; $("#who").onclick = profile;
  view();
}
function view() {
  $$("[data-tab]").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false"));
  $("#view").className = "v-" + tab; if (tab !== "calendar") $("#view").onclick = null;
  ({ students: studentsView, leads: () => {}, calendar: () => {}, board: () => {}, team: () => {}, security: securityView, numbers: () => {} })[tab]();
  fresh = true; paint(); fresh = false; badge();
}
// A red count on the Security tab: people locked out and devices waiting at the door.
function badge() {
  const b = $('[data-tab="security"]'); if (!b || !manager()) return;
  const n = S.devices.filter((d) => d.status === "pending").length + S.staff.filter((s) => s.locked).length;
  b.dataset.badge = n || "";
}
function paint() {
  if (!S || !$("#view")) return;
  badge();
  ({ students: paintStudents, leads: () => drawTable($("#view"), S, goTo), calendar: () => drawCalendar($("#view"), S, goTo, act), board: paintBoard, team: paintTeam, security: paintSecurity, numbers: paintNumbers })[tab]();
}

const goTo = (id) => { $("#view").onclick = null; tab = "students"; view(); pick(id); };
// ---------- students: queue, one timeline, details ----------
const here = (l) => !!(l.online && l.wait); // on their page this second, waiting for us
function queue() {
  const q = filter.toLowerCase();
  const on = SHELVES.find((x) => x[0] === shelf)[2];
  return S.leads.filter((l) => (q ? [l.name, l.roll, l.course, l.city, l.stage, l.lang].some((x) => x.toLowerCase().includes(q)) : (l.stage !== S.lost && on(l)) || l.id === open))
    .sort((a, b) => here(b) - here(a) || (b.wait > 0) - (a.wait > 0) || (a.wait || 0) - (b.wait || 0) || over(a) - over(b) || (a.due || 9e15) - (b.due || 9e15));
}
// What the screen says about contact details it is never given.
const hidden = (l) => (l.phone && l.email ? "number and email hidden" : l.phone ? "number hidden" : l.email ? "email hidden" : "no number or email");
function studentsView() {
  $("#view").innerHTML = `<section class="list"><h2 class="zone">My students</h2><label class="search">${icon("search")}<input id="q" type="search" placeholder="Search name or roll no." aria-label="Search by name, roll number, course or city, or type a full phone number" value="${esc(filter)}" autocomplete="off"></label><p id="score" class="today"></p><div id="qtabs" class="qtabs" role="group" aria-label="Which students"></div><div id="next"></div><div id="rows"></div><div id="files"></div></section><section class="thread" id="thread"></section><aside class="side" id="side" aria-label="Next step"></aside>`;
  $("#q").oninput = (e) => { filter = e.target.value; paintStudents(); };
  $("#q").onkeydown = (e) => { if (e.key === "Enter" && contact(filter)) { e.preventDefault(); find(); } };
  $("#rows").onclick = (e) => { const r = e.target.closest("[data-id]"); if (r) pick(r.dataset.id); };
  $("#qtabs").onclick = (e) => { const b = e.target.closest("[data-shelf]"); if (b) { shelf = b.dataset.shelf; paintStudents(); } };
  drawThread();
}
function paintStudents() {
  const rows = queue();
  flip($("#view"), ".lead", () => ($("#rows").innerHTML = rows.length ? rows.slice(0, SHOWN).map((l, i) => `${filter || (i && !l.wait === !rows[i - 1].wait) ? "" : `<h4 class="group ${l.wait ? "hot" : ""}">${l.wait ? "Waiting for a reply" : "Nothing waiting"}</h4>`}<button class="lead ${l.id === open ? "on" : ""}" data-id="${l.id}"><span class="face t${tone(l.name)}" aria-hidden="true">${esc(initials(l.name))}</span><span class="l1"><b>${esc(l.name)}</b>${over(l) || l.stop ? "" : heat(l)}${l.unread ? `<i class="dot" title="New message"></i>` : ""}</span>
    <span class="l2">${esc(l.course)}, ${esc(l.stage)}</span>${l.wait && l.ask ? `<span class="said">${waitIcon(l.wch)}${esc(l.ask)}</span>` : ""}<span class="l3 ${l.wait ? "wait " + waitLevel(l.wait) : isLate(l) ? "late" : ""}">${l.wait ? waits(l.wait) : l.stop ? "Asked for no contact" : l.due ? "Follow up " + until(l.due) : l.lost || (l.stage === "Enrolled" ? "Enrolled" : "")}</span></button>`).join("") + (rows.length > SHOWN ? `<p class="empty">These are the first ${SHOWN} of ${rows.length}. Search to find anyone.</p>` : "") : contact(filter) ? `<div class="empty"><p>Is a caller giving you their number? Find out who it is.</p><button class="btn main" id="find">Find this ${filter.includes("@") ? "email" : "number"}</button></div>` : `<p class="empty">${filter ? "No student matches that search." : "No students yet. New enquiries appear here by themselves."}</p>`), fresh);
  if ($("#find")) $("#find").onclick = find;
  drawShelves(); drawNext(); drawFiles(); drawSide();
}
const heat = (l) => { const h = score(l, S.stages); return `<i class="heat ${h.label.toLowerCase()}" title="${esc(h.why.join(", "))}">${h.label}</i>`; };
function drawShelves() {
  const el = $("#qtabs"); if (!el) return;
  const mine = S.leads.filter((l) => l.stage !== S.lost);
  el.innerHTML = filter ? "" : SHELVES.map(([k, n, on]) => `<button data-shelf="${k}" aria-pressed="${k === shelf}">${n} <i>${mine.filter(on).length}</i></button>`).join("");
  const t = tally(S.me.id);
  $("#score").textContent = t.sent || t.calls ? `Today: ${t.sent} repl${t.sent === 1 ? "y" : "ies"}, ${t.calls} call${t.calls === 1 ? "" : "s"}, ${t.who.length} student${t.who.length === 1 ? "" : "s"} helped` : "";
}
const count = (kind, id) => { tally(S.me.id, (t) => { t[kind]++; if (!t.who.includes(id)) t.who.push(id); }); drawShelves(); };
// Numbers are not on this screen, so the server looks up who a full number belongs to.
const contact = (t) => t.replace(/[\s+().-]/g, "").match(/^\d{10,13}$/) || /^\S+@\S+\.\S+$/.test(t.trim());
async function find() {
  const r = await act(() => A.api("POST", "/find", { text: filter.trim() })); if (!r) return;
  if (!r.id) return toast(r.with ? `This is ${r.with.split(" ")[0]}’s student.` : "Nobody here has that number.");
  filter = ""; $("#q").value = ""; pick(r.id);
}
const waits = (ts) => (Date.now() - ts < 6e4 ? "Just wrote in" : `Waiting ${ago(ts).replace(" ago", "")}`);
// One clear next step, chosen by simple rules anyone can check: someone on the page now, then the longest wait, then late follow-ups, then those closest to enrolling.
function best() {
  const mine = S.leads.filter((l) => !over(l) && (!l.stop || l.wait) && (S.me.role !== "counsellor" || l.owner === S.me.id)), late = mine.filter((l) => l.due && l.due < Date.now());
  const w = mine.filter((l) => l.wait).sort((a, b) => here(b) - here(a) || a.wait - b.wait)[0];
  if (w) return { l: w, do: ["call", "video", "walkin"].includes(w.wch) ? "Call" : "Reply to", why: here(w) ? "On their page right now" : waits(w.wait), ask: ["call", "video"].includes(w.wch) ? "" : w.ask };
  if (late.length) { const l = late.sort((a, b) => a.due - b.due)[0]; return { l, do: "Follow up with", why: `Follow-up is ${until(l.due)}` }; }
  const c = [...mine].sort((a, b) => S.stages.indexOf(b.stage) - S.stages.indexOf(a.stage))[0];
  return c && { l: c, do: "Check in with", why: `Closest to enrolling, now at ${c.stage}` };
}
function drawNext() {
  const el = $("#next"), n = !filter && S.me.role === "counsellor" && best(); if (!el) return;
  const key = n ? n.l.id + n.do : ""; const changed = el.dataset.key !== key; el.dataset.key = key;
  el.innerHTML = n ? `<button class="next"><span>Do this next</span><b>${n.do} ${esc(n.l.name.split(" ")[0])}</b><em>${esc(n.why)}</em>${n.ask ? `<q>${esc(n.ask)}</q>` : ""}</button>` : "";
  if (n) { $(".next", el).onclick = () => pick(n.l.id, true); if (changed) enter([$(".next", el)], { y: -12 }); }
}
function drawFiles() {
  const el = $("#files"); if (!el) return;
  el.innerHTML = S.files.map((f) => `<button data-file="${esc(f.id)}">${icon("form")}<span><b>${esc(f.name)}</b><em>${esc(f.note)}</em></span></button>`).join("");
  $$("[data-file]", el).forEach((b) => (b.onclick = () => act(() => A.api("GET", "/file/" + b.dataset.file))));
}
// Ready answers for the questions students ask most. The counsellor can edit before sending.
const ANSWERS = [
  [/hostel/i, "Hostel is optional and billed separately from tuition. Shall I send you the room options?"],
  [/last date|deadline|apply/i, "I can check the last date for {course} and help you apply today. Shall we start?"],
  [/two parts|instal|pay|fee/i, "I can explain the fees and the payment options. Would you like a quick call?"],
  [/scholar|90%|marks/i, "Your marks may qualify for a scholarship. Can you share your Class 12 percentage?"],
  [/visit|campus|tour/i, "You are welcome to visit. Does a morning or an afternoon suit you better?"],
  [/placement|job/i, "Happy to talk about placements, and your parents can join too. When is a good time to call?"],
  [/document|need for/i, "Usually we need your marksheets, an ID proof and a photo. I will send the exact list for {course}."],
  [/\bcall|\bring\b|phone/i, "Sure. I can call you right here on this page, for free. Is now a good time?"],
  [/thank/i, "You are welcome. Shall I help you start the {course} application?"],
  [/test|exam|entrance/i, "I will confirm the test format for {course} and send you the details today."],
];
function suggestions() {
  const l = lead(open), last = l?.wait && [...thread].reverse().find((e) => e.dir === "in");
  const hit = last ? ANSWERS.filter(([r]) => r.test(last.text)).map((a) => a[1].replace("{course}", l.course === "Not decided" ? "your course" : l.course)) : [];
  return last && !hit.length && !thread.some((e) => e.dir === "out") ? [`Hi${l.guest ? "" : " " + l.name.split(" ")[0]}, thanks for reaching out. How can I help you with ${l.course}?`] : hit.slice(0, 2);
}
// What the AI wrote is used only while the conversation is still the one it read.
const drafted = () => (ai.id === open && ai.at === thread.length ? ai : {});
function drawSuggest() {
  const el = $("#suggest"); if (!el || el.dataset.slash) return;
  const draft = !lead(open)?.stop && drafted().reply, list = [...(draft ? [draft] : []), ...suggestions()].slice(0, 2);
  if (el.dataset.k === list.join()) return;
  el.dataset.k = list.join();
  el.innerHTML = list.map((t) => `<button type="button" ${t === draft ? 'class="ai" title="Written by AI. Check it before you send."' : ""}>${esc(t)}</button>`).join("");
  $$("button", el).forEach((b) => (b.onclick = () => { const t = $("#text"); t.value = b.textContent; t.dispatchEvent(new Event("input")); t.focus(); }));
  enter($$("button", el), { y: 8 });
}
// Two lines to catch up on a longer conversation. The rules are always there. The AI is asked only when someone presses the button.
function drawBrief() {
  const el = $("#brief"), l = lead(open); if (!el || !l) return;
  const a = drafted(), text = a.summary || (thread.length > 2 && gist(l, thread)) || "";
  if (el.dataset.k === text + S.ai) return;
  el.dataset.k = text + S.ai;
  el.innerHTML = text ? `<p><b>${a.summary ? "AI summary" : "Catch up"}</b> <span>${esc(text)}</span>${a.summary ? `<em>No number or email was sent, and the names we know were swapped out. Check it before you rely on it.</em>` : ""}</p>${S.ai && !a.summary ? `<button class="btn line" id="askai">Ask AI</button>` : ""}` : "";
  if (a.summary) wipe($("#brief p"));
  if ($("#askai")) $("#askai").onclick = async (e) => {
    const id = open, at = thread.length; e.target.disabled = true; e.target.textContent = "Reading"; el.classList.add("busy");
    const r = await act(() => A.api("POST", `/lead/${id}/brief`)); el.classList.remove("busy");
    if (r?.summary) ai = { id, at, ...r };
    else if (r) { if (r.off === "none") S.ai = false; toast(r.off === "used" ? "Today’s free AI is used up. This summary follows plain rules." : "The AI did not answer. This summary follows plain rules."); }
    if (open === id) { el.dataset.k = ""; drawBrief(); drawSuggest(); }
  };
}
// Answer where the student is: their open page first, then the channel they last wrote on.
const channelFor = (l) => (l.stop && !l.chat ? "note" : l.online || l.stop ? "chat" : ["whatsapp", "sms", "email"].includes(l.wch) ? l.wch : "whatsapp");
async function pick(id, focus) {
  if (!id) return;
  if (id !== open) { pending?.now(); only = "all"; }
  open = id; thread = []; seen = new Set(); channel = channelFor(lead(id));
  if (tab !== "students") { tab = "students"; view(); } else { paintStudents(); drawThread(); }
  if (await load(id)) { shutter($(".masked .num")); if (focus) $("#text")?.focus(); }
}
// Opening a student is the only request that returns their messages, and it is always logged.
async function load(id) {
  const seq = ++loadSeq;
  try {
    const r = await A.api("GET", "/lead/" + id); if (seq !== loadSeq || open !== id) return;
    thread = [...r.events, ...thread.filter((e) => e.id > (r.events.at(-1)?.id || 0))]; merge(r.lead); drawEvents(); paintStudents();
    return true;
  } catch (e) { trouble(e); }
}
function drawThread() {
  const el = $("#thread"); if (!el) return;
  const l = open && lead(open);
  $("#view").classList.toggle("reading", !!l);
  if (!l) { el.innerHTML = `<div class="empty mid"><svg class="doodle" viewBox="0 0 160 110" aria-hidden="true"><path d="M22 30h70a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H52l-18 16V74H22a10 10 0 0 1-10-10V40a10 10 0 0 1 10-10z"/><path d="M112 46h24a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10h-6v12l-14-12h-4a10 10 0 0 1-10-10"/><path d="M32 46h46M32 58h30"/></svg><p>Pick a student to see every call, message and visit in one place.</p></div>`; return; }
  el.innerHTML = `<h2 class="zone">Activity</h2><header class="th"><button class="back" id="back" aria-label="Back to list">${icon("back")}</button><div><h2>${esc(l.name)}</h2><p class="masked">${icon("lock")}<span class="num">Roll no. ${esc(l.roll)}</span><span class="mail">${hidden(l)}</span></p><p class="tags">${chip(l.course)}${l.lang === "English" ? chip(l.lang) : chip("Prefers " + l.lang, "lang")}${l.city ? chip(l.city) : ""}<span id="topics"></span></p></div>
      <div class="row"><button class="btn dark" id="call">${icon("call")}<span>Call</span></button><button class="btn line" id="video">${icon("video")}<span>Video</span></button></div></header>
    <nav class="path" id="path" aria-label="Stage"></nav><div class="tabs">${[["chat", "Chat"], ["details", "Next step and details"]].map(([k, n]) => `<button type="button" data-view="${k}" aria-pressed="${$("#view").classList.contains("details") === (k === "details")}">${n}</button>`).join("")}</div>
    <div id="notices"></div><div id="ask"></div><div id="brief"></div><div class="only" role="group" aria-label="Show">${[["all", "All"], ["msg", "Messages"], ["calls", "Calls"], ["notes", "Notes"]].map(([k, n]) => `<button type="button" data-only="${k}" aria-pressed="${k === only}">${n}</button>`).join("")}</div><div class="evwrap"><button type="button" id="latest" class="btn line" hidden>Jump to newest</button><div class="events" id="events" role="region" aria-label="Conversation" tabindex="0"></div><p id="typing" aria-live="polite"></p></div>
    <form class="composer" id="composer"><b class="yours">Your reply</b><div id="suggest"></div><div class="chs" role="radiogroup" aria-label="Send by">${["whatsapp", "sms", "email", "chat", "note"].map((c) => `<label title="${CH[c]}"><input type="radio" name="ch" value="${c}" ${c === channel ? "checked" : ""}><span>${icon(c)}<em>${CH[c]}</em></span></label>`).join("")}</div>
      <div class="cw"><textarea id="text" rows="1" maxlength="1000" placeholder="Write to ${esc(l.name.split(" ")[0])}" aria-label="Message"></textarea><button class="btn dark send" aria-label="Send">${icon("send")}</button></div><p class="err" id="cerr" role="alert"></p><div id="after"></div><p class="hint"><span id="hint"></span><span id="count"></span></p></form>`;
  $("#back").onclick = () => { open = null; drawThread(); paintStudents(); };
  drawPath();
  $$(".tabs [data-view]", el).forEach((b) => (b.onclick = () => {
    $("#view").classList.toggle("details", b.dataset.view === "details");
    $$(".tabs [data-view]", el).forEach((x) => x.setAttribute("aria-pressed", x === b));
  }));
  $("#call").onclick = () => ring("call"); $("#video").onclick = () => ring("video");
  $$("[name=ch]").forEach((r) => (r.onchange = () => { channel = r.value; hint(); }));
  $$("[data-only]").forEach((b) => (b.onclick = () => { only = b.dataset.only; $$("[data-only]").forEach((x) => x.setAttribute("aria-pressed", x === b)); drawEvents(); }));
  const ev = $("#events"), latest = $("#latest");
  let stick = true;
  const away = () => ev.scrollHeight - ev.scrollTop - ev.clientHeight;
  ev.onscroll = () => { latest.hidden = away() < 160; stick = away() < 40; };
  // Notices and drafts change the height of the conversation. Someone reading the newest message stays on it.
  new ResizeObserver(() => { if (stick) ev.scrollTop = ev.scrollHeight; latest.hidden = away() < 160; }).observe(ev);
  latest.onclick = () => (ev.scrollTop = ev.scrollHeight);
  ev.onclick = (e) => { const b = e.target.closest("[data-pin]"); if (b) act(() => A.api("POST", `/lead/${l.id}/pin`, { event: +b.dataset.pin }), +b.dataset.pin ? "Pinned" : "Unpinned"); };
  const box = $("#text");
  box.value = drafts.get(l.id) || "";
  box.oninput = () => {
    drafts.set(l.id, box.value); letters(); slash();
    box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 140) + "px"; $("#cerr").textContent = "";
    if (channel === "chat" && lead(open)?.online && Date.now() - told > 2500) { told = Date.now(); line?.send({ t: "type", id: open }); }
  };
  box.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); const first = box.value.startsWith("/") && $("#suggest button"); first ? first.click() : $("#composer").requestSubmit(); }
    if (e.key === "Escape") box.blur();
  };
  $("#composer").onsubmit = async (e) => {
    e.preventDefault();
    const text = box.value.trim(); if (!text || busy || pending) return;
    const via = channel;
    if (!embedded && ["whatsapp", "sms"].includes(via) && lateHour()) return late(l, () => deliver(l, via, text));
    if (embedded || via === "note" || via === "chat") return deliver(l, via, text);
    box.value = ""; drafts.delete(l.id); $("#cerr").textContent = "";
    pending = undoable($("#after"), `Sending to ${l.name.split(" ")[0]} by ${CH[via]}`,
      () => { pending = null; deliver(l, via, text); },
      () => { pending = null; drafts.set(l.id, text); if (open === l.id && $("#text")) { $("#text").value = text; $("#text").focus(); } });
  };
  drawEvents(); hint(); letters(); drawNotices();
}
const late = (l, go) => sure("It is late", `It is ${clock(Date.now())}. ${esc(l.name.split(" ")[0])}’s phone will buzz now. Send it anyway?`, "Send anyway", async () => go());
async function deliver(l, via, text) {
  busy = true;
  try {
    await A.api("POST", `/lead/${l.id}/send`, { channel: via, text });
    drafts.delete(l.id); if (open === l.id && $("#text")?.value.trim() === text) { $("#text").value = ""; $("#text").style.height = "auto"; }
    if ($("#cerr")) $("#cerr").textContent = ""; letters();
    if (via !== "note") { count("sent", l.id); offerNext(l.id); }
  }
  catch (err) {
    if (["locked", "network", "device"].includes(err.gate) || err.status === 401) trouble(err);
    else { drafts.set(l.id, text); if (open === l.id && $("#cerr")) { $("#text").value = text; $("#cerr").textContent = err.message; } else toast(err.message, "bad"); }
  }
  busy = false;
}
// After a reply, the next person who is waiting is one press away.
function offerNext(done) {
  const el = $("#after"), n = S.me.role === "counsellor" && queue().find((l) => l.wait && l.id !== done);
  if (!el) return;
  el.innerHTML = n ? `<button type="button" class="btn line nextup">Next: ${esc(n.name.split(" ")[0])} is ${esc(waits(n.wait).toLowerCase())}</button>` : "";
  if (n) $(".nextup", el).onclick = () => pick(n.id, true);
}
function letters() {
  const el = $("#count"), v = $("#text")?.value || ""; if (!el) return;
  el.textContent = !v || v.startsWith("/") ? "" : channel === "sms" ? `${v.length} letters, ${smsParts(v)} SMS` : `${v.length} of 1000`;
}
// Typing / brings up the saved replies, already filled in with this student's name and course.
function slash() {
  const el = $("#suggest"), v = $("#text").value, l = lead(open);
  if (!v.startsWith("/")) { if (el.dataset.slash) { delete el.dataset.slash; el.dataset.k = ""; drawSuggest(); } return; }
  const list = SAVED.filter(([k, t]) => (k + " " + t).toLowerCase().includes(v.slice(1).toLowerCase())).slice(0, 4);
  el.dataset.slash = 1; el.dataset.k = "/";
  el.innerHTML = list.map(([k, t]) => `<button type="button" class="saved"><b>/${k}</b> ${esc(fill(t, l))}</button>`).join("");
  $$("button", el).forEach((b, i) => (b.onclick = () => { const t = $("#text"); t.value = fill(list[i][1], l); t.dispatchEvent(new Event("input")); t.focus(); }));
}
// Anything to know before answering: a pinned note, or a colleague on the same student.
function drawNotices() {
  const el = $("#notices"), l = lead(open); if (!el || !l) return;
  const pin = l.pin && thread.find((e) => e.id === l.pin), others = peeks[l.id] || [];
  el.innerHTML = (others.length ? `<p class="notice peek">${icon("chat")}<span><b>${esc(others.join(" and "))}</b> ${others.length > 1 ? "have" : "has"} this student open too.</span></p>` : "")
    + (pin ? `<p class="notice pinned">${icon("note")}<span><b>Pinned:</b> ${esc(pin.text)}</span><button type="button" class="link" data-unpin>Unpin</button></p>` : "");
  const off = $("[data-unpin]", el); if (off) off.onclick = () => act(() => A.api("POST", `/lead/${l.id}/pin`, { event: 0 }), "Unpinned");
  const t = $("#topics"); if (t) t.innerHTML = topics(thread.filter((e) => e.dir === "in").map((e) => e.text).join(" ")).slice(0, 3).map((k) => chip("Asked: " + k, "topic")).join("");
}
// Says what a message costs and whether it really travels, before it is sent.
const COST = { whatsapp: "About ₹0.12 a reply, after 1,000 free each month.", sms: "The phone company charges for each SMS.", email: "Free to send.", note: "Only staff can see notes." };
function hint() {
  const el = $("#hint"), l = lead(open); if (!el || !l) return;
  // A student who asked for no contact is left alone until they write again.
  const was = $("#composer").classList.contains("quiet"), box = $("#text");
  $("#composer").classList.toggle("quiet", !!l.stop); el.classList.toggle("warn", !!l.guest && channel === "chat"); $$("#composer [name=ch]").forEach((r) => (r.disabled = !!l.stop && r.value !== "note" && !(r.value === "chat" && l.chat)));
  for (const b of $$("#call,#video")) b.disabled = !!l.stop && !(l.chat && l.online);
  if (l.stop ? $("#composer [name=ch]:checked")?.disabled : was) { channel = channelFor(l); $$("#composer [name=ch]").find((r) => r.value === channel).checked = true; }
  box.placeholder = channel === "note" ? "Add a note for staff" : `Write to ${l.name.split(" ")[0]}`;
  if (el.classList.contains("warn")) return void (el.textContent = `Someone typed this number on the website. Make sure it is ${l.name.split(" ")[0]} before you share anything.`);
  if (l.stop) return void (el.textContent = l.chat ? "They asked for no contact. Someone opened a new chat with their number, and you may answer it there." : `${l.name.split(" ")[0]} asked for no contact. You can only add a note. If they write again, you can reply.`);
  const win = channel === "whatsapp" && whatsappWindow(thread);
  el.textContent = channel === "chat" ? (l.online ? "Free, and they are on their page right now." : l.chat ? "Free. They will see it when they open their page." : "This student has not opened the web chat yet.") : COST[channel] + (win ? " " + win.text : "");
  el.classList.toggle("warn", !!win && !win.open); letters();
}
function typing(on) {
  const el = $("#typing"); if (!el) return;
  clearTimeout(typer); el.textContent = on ? `${lead(open)?.name.split(" ")[0]} is typing…` : "";
  if (on) typer = setTimeout(() => typing(false), 3500);
}
// The one thing a counsellor has to see: what this student is still waiting to hear.
function drawAsk() {
  const el = $("#ask"), l = lead(open); if (!el || !l) return;
  const last = l.wait && [...thread].reverse().find((e) => e.dir === "in");
  el.innerHTML = last ? `<div class="asking"><span>${esc(l.name.split(" ")[0])} is waiting for an answer to</span><p>${esc(last.text)}</p></div>` : "";
}
function drawEvents() {
  const el = $("#events"); if (!el) return;
  let d = "", html = "";
  const fits = (e) => only === "all" || (only === "msg" ? !["call", "video", "walkin", "system", "note"].includes(e.ch) : only === "calls" ? ["call", "video", "walkin"].includes(e.ch) : e.ch === "note");
  const shown = thread.filter(fits);
  for (const e of shown) {
    if (day(e.ts) !== d) html += `<div class="day">${(d = day(e.ts))}</div>`;
    const sys = e.dir === "sys", act = ["call", "video", "walkin", "form"].includes(e.ch);
    html += sys && e.ch === "system" ? `<p class="sysline">${esc(e.text)}, ${esc(e.who)}, ${clock(e.ts)}</p>`
      : `<article data-ev="${e.id}" class="ev ${e.dir} ch-${e.ch} ${act ? "act" : ""}"><span class="badge">${icon(e.ch)}</span><div><p>${esc(e.text)}</p><footer>${CH[e.ch]}, ${esc(e.dir === "in" ? e.who.split(" ")[0] : e.who)}, ${clock(e.ts)}${e.sim ? `<em class="sim">Simulated</em>` : ""}${e.ch === "note" ? `<button type="button" class="link" data-pin="${lead(open)?.pin === e.id ? 0 : e.id}">${lead(open)?.pin === e.id ? "Unpin" : "Pin"}</button>` : ""}</footer></div></article>`;
  }
  el.innerHTML = `<div class="flow">${html || `<p class="empty">Nothing of this kind yet.</p>`}</div>`;
  drawAsk(); drawBrief(); drawSuggest(); drawNotices(); hint(); el.scrollTop = el.scrollHeight;
  const news = $$("[data-ev]", el).filter((x) => !seen.has(x.dataset.ev));
  enter(news.slice(-8), { y: 22, step: 55 });
  news.forEach((x) => seen.add(x.dataset.ev));
}
let more = true; // the details stay open unless someone closes them
// Where the student has got to, as a row of arrows above the chat. Pressing one moves them there.
function drawPath() {
  const el = $("#path"), l = open && lead(open); if (!el || !l) return;
  const at = S.stages.indexOf(l.stage), next = S.stages[at + 1];
  el.innerHTML = l.stage === S.lost ? `<p class="late">Not joining. ${esc(l.lost)}</p>` : `<ol>${S.stages.map((x, i) => `<li><button type="button" data-to="${esc(x)}" class="${i < at ? "past" : i === at ? "now" : ""}"${i === at ? ' aria-current="step"' : ""}>${i < at ? "✓" : esc(x)}<span class="name">${esc(x)}</span></button></li>`).join("")}</ol>${next ? `<button type="button" class="btn main" data-to="${esc(next)}">✓ Move to ${esc(next)}</button>` : ""}`;
  $$("[data-to]", el).forEach((b) => (b.onclick = () => moveTo(l.id, b.dataset.to)));
}
function drawSide() {
  drawPath();
  const el = $("#side"); hint(); if (!el) return;
  const l = open && lead(open);
  if (!l) { el.innerHTML = ""; return; }
  if (el.contains(document.activeElement) && document.activeElement.matches("select,input")) return;
  el.innerHTML = `<h2 class="zone">Next step</h2><h3>When to follow up</h3>${l.stop ? `<p>None. They asked for no contact.</p>` : `<p class="${l.due && l.due < Date.now() ? "late" : ""}">${l.due ?`${day(l.due) === "Today" ? "" : new Date(l.due).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) + ", "}${clock(l.due)} (${until(l.due)})` : "Not set"}</p>
    <div class="row chips">${followUps().map(([k, t]) => `<button data-due="${t}">${k}</button>`).join("")}</div><label class="when">Or pick a time<input type="datetime-local" id="when"></label>`}
    ${l.stop || over(l) ? "" : `<button class="btn line wide" id="visit">${icon("walkin")}Book a campus visit</button>`}
    ${over(l) ? "" : (() => { const h = score(l, S.stages); return `<details class="why"><summary><i class="heat ${h.label.toLowerCase()}">${h.label}</i> Why this score</summary><ul>${h.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></details>`; })()}
    <div id="lost">${l.stage === S.lost ? `<p class="late">Not joining. ${esc(l.lost)}</p>` : l.stage === "Enrolled" ? "" : `<button class="link quiet" id="nojoin">Not joining</button>`}</div>
    <details class="more" ${more ? "open" : ""}><summary>Student details</summary><button class="link quiet" id="edit">Edit details</button><dl><dt>Course</dt><dd>${esc(l.course)}</dd><dt>Language</dt><dd>${esc(l.lang)}</dd>${l.city ? `<dt>City</dt><dd>${esc(l.city)}</dd>` : ""}<dt>Came by</dt><dd>${CH[l.source] || (l.source === "import" ? "Old list" : esc(l.source))}</dd>
    <dt>Counsellor</dt><dd>${S.me.role === "counsellor" ? esc(staffName(l.owner)) : `<select id="own" aria-label="Counsellor">${S.staff.filter((s) => s.role === "counsellor").map((s) => `<option value="${s.id}" ${s.id === l.owner ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>`}<small>${esc(l.why)}</small></dd>
    <dt>Consent</dt><dd>${l.stop ? `<span class="late">Withdrawn, no contact</span><small>${new Date(l.stop).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small>` : l.consent?.when ? `${esc(l.consent.how)}<small>${new Date(l.consent.when).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small>` : "None"}</dd></dl>${l.online && !l.stop ? `<p class="here"><i></i>On their page now. Calls are free.</p>` : ""}
    <div class="wishes"><button class="link quiet" id="past">Change history</button>${manager() ? `<button class="link quiet" id="looked">Who opened this student</button>` : ""}${l.stop ? "" : `<button class="link quiet" id="nocall">Asked for no contact</button>`}${manager() ? `<button class="link quiet" id="wipe">Erase this student</button>` : ""}</div></details>`;
  $(".more", el).ontoggle = (e) => (more = e.target.open);
  $$("[data-stage]", el).forEach((b) => (b.onclick = () => moveTo(l.id, b.dataset.stage)));
  $$("[data-due]", el).forEach((b) => (b.onclick = () => act(() => A.api("POST", `/lead/${l.id}/due`, { due: +b.dataset.due }), "Follow-up set")));
  const book = $("#visit"); if (book) book.onclick = () => { const via = channelFor(l) === "note" ? "whatsapp" : channelFor(l); visit(l.name.split(" ")[0], via, async (text, at) => { await deliver(l, via, text); await act(() => A.api("POST", `/lead/${l.id}/due`, { due: at }), "Visit booked"); }); };
  const when = $("#when"); if (when) when.onchange =() => { const t = new Date(when.value).getTime(); if (t > Date.now()) { when.blur(); act(() => A.api("POST", `/lead/${l.id}/due`, { due: t }), "Follow-up set"); } };
  const first = esc(l.name.split(" ")[0]), on = (id, fn) => { const b = $("#" + id); if (b) b.onclick = fn; };
  on("looked", () => { tab = "security"; view(); further({ lead: l.id, who: "", bad: false }); $("#view").scrollTo({ top: $("#log").offsetTop - 70 }); });
  on("nocall", () => sure(`Did ${first} ask for no contact?`, `Nobody here can message or call them after this. Only ${first} can start it again, by writing to you.`, "Yes, stop all contact", () => A.api("POST", `/lead/${l.id}/stop`), "Saved. They will be left alone."));
  on("wipe", () => sure(`Erase ${esc(l.name)}?`, "Do this only when the student has asked for it. Their name, number, email and every message are deleted for good. Nobody can bring them back.", "Erase for good", () => A.api("POST", `/lead/${l.id}/erase`), "Erased"));
  on("past", async () => {
    const r = await act(() => A.api("GET", `/lead/${l.id}/history`)); if (!r) return;
    const show = (x, v) => (!v ? "nothing" : x.field === "Follow-up" || x.field === "Contact stopped" ? `${day(+v)}, ${clock(+v)}` : v);
    modal(`<h2>Change history</h2>${r.rows.length ? `<ul class="past">${r.rows.map((x) => `<li><b>${esc(x.field)}</b><span>${x.was === "Hidden" ? "changed (never shown)" : `<s>${esc(show(x, x.was))}</s> to ${esc(show(x, x.now))}`}</span><em>${esc(x.who)}, ${day(x.ts)}, ${clock(x.ts)}</em></li>`).join("")}</ul>` : "<p>Nothing has been changed yet.</p>"}`);
  });
  $("#edit").onclick = () => edit(l); if ($("#nojoin")) $("#nojoin").onclick = () => why(l.id);
  const own = $("#own"); if (own) own.onchange = () => { own.blur(); act(() => A.api("POST", "/assign", { lead: l.id, to: own.value }), `Moved to ${staffName(own.value)}`); };
}
const sure = (title, text, yes, fn, done) => modal(`<h2>${title}</h2><p>${text}</p><button class="btn red wide" id="yes">${yes}</button>`, (d, close) => { $("#yes", d).onclick = () => { close(); act(fn, done); }; });
const moveTo = (id, stage, reason) => lead(id)?.stage !== stage && (stage === S.stages.at(-1) && confetti(), stage === S.lost && !reason ? why(id) : act(() => A.api("POST", `/lead/${id}/stage`, { stage, reason })));
function why(id) {
  const l = lead(id);
  modal(`<h2>Why is ${esc(l.name.split(" ")[0])} not joining?</h2><p>They leave your list. If they write again, they come straight back.</p><div class="stack">${S.reasons.map((r) => `<button class="btn line wide" data-why="${esc(r)}">${esc(r)}</button>`).join("")}</div>`, (d, close) => $$("[data-why]", d).forEach((b) => (b.onclick = () => { close(); moveTo(id, S.lost, b.dataset.why); })));
}
function edit(l) {
  const sel = (n, o, v) => `<select name="${n}">${[...new Set([v, ...o])].map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
  modal(`<h2>${esc(l.name)}</h2><form class="form"><label>Name<input name="name" required minlength="2" maxlength="60" value="${esc(l.name)}" autocomplete="off"></label><div class="two"><label>Course${sel("course", S.courses, l.course)}</label><label>Language${sel("lang", S.langs, l.lang)}</label></div><label>City<input name="city" maxlength="40" value="${esc(l.city)}" autocomplete="off"></label>
    ${l.stop ? "" : `<label>New phone number<input name="phone" inputmode="tel" autocomplete="off" placeholder="${l.phone ? "On file, hidden" : "None yet"}"></label><label>New email<input name="email" autocomplete="off" placeholder="${l.email ? "On file, hidden" : "None yet"}"></label><p class="fine">Leave these two empty to keep what we have. You can replace a number, but not see the old one.</p>`}<button class="btn main wide">Save</button><p class="err" role="alert"></p></form>`, (d, close) => {
    $("form", d).onsubmit = async (e) => { e.preventDefault(); try { await A.api("POST", `/lead/${l.id}/edit`, Object.fromEntries(new FormData(e.target))); close(); toast("Saved"); } catch (x) { x.gate ? (close(), trouble(x)) : ($(".err", d).textContent = x.message); } };
  });
}
const ring = (ch) => { const l = lead(open); startCall({ lead: l, channel: ch, line, relay: () => A.api("GET", "/ice").then((r) => r.ice, () => []), fail: (t) => toast(t, "bad"), finish: async (r, done) => {
  if (!(await act(() => A.api("POST", `/lead/${l.id}/call`, r), done))) return;
  count("calls", l.id);
  if (!embedded) outcome(l.name.split(" ")[0], async (how, note, due) => {
    await act(() => A.api("POST", `/lead/${l.id}/send`, { channel: "note", text: `Call outcome: ${how}${note ? ". " + note : ""}` }), "Saved");
    if (due) await act(() => A.api("POST", `/lead/${l.id}/due`, { due }), "Follow-up set for tomorrow, 10 am");
  });
} }); };

// ---------- pipeline ----------
const lostBar = () => { const ls = S.leads.filter((l) => l.stage === S.lost); return `<section class="lostbar" data-col="${S.lost}"><h2>${S.lost} <i>${ls.length}</i></h2><div class="cards">${ls.slice(0, 12).map((l) => `<button class="card" draggable="true" data-id="${l.id}"><b>${esc(l.name)}</b><span>${esc(l.lost)}</span></button>`).join("") || `<p class="fine">Drag a student here if they are not joining.</p>`}</div></section>`; };
function paintBoard() {
  if ($("#bq:focus") && !paintBoard.typed) return;
  const heat = B.byHeat(S), next = (l) => S.stages[S.stages.indexOf(l.stage) + 1], got = (i) => S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length;
  flip($("#view"), ".card", () => ($("#view").innerHTML = `${B.boardTools(S)}<div class="road" id="road"></div><div class="board">${S.stages.map((s, i) => { const ls = S.leads.filter((l) => l.stage === s && B.onBoard(l)).sort(heat); return `<section data-col="${s}"><h2>${s} <i>${ls.length}</i>${i && S.leads.length ? `<small title="Share of all students who got this far">${Math.round((got(i) / S.leads.length) * 100)}% got here</small>` : ""}</h2><div class="cards">${ls.slice(0, CARDS).map((l) => `<div class="cardwrap"><button class="card ${B.cardClass(S, l)}" draggable="true" data-id="${l.id}"><b>${esc(l.name)}</b><span>${esc(l.course)}${l.city ? ", " + esc(l.city) : ""}</span><em class="${l.due && l.due < Date.now() ? "late" : ""}">${S.me.role === "counsellor" ? (l.due ? until(l.due) : "") : esc(staffName(l.owner).split(" ")[0])}</em>${over(l) ? "" : B.cardFacts(S, l)}</button>${next(l) ? `<button class="adv" data-adv="${l.id}" data-to="${next(l)}" aria-label="Move ${esc(l.name)} to ${next(l)}">${next(l)} →</button>` : ""}</div>`).join("")}${ls.length > CARDS ? `<p class="fine">and ${ls.length - CARDS} more</p>` : ""}</div></section>`; }).join("")}</div>${lostBar()}`), fresh);
  drawRoad($("#road"), S, B.onBoard, pick);
  B.wireBoard(() => { paintBoard.typed = true; paintBoard(); paintBoard.typed = false; });
  const step = (id, to) => { const was = lead(id)?.stage; moveTo(id, to); if (to !== S.lost && was !== to) offerUndo(id, was, to); };
  $$(".card").forEach((c) => { c.onclick = () => pick(c.dataset.id); c.ondragstart = (e) => { e.dataTransfer.setData("text/plain", c.dataset.id); c.classList.add("drag"); }; c.ondragend = () => c.classList.remove("drag"); });
  $$("[data-adv]").forEach((b) => (b.onclick = () => step(b.dataset.adv, b.dataset.to)));
  $$("[data-col]").forEach((c) => { c.ondragover = (e) => { e.preventDefault(); c.classList.add("over"); }; c.ondragleave = () => c.classList.remove("over"); c.ondrop = (e) => { e.preventDefault(); c.classList.remove("over"); step(e.dataTransfer.getData("text/plain"), c.dataset.col); }; });
}
function offerUndo(id, was, to) {
  $(".movedbar")?.remove();
  const el = document.createElement("div"); el.className = "movedbar"; el.setAttribute("role", "status");
  el.innerHTML = `<span>${esc(lead(id).name)} moved to ${esc(to)}</span><button class="btn line">Undo</button>`;
  $("button", el).onclick = () => { el.remove(); moveTo(id, was); };
  document.body.append(el); setTimeout(() => el.remove(), 6000);
}

// ---------- team lead ----------
const openLeads = (id) => S.leads.filter((l) => l.owner === id && !over(l));
function paintTeam() {
  const cs = S.staff.filter((s) => s.role === "counsellor"), max = Math.max(1, ...cs.map((c) => openLeads(c.id).length));
  const waiting = S.leads.filter((l) => !over(l) && (l.wait || (l.due && l.due < Date.now()))).sort((a, b) => a.touched - b.touched);
  const st = B.stats(() => tab === "team" && paintTeam());
  $("#view").innerHTML = `<section class="team">${B.teamExtras(S, st)}<h2>Who is carrying what</h2><p class="fine">Press a name to see only their students.</p><div class="loads">${cs.map((c) => { const o = openLeads(c.id), late = o.filter((l) => l.due && l.due < Date.now()).length; return `<div class="load"><div><button class="link" data-only-of="${c.id}">${esc(c.name)}</button><span class="${c.locked ? "late" : ""}">${c.locked ? "Locked" : c.online ? "Online" : "Offline"}</span></div><div class="bar2" role="img" aria-label="${o.length} open students, ${late} late"><i style="width:${(o.length / max) * 100}%"></i><i class="l" style="width:${(late / max) * 100}%"></i></div><p>${o.length} open, <span class="${late ? "late" : ""}">${late} late</span>. ${esc(c.langs.join(", "))}. ${esc(c.focus.join(", "))}.</p></div>`; }).join("")}</div>
    <h2>Waiting longest</h2>${B.bulk(S)}<div class="table"><table><thead><tr><th><span class="sr">Choose</span></th><th>Student</th><th>Course</th><th>Why</th><th>Last contact</th><th>Counsellor</th></tr></thead><tbody>${waiting.slice(0, 12).map((l) => `<tr><td>${B.tick(l)}</td><td><button class="link" data-id="${l.id}">${esc(l.name)}</button></td><td>${esc(l.course)}</td><td>${l.wait ? waits(l.wait) : `<span class="late">Follow-up ${until(l.due)}</span>`}</td><td>${ago(l.touched)}</td><td><select data-own="${l.id}" aria-label="Counsellor for ${esc(l.name)}">${cs.map((s) => `<option value="${s.id}" ${s.id === l.owner ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table></div></section>`;
  if (fresh) { grow($$(".bar2 i")); enter($$(".team tbody tr"), { step: 30 }); }
  $$("[data-id]").forEach((b) => (b.onclick = () => pick(b.dataset.id)));
  $$("[data-only-of]").forEach((b) => (b.onclick = () => { B.board.who = b.dataset.onlyOf; tab = "board"; view(); }));
  B.wireBulk(S, sure);
  $$("[data-own]").forEach((s) => (s.onchange = () => act(() => A.api("POST", "/assign", { lead: s.dataset.own, to: s.value }), `Moved to ${staffName(s.value)}`)));
}

// ---------- manager: security ----------
function securityView() {
  $("#view").innerHTML = `<div class="sec"><section class="hero corners" id="hero"></section><section class="corners panel" id="people"></section><section class="corners panel" id="devices"></section><section class="corners panel wide" id="safety"></section><section class="corners panel wide" id="log"></section></div>`;
}
let logTyping = false, fine = 0, proof; // the last alert the manager waved through, and what the last check of the log said
// The log shows the newest entries by itself. Older ones come a page at a time, for one person or one student if the manager asks.
const blank = (x) => ({ bad: false, who: "", lead: "", ...x, older: [], next: undefined, show: 60 });
let seek = blank();
const newest = () => (seek.bad ? S.alerts : S.audit), whole = () => seek.next === 0 || (seek.bad ? S.alerts.length < 80 : S.audit.at(-1).seq === 1);
const found = () => [...newest().filter((r) => (!seek.who || r.who === seek.who) && (!seek.lead || r.target === "student:" + seek.lead)), ...seek.older];
async function further(change) {
  if (change) seek = blank({ ...seek, ...change }); else seek.show += 60;
  const mine = seek;
  if (found().length < seek.show && !whole()) {
    const r = await act(() => A.api("POST", "/log", { before: seek.next || newest().at(-1).seq, who: seek.who, lead: seek.lead, bad: seek.bad }));
    if (r?.rows && mine === seek) { mine.older.push(...r.rows); mine.next = r.next; }
  }
  if (tab === "security") paintSecurity();
}
function paintSecurity() {
  const paused = S.staff.filter((s) => s.paused), locked = S.staff.filter((s) => s.locked && !s.paused), waiting = S.devices.filter((d) => d.status === "pending"), seen = looks(S);
  const many = S.alerts.find((a) => a.action === SNOOP && a.seq > fine && Date.now() - a.ts < 30 * 60e3 && !S.staff.find((s) => s.name === a.who)?.locked), who = many && S.staff.find((s) => s.name === many.who);
  // What matters most comes first. The rest of the screen is the detail.
  const [title, text, buttons] = S.forged ? ["The log is not as this computer remembers it", `Entry ${S.forged} has another seal now. Somebody changed the log on the server itself.`, `<button class="btn line" id="trust">I know why, start from here</button>`]
    : paused.length ? ["Every screen is locked", "Your team sees a lock and nothing else. New enquiries still arrive, and wait for them.", `<button class="btn main" id="free">${icon("play")}Open the office again</button>`]
    : locked.length ? [`${locked.map((l) => l.name).join(" and ")} ${locked.length > 1 ? "are" : "is"} locked out`, locked[0].lock_reason + ". Nothing left the server."]
    : waiting.length ? [`${waiting.length} unknown device${waiting.length > 1 ? "s" : ""} at the door`, "Approve it below only if you know whose it is. Until then it sees nothing."]
    : who ? [`${who.name} is opening many students`, `${many.detail}. It may be nothing, so nobody was locked out. Ask, or lock the screen while you find out.`, `<button class="btn red" id="halt">Lock ${esc(who.name.split(" ")[0])}’s screen</button><button class="btn line" id="fine">It is fine</button>`]
    : ["Nothing has left the office", "Numbers and emails are hidden from everyone, including you. Every view is written to a log that nobody can quietly change."];
  $("#hero").className = `hero corners${S.forged ? " bad" : who && many && !locked.length && !paused.length && !waiting.length ? " look" : ""}`;
  $("#hero").innerHTML = `<div><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row">${buttons || `<button class="btn main" id="drill">${icon("shield")}Attack this office</button><button class="btn line" id="all">${icon("lock")}Lock every screen</button>`}</div></div>
    <dl><div><dt>Attempts blocked</dt><dd id="nb">${S.blocked}</dd></div><div><dt>Actions logged</dt><dd id="na">${S.auditTotal}</dd></div></dl>${radar(S)}`;
  $("#people").innerHTML = `<div class="logtop"><h3>People</h3><button class="btn line" id="addp">${icon("plus")}Add a person</button></div><ul class="plain">${S.staff.map((s) => `<li class="${s.locked ? "bad" : ""}"><span><b>${esc(s.name)}</b><em>${s.locked ? esc(s.lock_reason) : s.fails >= 5 ? "Too many wrong PINs" : s.online ? "Online" : ROLE[s.role]}</em>${s.role === "manager" ? "" : dots(seen[s.name])}</span>${s.locked || s.fails >= 5 ? `<button class="btn main" data-unlock="${s.id}">Unlock</button>` : `<button class="btn quiet" data-person="${s.id}" aria-label="Manage ${esc(s.name)}">Manage</button>`}</li>`).join("")}</ul>${S.staff.some((s) => s.role !== "manager" && seen[s.name]?.opened.size) ? `<p class="fine key"><i class="looks"><i></i></i> a student opened in the last half hour <i class="looks"><i class="y"></i></i> and helped</p>` : ""}`;
  $("#devices").innerHTML = `<h3>Devices</h3><ul class="plain">${S.devices.map((d) => `<li class="${d.status === "pending" ? "bad" : ""}"><span><b>${esc(d.label)}</b><em>${{ approved: "Registered", pending: "Asking to join", revoked: "Removed" }[d.status]}${d.founder ? ", first device" : ""}, ${d.near ? "office network" : "outside network"}${B.lastSeen(d)}</em><button type="button" class="link" data-rename="${d.id}">Rename</button></span>${d.founder ? "" : d.status === "approved" ? `<button class="btn line" data-dev="${d.id}" data-to="revoked">Remove</button>` : `<button class="btn main" data-dev="${d.id}" data-to="approved">Approve</button>`}</li>`).join("")}</ul><p class="fine">Office network: ${esc(S.nets.filter((n) => !/^(127\.|::1)/.test(n) || S.nets.length === 1).join(", "))}${S.box ? ". All data is on one PC in this building" : ""}</p><h3 class="trap">Trap</h3><p class="${S.trap ? "late" : ""}">${S.trap ? `${esc(S.trap.who)} opened the fake number list, ${ago(S.trap.ts)}.` : "Set. Counsellors see a fake file called “Student numbers backup”. Nobody honest needs it, so opening it locks them out."}</p>`;
  if (!$("#controls :focus")) { $("#safety").innerHTML = B.safety(S); B.wireSafety(); }
  $("#controls").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target.elements;
    const r = await act(() => A.api("POST", "/controls", { hours: { on: f.on.checked, from: f.from.value, to: f.to.value }, burst: +f.burst.value }), "Rules saved");
    if (r) { S.controls = r; document.activeElement?.blur(); soon(); }
  };
  const rows = found().filter(B.logFits), names = [...new Set([...S.staff.map((s) => s.name), ...S.audit.map((a) => a.who), ...S.alerts.map((a) => a.who)])];
  // The list keeps still while somebody is choosing a name.
  if (!$("#byname:focus") && !($("#lq2:focus") && !logTyping)) $("#log").innerHTML = `<div class="logtop"><h3>Audit log</h3><div class="row">${seek.lead ? `<button class="btn line" id="anyone" aria-pressed="true">${icon("close")}Only ${esc(lead(seek.lead)?.name || "one student")}</button>` : ""}<select id="byname" aria-label="Show one person"><option value="">Everyone</option>${names.map((n) => `<option ${n === seek.who ? "selected" : ""}>${esc(n)}</option>`).join("")}</select><button class="btn line" id="only" aria-pressed="${seek.bad}">Alerts only</button>${S.demo ? `<button class="btn line" id="cheat">Try to cheat it</button>` : ""}<button class="btn main" id="ver">Check for tampering</button></div></div>${B.logTools()}<p id="vres" role="status">${proof ? `<span class="${proof.ok ? "good" : "late"}">Checked at ${clock(proof.ts)}. ${esc(verdict(proof))}</span>` : ""}</p>
    <div class="table"><table><thead><tr><th>Entry</th><th>Time</th><th>Who</th><th>What</th><th>Student or device</th><th>Seal</th></tr></thead><tbody>${rows.slice(0, seek.show).map((a) => `<tr class="${a.level} ${proof?.at === a.seq ? "broken" : ""}" data-seq="${a.seq}"><td>${a.seq}</td><td>${day(a.ts) === "Today" ? "" : day(a.ts) + ", "}${clockS(a.ts)}</td><td>${esc(a.who)}</td><td>${esc(a.action)}${a.detail ? `<small>${esc(a.detail)}</small>` : ""}</td><td>${esc(a.target.startsWith("student:") ? lead(a.target.slice(8))?.name || "Erased student" : a.on)}</td><td class="seal">${a.hash.slice(0, 8)}</td></tr>`).join("") || `<tr><td colspan="6">${seek.bad ? "No alerts." : "Nothing here."}</td></tr>`}</tbody></table></div>${rows.length > seek.show || !whole() ? `<button class="btn line wide" id="older">Show older entries</button>` : ""}`;
  const on = (id, fn) => { const b = $("#" + id); if (b) b.onclick = fn; };
  on("drill", () => drill(S)); on("cheat", () => cheat(S)); on("fine", () => { fine = many.seq; paintSecurity(); }); on("older", () => further()); on("anyone", () => further({ lead: "" })); on("only", () => further({ bad: !seek.bad })); on("trust", () => { remember(S.audit[0]); S.forged = 0; paintSecurity(); });
  on("halt", () => { fine = many.seq; act(() => A.api("POST", "/lock", { user: who.id })); }); on("free", () => act(() => A.api("POST", "/unlock", { everyone: true })));
  on("all", () => sure("Lock every screen?", "Every counsellor and team lead sees a lock at once. Nothing is lost, and one press opens the office again.", "Lock every screen now", () => A.api("POST", "/lock", { everyone: true }).then(() => sound("slam"))));
  B.wireLog(() => { logTyping = true; paintSecurity(); logTyping = false; });
  $$("[data-rename]").forEach((b) => (b.onclick = () => B.rename(S.devices.find((d) => d.id === b.dataset.rename))));
  const pickName = $("#byname"); pickName.onchange = () => { pickName.blur(); further({ who: pickName.value }); }; pickName.onblur = soon;
  $("#addp").onclick = () => addPerson(S);
  $$("[data-person]").forEach((b) => (b.onclick = () => person(S, b.dataset.person)));
  countTo($("#nb"), "blocked", S.blocked); countTo($("#na"), "audit", S.auditTotal);
  if (fresh) enter($$(".sec>section"), { y: 26, step: 90, duration: 560 });
  else enter($$("#log tbody tr").filter((r) => r.dataset.seq > logSeq).slice(0, 6), { y: -16 });
  logSeq = S.auditTotal;
  $$("[data-unlock]").forEach((b) => (b.onclick = () => act(() => A.api("POST", "/unlock", { user: b.dataset.unlock }), `${staffName(b.dataset.unlock)} is unlocked`)));
  $$("[data-dev]").forEach((b) => (b.onclick = () => act(() => A.api("POST", "/devices", { id: b.dataset.dev, status: b.dataset.to }))));
  $("#ver").onclick = async () => { const r = await act(() => A.api("POST", "/verify", { seen: recall() })); if (!r) return; if (!calm) { $("#log").classList.add("scan"); await new Promise((ok) => setTimeout(ok, 1100)); $("#log")?.classList.remove("scan"); } proof = { ...r, ts: Date.now() }; if (tab === "security") paintSecurity(); };
}

// ---------- manager: numbers ----------
function paintNumbers() {
  const n = S.leads.length, reach = S.stages.map((s, i) => (i ? S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length : n)), sum = {}, lost = S.leads.filter((l) => l.stage === S.lost);
  const whys = S.reasons.map((r) => [r, lost.filter((l) => l.lost === r).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  for (const l of S.leads) for (const [c, k] of Object.entries(l.n)) if (c !== "note" && c !== "system") sum[c] = (sum[c] || 0) + k;
  const chans = Object.entries(sum).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...chans.map((c) => c[1]));
  const cs = S.staff.filter((s) => s.role === "counsellor");
  const st = B.stats(() => tab === "numbers" && paintNumbers()), seats = +($("#money input")?.value || Math.max(20, cs.length));
  if ($("#money input:active")) return;
  $("#view").innerHTML = `<div class="sec nums"><section class="corners panel"><h3 aria-level="2">From enquiry to enrolment</h3><div class="hbars">${S.stages.map((s, i) => `<div><span>${s === "New" ? "Enquired" : s}</span><b><i style="width:${(reach[i] / Math.max(1, n)) * 100}%"></i></b><em>${reach[i]}</em></div>`).join("")}</div><p class="fine">${n ? Math.round((reach.at(-1) / n) * 100) : 0}% of enquiries have enrolled. ${lost.length} ${lost.length === 1 ? "is" : "are"} not joining.</p>${whys.length ? `<h3 class="trap">Why students are lost</h3><div class="hbars wide1">${whys.map(([r, k]) => `<div><span>${esc(r)}</span><b><i class="dim" style="width:${(k / whys[0][1]) * 100}%"></i></b><em>${k}</em></div>`).join("")}</div>` : ""}</section>
    <section class="corners panel"><h3 aria-level="2">Messages and calls by channel</h3><div class="hbars">${chans.map(([c, k]) => `<div><span>${CH[c]}</span><b><i style="width:${(k / max) * 100}%"></i></b><em>${k}</em></div>`).join("")}</div></section>
    <section class="corners panel wide"><h3 aria-level="2">Where students come from</h3><div id="pins"></div></section>
    <section class="corners panel wide"><h3 aria-level="2">Hosting bill today: ₹0</h3><p>How much of the free daily allowance this office has used. The free plan stops at the limit; it never sends a bill.</p><div class="hbars meter">${[["Requests", S.use.req, 1e5], ["Database reads", S.use.read, 5e6], ["Database writes", S.use.written, 1e5], ...(S.ai ? [["AI summaries", S.use.ai || 0, 1e4]] : [])].map(([k, v, m]) => `<div><span>${k}</span><b><i style="width:${Math.max(0.4, (v / m) * 100)}%"></i></b><em>${((v / m) * 100).toFixed(2)}%</em></div>`).join("")}</div></section>
    <section class="corners panel wide"><h3 aria-level="2">Counsellors</h3><div class="table"><table><thead><tr><th>Name</th><th>Students</th><th>Applied</th><th>Enrolled</th><th>Late follow-ups</th></tr></thead><tbody>${cs.map((c) => { const m = S.leads.filter((l) => l.owner === c.id), late = m.filter((l) => l.due && l.due < Date.now()).length; return `<tr><td>${esc(c.name)}</td><td>${m.length}</td><td>${m.filter((l) => l.stage === "Applied").length}</td><td>${m.filter((l) => l.stage === "Enrolled").length}</td><td class="${late ? "late" : ""}">${late}</td></tr>`; }).join("")}</tbody></table></div></section>${B.numberExtras(S, st)}</div>`;
  pins($("#pins"), S.leads, S.staff); B.money($("#money"), seats);
  if (fresh) { enter($$(".sec>section"), { y: 26, step: 90, duration: 560 }); grow($$(".hbars i")); }
}

// ---------- small windows ----------
function walkin() {
  const sel = (n, o) => `<select name="${n}">${o.map((x) => `<option>${x}</option>`).join("")}</select>`;
  modal(`<h2>Add a walk-in</h2><form class="form"><label>Name<input name="name" required maxlength="60" autocomplete="off"></label><label>Phone<input name="phone" required inputmode="tel" autocomplete="off" placeholder="10 digits"></label><div class="two"><label>Course${sel("course", S.courses)}</label><label>Language${sel("lang", S.langs)}</label></div><label>What do they want to know?<input name="note" maxlength="300"></label><label class="tick"><input type="checkbox" name="consent" required><span>The student agreed to be contacted about admission.</span></label><p class="fine">The number is encrypted and masked as soon as you save it.</p><button class="btn dark wide">Save walk-in</button><p class="err" role="alert"></p></form>`, (d, close) => {
    $("form", d).onsubmit = async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); try { const r = await A.api("POST", "/walkin", { ...f, consent: f.consent === "on" }); close(); r.stop ? toast(`${r.name} had asked for no contact. Messages and calls stay off until they write to us.`, "look") : toast(r.fresh ? `${r.name} is with ${r.owner || "the team"}` : `${r.name} was already here. Added to the same timeline.`); } catch (x) { x.gate ? (close(), trouble(x)) : ($(".err", d).textContent = x.message); } };
  });
}
function simulator() {
  const link = `${location.origin}/e/${A.office}`, q = qrcode(0, "M"); q.addData(link); q.make();
  const l = open && lead(open);
  modal(`<h2>Bring in a message</h2><p>Scan this with a phone and send a real enquiry. It lands here within a second.</p><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div><p class="center"><a class="link" href="${link}" target="_blank" rel="noopener">Open the enquiry page</a></p>
    <h3>Or simulate a provider</h3><p>Sends the same data WhatsApp or a phone company would, through the same gateway${l ? `, from ${esc(l.name)}` : ""}.</p><div class="row chips">${["whatsapp", "sms", "email", "call", "video"].map((c) => `<button data-sim="${c}">${icon(c)}${CH[c]}</button>`).join("")}</div>`, (d, close) => { // the box closes, so the message can be seen arriving behind it
    $$("[data-sim]", d).forEach((b) => (b.onclick = async () => { b.disabled = true; try { const r = await A.api("POST", "/simulate", { channel: b.dataset.sim, lead: open }); close(); toast(`${CH[b.dataset.sim]} from ${r.name}`); } catch (e) { b.disabled = false; trouble(e); } }));
  });
}
function profile() {
  modal(`<h2>${esc(S.me.name)}</h2><p>${ROLE[S.me.role]}, on ${esc(S.me.device)}</p><p class="fine">Your name, this computer and the time are printed faintly over every screen, so a photo can be traced.</p><div class="stack"><a class="btn line wide" href="/stage/${A.office}">Show counsellor and manager side by side</a>${manager() ? "" : `<button class="btn line wide" id="around">Show me around</button>`}<button class="btn line wide" id="mypin">Change my PIN</button><button class="btn line wide" id="snd">${muted() ? "Turn sound on" : "Turn sound off"}</button><button class="btn line wide" id="big">${document.documentElement.hasAttribute("data-big") ? "Normal text" : "Bigger text"}</button><button class="btn line wide" id="still">${document.documentElement.hasAttribute("data-still") ? "Turn animations on" : "Turn animations off"}</button><button class="btn line wide" id="keys">Keyboard shortcuts</button><button class="btn dark wide" id="bye">Sign out</button></div>`, (d, close) => {
    if (!manager()) $("#around", d).onclick = () => { close(); tab = "students"; view(); tour(); };
    $("#mypin", d).onclick = () => { close(); myPin(); };
    const flip1 = (k, attr, off, on) => (e) => { const set = !document.documentElement.hasAttribute(attr); try { localStorage.setItem(k, set ? "1" : "0"); } catch {} dispatchEvent(new Event("comfort")); e.target.textContent = set ? on : off; };
    $("#big", d).onclick = flip1("big", "data-big", "Bigger text", "Normal text");
    $("#still", d).onclick = flip1("still", "data-still", "Turn animations off", "Turn animations on");
    $("#keys", d).onclick = () => { close(); help(); };
    $("#snd", d).onclick = (e) => { mute(!muted()); e.target.textContent = muted() ? "Turn sound on" : "Turn sound off"; };
    $("#bye", d).onclick = async () => { close(); await bye(); };
  });
}

// ---------- jump to anything, hide everything ----------
function jump() {
  const actions = [["Walk-in", walkin], ["Keyboard shortcuts", help], ["Hide the screen", hide], ["My profile and sign out", profile], ...TABS[S.me.role].map(([k, n]) => [`Go to ${n}`, () => { tab = k; view(); }])];
  palette([...S.leads.map((l) => ({ name: l.name, note: `${l.roll}, ${l.course}, ${l.stage}`, find: `${l.name} ${l.roll} ${l.course} ${l.city} ${l.stage}`, run: () => pick(l.id) })), ...actions.map(([n, run]) => ({ name: n, note: "Action", find: n, run }))].sort((a, b) => (a.note === "Action") - (b.note === "Action")));
}
// A visitor at the desk: everything goes out of sight until the owner presses the button.
function hide() {
  if ($(".hidden-screen")) return;
  const el = document.createElement("div"); el.className = "hidden-screen"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Screen hidden");
  el.innerHTML = `<div>${icon("lock")}<h1>Hidden</h1><button class="btn main">Show my screen</button></div>`;
  document.body.append(el); $("#app").inert = true; document.body.classList.add("veiled");
  $("button", el).onclick = () => { el.remove(); $("#app").inert = false; document.body.classList.remove("veiled"); };
  $("button", el).focus();
}

// ---------- the heist ----------
let locking = false;
async function lockScreen(reason) {
  if (locking || $(".locked")) return;
  locking = true;
  dropCall(); pending?.drop(); pending = null; $(".hidden-screen")?.remove(); document.body.classList.remove("veiled"); $$("dialog").forEach((d) => { d.close(); d.remove(); });
  controller?.abort();
  $("#app").inert = true; await dissolve($("#app"));
  unsign(); $("#app").innerHTML = ""; $("#app").inert = false; // student data is removed from the page, not just covered
  document.body.classList.add("shut"); sound("slam");
  locking = false;
  const el = document.createElement("div");
  el.className = "locked"; el.setAttribute("role", "alertdialog"); el.setAttribute("aria-label", "Screen locked");
  el.innerHTML = `<section><span class="padlock">${icon("lock")}</span><h1>Locked</h1><p>${esc(reason.replace(/\.$/, ""))}.</p><p class="fine">${/^The office/.test(reason) ? "Your manager locked every screen. Yours opens again by itself." : /^Your manager/.test(reason) ? "Please talk to them. This screen opens again when they unlock it." : `Nothing left the server. Your manager has your name, this device and the time: ${clockS(Date.now())}.`}</p><button class="link" id="sw">Sign in as someone else</button></section>`;
  document.body.append(el);
  if (!line) connect();
  $("#sw").onclick = () => { el.remove(); document.body.classList.remove("shut"); leave(); };
}
function alarm(row) {
  alarmOff();
  const el = document.createElement("div");
  el.className = "alarm"; el.setAttribute("role", "alert");
  const who = S.staff.find((s) => s.name === row.who && s.role !== "manager");
  el.innerHTML = `<section class="corners"><p class="a-time">${clockS(row.ts)}</p><h1>${esc(row.who)}</h1><p class="a-what">${esc(row.action)}</p><p>${[row.on, row.detail, row.device].filter(Boolean).map(esc).join(". ")}</p><p class="a-next"><b>Lost:</b> nothing left the server. <b>Next:</b> ${who ? `talk to ${esc(who.name.split(" ")[0])}, then unlock them under People.` : "check Devices, and approve nothing you do not know."}</p><button class="btn main" id="ack">Got it</button></section>`;
  document.body.append(el); sound("alarm");
  if (!calm && navigator.userActivation?.hasBeenActive) navigator.vibrate?.([80, 60, 80]); // browsers refuse it before the first tap
  $("#ack").onclick = alarmOff; $("#ack").focus({ preventScroll: true });
}
const alarmOff = () => { $(".alarm")?.remove(); sound("hush"); };

function guard() {
  controller?.abort(); controller = new AbortController();
  const o = { signal: controller.signal, capture: true };
  const tell = (kind) => act(() => A.api("POST", "/incident", { kind, where: tab === "students" && open ? open : tab }));
  // Someone who walks away is signed out. Any EduCRM window on this computer counts as being here.
  const active = () => { try { const n = Date.now(); if (n - (localStorage.getItem("educrm:here") || 0) > 5000) localStorage.setItem("educrm:here", n); } catch {} };
  sign(S.me, () => { toast("Your name stays on this screen. Your manager was told.", "bad"); tell("mark"); });
  active(); for (const t of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) document.addEventListener(t, active, { ...o, passive: true });
  let warned = false;
  if (!embedded) {
    let soonAway;
    addEventListener("blur", () => { soonAway = setTimeout(() => !$(".callbox") && !document.hasFocus() && document.body.classList.add("away"), 700); }, o);
    addEventListener("focus", () => { clearTimeout(soonAway); document.body.classList.remove("away"); }, o);
    o.signal.addEventListener("abort", () => { clearTimeout(soonAway); document.body.classList.remove("away"); });
  }
  const watch = setInterval(async () => {
    if (o.signal.aborted) return clearInterval(watch);
    const gone = Date.now() - (Number(localStorage.getItem("educrm:here")) || Date.now());
    if (gone < IDLE) { if (gone > IDLE - 60e3 && !warned) { warned = true; toast("You will be signed out in a minute. Move the mouse to stay.", "look"); } else if (gone < 30e3) warned = false; return; }
    clearInterval(watch); await bye({ idle: true }); toast("Signed out because nobody was here for 15 minutes.");
  }, 20e3);
  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (c && k === "p") { e.preventDefault(); tell("print"); }
    else if (c && k === "s") { e.preventDefault(); tell("save"); }
  }, o);
  document.addEventListener("keyup", (e) => { if (e.key === "PrintScreen") tell("screenshot"); }, o);
  let esc1 = 0;
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!$("dialog[open]") && !$(".locked")) jump(); return; }
    if (e.key === "Escape" && !$("dialog[open]")) { if (Date.now() - esc1 < 600) hide(); esc1 = Date.now(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || $("dialog[open]") || $(".locked") || $(".hidden-screen") || e.target.closest?.("input,textarea,select")) return;
    const k = e.key.toLowerCase(), go = (fn) => { e.preventDefault(); fn(); };
    if (k === "?") go(help);
    else if (tab !== "students") return;
    else if (k === "/") go(() => $("#q")?.focus());
    else if (k === "j" || k === "k") go(() => { const q = queue(), i = q.findIndex((l) => l.id === open); const n = q[i < 0 ? 0 : Math.min(q.length - 1, Math.max(0, i + (k === "j" ? 1 : -1)))]; if (n && n.id !== open) pick(n.id); });
    else if (k === "r") go(() => $("#text")?.focus());
    else if (k === "n") go(() => { const r = $('[name=ch][value="note"]'); if (r) { r.click(); $("#text").focus(); } });
    else if (k === "c") go(() => open && !$("#call")?.disabled && ring("call"));
  }, o);
  const typed = (e) => e.target.closest?.("input,textarea");
  for (const t of ["copy", "cut"]) document.addEventListener(t, (e) => { if (!typed(e)) { e.preventDefault(); toast("Copying is blocked and recorded.", "bad"); tell("copy"); } }, o);
  document.addEventListener("contextmenu", (e) => { if (!typed(e)) e.preventDefault(); }, o);
  document.addEventListener("dragstart", (e) => { if (!e.target.closest?.(".card")) e.preventDefault(); }, o);
}
