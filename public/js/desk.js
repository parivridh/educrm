// The staff app: the menu and the line to the server around every page. Each page is a file of its own.
import { helpers, tour } from "./learn.js";
import { $, $$, esc, icon, CH, clock, clockS, day, toast, modal, burst, calm } from "./ui.js";
import { sash, sashes, folded } from "./sash.js";
import { dissolve } from "./anim.js";
import * as A from "./api.js";
import { sound, muted, mute } from "./sound.js";
import { onSignal, dropCall } from "./call.js";
import { confetti } from "./road.js";
import { drilling } from "./drill.js";
import { bringIn, myPin } from "./manage.js";
import { linkApp } from "./shield.js";
import { sign, unsign, remember, forged } from "./watch.js";
import { help, palette } from "./counsel.js";
import { isLate, dueToday, nextDay } from "./insights.js";
import { turn, glideTo } from "./lively.js";
import * as tools from "./tools.js";
import * as nudges from "./nudge.js";
import * as queueing from "./queue.js";
import { trail } from "./trail.js";
import { avatar, drawHome } from "./today.js";
import { drawTable, show as tableShows } from "./table.js";
import { drawCalendar } from "./calendar.js";
import { drawPipeline, only as pipelineOf } from "./pipeline.js";
import { ask } from "./ask.js";
import { approve } from "./writer.js";
import { drawReports, open as reportOn, start as freshReports } from "./reports.js";
import * as inbox from "./inbox.js";
import * as desk from "./frontdesk.js";
import { drawFees } from "./fees.js";
import { again } from "./guide.js";
import * as channels from "./channels.js";
import { side, wire, drawSide } from "./side.js";
import { scene } from "./scenes.js";
import * as secure from "./secure.js";
import * as B from "./boss.js";
sashes();

const ROLE = { counsellor: "Counsellor", lead: "Team lead", manager: "Manager" };
// Name, picture, and one plain sentence under the title of the page.
const PAGES = {
  home: ["Home", "home", ""], inbox: ["Inbox", "inbox", "Everyone you talk to, the longest wait first."], students: ["Students", "people", "Every student in one list. Press a name to open it."],
  calendar: ["Calendar", "calendar", "The follow-ups you promised, day by day."], pipeline: ["Pipeline", "pipeline", "How close each student is to joining. Drag a card to move it."],
  channels: ["Channels", "hub", "Every call, message and visit, through one gateway into one timeline."],
  fees: ["Fees", "file", "Students who have applied or joined, and whether their fee has come in."],
  tools: ["Tools", "check", "Your to-do list, who to call, fee plans, seats left, targets, the day report and notices."],
  reports: ["Reports", "chart", "How admissions are going."], security: ["Security", "shield", "Who can get in, and everything anyone has done."],
};
const MENU = { counsellor: ["home", "inbox", "students", "calendar", "pipeline", "tools"], lead: ["home", "inbox", "students", "calendar", "pipeline", "tools", "channels", "reports"], manager: ["home", "inbox", "students", "calendar", "pipeline", "tools", "fees", "channels", "reports", "security"] };
let S, tab, line, leave, controller, rawLeave, greeted, drawing;
const manager = () => S.me.role === "manager", embedded = window.top !== window; // the guided tour shows this page in a frame
const lead = (id) => S.leads.find((l) => l.id === id), staffName = (id) => S.staff.find((s) => s.id === id)?.name || "Nobody";

// What every page may use.
const app = {
  get S() { return S; }, been: () => { been(); beside(); }, tab: () => tab, open: () => lead(inbox.current()), line: () => line, embedded, lead, staffName, merge: (l) => merge(l), act: (...a) => act(...a), trouble: (e) => trouble(e), soon: () => soon(), redraw: () => paint(),
  go, title, sure, moveTo, tomorrow: (id) => act(() => A.api("POST", `/lead/${id}/due`, { due: nextDay(new Date().setHours(11, 0, 0, 0)) }), "Follow-up set for tomorrow, 11 am"), takeAll: () => act(() => A.api("POST", "/export")), askNumber: desk.askNumber, approve: (list) => approve(app, list, inbox.freeFor), via: inbox.freeFor, sent: (id) => inbox.answered(id), pick: (id, focus, order) => inbox.pick(id, focus, order), ring: (ch) => inbox.ring(ch), write: (id, text) => inbox.write(id, text),
};
inbox.setup(app); desk.setup(app); queueing.setup(app);

export async function start(onLeave) {
  B.forget(); secure.start(); tools.forget(); freshReports(); channels.forget(); inbox.forget(); nudges.forget(); pipelineOf({});
  $("#app").innerHTML = `<div class="skel" role="status" aria-label="Loading"><i></i><i></i><i></i></div>`;
  rawLeave = onLeave;
  leave = () => { inbox.forget(); line?.stop(); line = null; controller?.abort(); unsign(); dropCall(); alarmOff(); onLeave(); };
  S = null; greeted = false; tab = "";
  try { S = await A.api("GET", "/state"); }
  catch (e) { if (e.gate === "locked") return lockScreen(e.message); throw e; }
  const at = kept(); tab = MENU[S.me.role].includes(at) ? at : MENU[S.me.role][0]; frame(); steps(); guard(); seals(); connect();
}
// While locked, a ticket is refused, so a line that opens again means the manager has unlocked us.
function connect() {
  line?.stop();
  line = A.live("staff", async () => (await A.api("POST", "/ticket")).ticket, hear, (up, e) => { $("#net")?.classList.toggle("down", !up); cut(!up && !e); if (up && $(".locked")) unlocked(); if (e) trouble(e); });
}
// A short break is not worth a word. After three seconds the screen says that the line is down, and that nothing typed is lost.
let gone;
function cut(down) {
  clearTimeout(gone); const el = $("#offl"); if (!el) return;
  if (!down) { if (!el.hidden) toast("Connected again."); el.hidden = true; return; }
  gone = setTimeout(() => (el.hidden = false), navigator.onLine ? 3000 : 0);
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
  state(m) { const was = lead(inbox.current())?.touched; S = m.s; secure.rewind(); seals(); soon(); inbox.heard(m, greeted ? NaN : was); greeted = true; },
  lead(m) { const old = lead(m.lead.id); merge(m.lead); channels.heard(m); soon(); inbox.heard(m, old); },
  edits(m) { S.edits = m.n; if (m.by) toast(`${m.by.split(" ")[0]} changed a student’s ${m.what}`, "look", ["Check it", () => go("security", { part: "changes" })]); soon(); },
  notice(m) { sound("arrive"); toast(`${m.by.split(" ")[0]}: ${m.text}`, "look", ["Open the board", () => go("tools", { part: "board" })]); tools.stale(); },
  day(m) { toast(`${m.by.split(" ")[0]} handed in the day report`, "look", ["Read it", () => go("tools", { part: "day" })]); tools.stale(); },
  nudge(m) { nudges.heard(app, m.n); },
  seats(m) { S.seats = m.seats; S.left = m.left; soon(); },
  replies(m) { S.saved = m.saved; soon(); },
  refused(m) { channels.heard(m); if (tab === "channels") soon(); },
  seen(m) { inbox.heard(m); },
  leads(m) { const map = new Map(S.leads.map((l) => [l.id, l])); for (const l of m.leads) map.set(l.id, l); S.leads = [...map.values()]; soon(); inbox.heard(m); },
  gone(m) { S.leads = S.leads.filter((l) => l.id !== m.id); inbox.heard(m); soon(); },
  fresh(m) { if (m.source === "walkin" && desk.busy()) return; sound("arrive"); toast(`${m.name} just enquired${m.owner ? `, assigned to ${m.owner.split(" ")[0]}` : ""}`, "good"); },
  moved(m) { sound("arrive"); toast(`${m.by.split(" ")[0]} gave you ${m.name}`, "good"); },
  staff(m) { const u = S.staff.find((s) => s.id === m.u.id); u ? Object.assign(u, m.u) : S.staff.push(m.u); soon(); },
  left(m) { S.staff = S.staff.filter((s) => s.id !== m.id); soon(); },
  on(m) { Object.assign(S.staff.find((s) => s.id === m.id) || {}, { online: m.online }); soon(); },
  devices(m) { S.devices = m.devices; soon(); },
  trap(m) { S.trap = m.trap; soon(); },
  audit(m) {
    if (m.row.prev !== S.audit[0].hash) S.forged ||= S.audit[0].seq; // every entry is sealed with the one before it
    const keep = secure.paging() ? undefined : 400; // with older pages below it, the list must not lose its end
    S.audit = [m.row, ...S.audit].slice(0, keep); if (m.row.level !== "info") S.alerts = [m.row, ...S.alerts].slice(0, keep);
    S.auditTotal = m.row.seq; S.blocked = m.blocked; S.use = m.use; if (S.forged === 0) remember(m.row);
    if (m.alert && !(drilling() && m.row.who === S.me.name)) alarm(m.row); else if (m.row.action === secure.SNOOP) { sound("arrive"); toast(`Worth a look: ${m.row.who.split(" ")[0]} is opening many students`, "look"); }
    soon();
  },
  locked(m) { lockScreen(m.reason); },
  unlocked,
  out() { toast("You were signed out. Please sign in again."); leave(); },
  enrolled(m) { burst(); sound("win"); toast(`${m.name} enrolled in ${m.course}`, "good"); },
  type(m) { inbox.heard(m); },
  peek(m) { inbox.heard(m); },
  typed(m) { desk.heard(m); },
  rtc(m) { onSignal(m.id, m.data); },
};
const hear = (m) => S && Object.hasOwn(ON, m.t) && ON[m.t](m);

// ---------- the menu, the title and the page ----------
function frame() {
  const item = (id, pic, text, tip = text) => `<button class="nav-item" ${id} title="${tip}">${icon(pic)}<span>${text}</span><em></em></button>`;
  $("#app").innerHTML = `<div class="app"><aside class="nav" aria-label="Menu"><a class="nav-brand" href="/" target="_top" title="Back to the home page"><img src="/icon.svg" alt="" width="26" height="26"><span>EduCRM</span></a>
      <nav aria-label="Pages">${side(S.me.role, MENU[S.me.role], (k) => item(`data-tab="${k}"`, PAGES[k][1], PAGES[k][0]))}</nav>
      <div class="nav-more">${S.demo ? `<h2>Try the demo</h2>${S.me.role === "counsellor" ? item('id="sim"', "hub", "Test", "Test channels") : ""}${item('id="five"', "play", "Guide", "Five things to try")}` : ""}</div>
      <div class="nav-foot"><button class="me" id="who" title="Your settings">${avatar(S.me.name)}<span><b>${esc(S.me.name)}</b><em><i id="net" title="Live connection"></i>${ROLE[S.me.role]}</em></span></button></div></aside>${sash("nav")}
    <div class="page"><header class="top">${embedded ? "" : `<span class="top-go"><button type="button" id="goback" title="Back" aria-label="Back" disabled>${icon("left")}</button><button type="button" id="goon" title="Forward" aria-label="Forward" hidden>${icon("arrow")}</button></span>`}<button class="top-fold" data-fold="nav" aria-label="Menu" aria-expanded="${!folded("nav")}" title="Make the menu smaller or bigger">${icon("panel")}</button><button type="button" class="wkb" id="ws" title="Your settings"><img src="/icon.svg" alt="" width="20" height="20"><b>Admissions</b>${icon("down1")}</button><div class="top-t"><h1 id="ttl"></h1><p id="sub"></p></div><div class="al1" id="al1" hidden></div><button class="top-find" id="seek" aria-label="Find a student, Ctrl K">${icon("search")}<span>Find a student</span><kbd>Ctrl K</kbd></button>${S.me.role === "counsellor" ? "" : `<button class="btn line" id="imp" title="Import a list">${icon("up")}<span>Import a list</span></button>`}<button class="btn main" id="walk" title="Add a student">${icon("plus")}<span>Add student</span></button><button type="button" class="top-me" id="who2" title="${esc(S.me.name)}, ${ROLE[S.me.role]}. Your settings">${avatar(S.me.name)}<span class="sr">Your settings</span></button></header>
      <p class="offl" id="offl" role="status" hidden>${icon("alert")}<span><b>No connection.</b> Keep typing, your words stay here. This screen reconnects by itself.</span></p>
      <section class="ndg" id="ndg" aria-live="polite" hidden></section>
      <main id="view" tabindex="0"></main></div></div>`;
  helpers($("#view"));
  // Asked for on the front page: show this person around, once.
  const q = new URLSearchParams(location.search);
  if (q.has("learn")) { q.delete("learn"); history.replaceState(null, "", location.pathname + (q.size ? "?" + q : "")); setTimeout(tour, 900); }
  $$("[data-tab]").forEach((b) => (b.onclick = () => go(b.dataset.tab, b.dataset.tab === "students" ? { view: "All students" } : {}))); wire(app, A.office);
  const on = (id, fn) => { const b = $("#" + id); if (b) b.onclick = fn; };
  on("imp", () => bringIn(S, trouble)); on("walk", desk.addStudent); on("sim", () => go("channels")); on("five", () => { again(); go("home"); }); on("who", profile); on("who2", profile); on("ws", profile); on("seek", jump);
  view();
}
// Opens a page. The second part says what to show on it, such as { view: "Overdue" } or { part: "log" }.
function go(to, how = {}) {
  if (to === "students") tableShows(how);
  if (to === "pipeline") pipelineOf(how.part ? { pick: how.part } : how);
  if (to === "reports" && how.part) reportOn(how.part);
  if (to === "security" && how.part) secure.open(how.part, how.lead);
  if (to === "channels") channels.open(how.part || "live");
  if (to === "tools") tools.open(how.part);
  if (to === "inbox" && how.part) inbox.shelve(how.part);
  quiet++; tab = to; view(); quiet--; been(how); try { sessionStorage.setItem(PLACE(), to); } catch {}
}
// ---------- back and forward ----------
let way = null, quiet = 0;
// What is on the screen now, in the few words needed to open it again.
function spot(how = {}) {
  const part = ["reports", "security", "channels"].includes(tab) && $("#view .lt [data-part][aria-current=page]")?.dataset.part;
  return { tab, ...(tab === "inbox" ? { lead: inbox.current() || "" } : inbox.card() && { card: inbox.card() }), ...(part && { part }), ...(["students", "pipeline"].includes(tab) && Object.keys(how).length && { how }) };
}
function been(how) { if (!way || quiet) return; way.visit(spot(how)); arrows(); }
function arrows() { const b = $("#goback"), f = $("#goon"); if (!b || !way) return; b.disabled = !way.back; f.hidden = !way.forward; }
function reopen(p) {
  quiet++; $$("dialog").forEach((d) => { d.close(); d.remove(); });
  // Only the student card came or went: the page under it stays as it is.
  if (p.tab === tab && tab !== "inbox" && (p.card || inbox.card())) { p.card && lead(p.card) ? inbox.pick(p.card) : inbox.shut(); quiet--; return arrows(); }
  if (!MENU[S.me.role].includes(p.tab)) go(MENU[S.me.role][0]);
  else if (p.tab === "inbox" && lead(p.lead)) { if (tab !== "inbox") go("inbox"); inbox.pick(p.lead); }
  else if (p.tab === "inbox") { go("inbox"); if (!p.lead) inbox.list(); }
  else { go(p.tab, { ...p.how, ...(p.part && { part: p.part }) }); if (p.card && lead(p.card)) inbox.pick(p.card); }
  quiet--; arrows();
}
function steps() {
  if (embedded) return;
  way = trail(history, `${A.office}:${S.me.id}`); const p = way.begin(spot()); if (p && p.tab === tab) reopen(p); arrows();
  $("#goback").onclick = () => history.back(); $("#goon").onclick = () => history.forward();
  $("#view").addEventListener("click", (e) => { if (e.target.closest(".lt [data-part]")) setTimeout(been); });
}
addEventListener("popstate", () => { if (S && way?.place && $("#view")) reopen(way.place); });
// After a reload everybody is back on the page they were on, in this browser tab only.
const PLACE = () => `educrm:at:${A.office}:${S.me.id}`, kept = () => { try { return sessionStorage.getItem(PLACE()); } catch { return ""; } };
function title(name, sub) { const t = $("#ttl"), s = $("#sub"); if (t && t.textContent !== name) t.textContent = name; if (s && s.textContent !== sub) s.textContent = s.title = sub; }
function view() {
  inbox.shut(); inbox.tall(false); const v = $("#view"), all = $$(".nav [data-tab]"), old1 = all.find((b) => b.getAttribute("aria-current") === "page"); all.forEach((b) => b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false"));
  v.className = "pg-" + tab; v.onclick = null; v.innerHTML = ""; v.scrollTop = 0;
  if (tab !== "home") title(PAGES[tab][0], PAGES[tab][2]);
  // One filled button to a page: on Home and in the Inbox that is Reply or Send.
  const add = $("#walk"), old = $("#imp"); add.hidden = ["fees", "reports", "security", "tools"].includes(tab); add.classList.toggle("line", ["home", "inbox", "channels"].includes(tab)); add.classList.toggle("main", !add.classList.contains("line")); if (old) old.hidden = tab !== "students";
  paint(true); scene(app, tab);
  if (old1) { const way = Math.sign(all.findIndex((b) => b.dataset.tab === tab) - all.indexOf(old1)); if (way) turn(v, way); glideTo($(".nav nav"), old1); }
}
const beside = () => S && drawSide(app, tab, tab === "inbox" ? inbox.current() : inbox.card());
function paint(first = false) {
  const v = $("#view"); if (!S || !v) return;
  counts(); nudges.draw(app);
  ({ tools: () => tools.drawTools(v, S, app, first), fees: () => drawFees(v, S, app), channels: () => channels.drawChannels(v, S, app, first), home: () => drawHome(v, S, app, first), inbox: () => inbox.drawInbox(v, first), students: () => drawTable(v, S, app), calendar: () => drawCalendar(v, S, app), pipeline: () => drawPipeline(v, S, app, first), reports: () => drawReports(v, S, app, first), security: () => secure.drawSecurity(v, S, app, first) })[tab]();
  if (tab !== "inbox" && inbox.card()) inbox.drawInbox(); // the card lying over the page
  beside();
}
// The numbers beside the menu: who is waiting, what is due, and who is at the door.
function counts() {
  const live = S.leads.filter((l) => l.stage !== "Enrolled" && l.stage !== S.lost), n = { inbox: live.filter((l) => l.wait).length, calendar: live.filter((l) => !l.stop && (isLate(l) || dueToday(l))).length };
  document.title = `${n.inbox ? `(${n.inbox}) ` : ""}EduCRM, ${S.me.name}`; // the number shows on the browser tab too
  alert1(live);
  if (manager()) n.security = S.devices.filter((d) => d.status === "pending").length + S.staff.filter((s) => s.locked).length;
  $$("[data-tab]").forEach((b) => { const e = $("em", b), k = b.dataset.tab; e.textContent = n[k] || ""; e.className = k === "security" ? "alert" : ""; });
}

// The one line at the top that never waits for somebody to look: who has waited too long. It can be put away until the number grows.
let shushed = 0;
function alert1(live) {
  const el = $("#al1"); if (!el) return;
  const late = live.filter((l) => l.wait && Date.now() - l.wait > 36e5), n = late.length, k = n + tab; if (n < shushed) shushed = n;
  el.hidden = !n || n <= shushed || tab === "home"; if (el.hidden || el.dataset.k === k) return; el.dataset.k = k;
  const mine = S.me.role === "counsellor";
  el.innerHTML = `${icon("alert")}<span><b>${n} waiting</b> over an hour</span><button type="button" data-a="see">${mine ? "Reply now" : "See them"}</button>${mine ? "" : `<button type="button" data-a="nudge">Nudge</button>`}<button type="button" data-a="x" aria-label="Hide this">${icon("close")}</button>`;
  el.onclick = (e) => { const a = e.target.closest("[data-a]")?.dataset.a; if (a === "x") { shushed = n; el.hidden = true; } else if (a === "nudge") nudges.choose(app, late.map((l) => l.id)); else if (a) mine ? inbox.pick([...late].sort((x, y) => x.wait - y.wait)[0].id, true) : go("students", { view: "Waiting" }); };
}

// ---------- small windows ----------
function sure(name, text, yes, fn, done) { modal(`<h2>${name}</h2><p>${text}</p><button class="btn red wide" id="yes">${yes}</button>`, (d, close) => { $("#yes", d).onclick = () => { close(); act(fn, done); }; }); }
function moveTo(id, stage, reason) {
  if (lead(id)?.stage === stage) return;
  if (stage === S.stages.at(-1)) confetti();
  if (stage === S.lost && !reason) return why(id);
  const name = lead(id).name.split(" ")[0];
  act(() => A.api("POST", `/lead/${id}/stage`, { stage, reason })).then((r) => r && toast(stage === S.lost ? `${name} is not joining` : `${name} is now in ${stage}`, "good", ["Undo", () => act(() => A.api("POST", `/lead/${id}/back`, {}))]));
}
function why(id) {
  modal(`<h2>Why is ${esc(lead(id).name.split(" ")[0])} not joining?</h2><p>They leave your list. If they write again, they come straight back.</p><div class="stack">${S.reasons.map((r) => `<button class="btn line wide" data-why="${esc(r)}">${esc(r)}</button>`).join("")}</div>`, (d, close) => $$("[data-why]", d).forEach((b) => (b.onclick = () => { close(); moveTo(id, S.lost, b.dataset.why); })));
}
function profile() {
  const root = document.documentElement, look = root.dataset.theme;
  modal(`<h2>${esc(S.me.name)}</h2><p>${ROLE[S.me.role]}, on ${esc(S.me.device)}</p><div class="set"><h3>Look</h3><div class="stack2"><div class="opts looks" role="group" aria-label="Look">${[["quartz", "Light"], ["night", "Dark"], ["blossom", "Blossom"]].map(([k, n]) => `<button type="button" data-look="${k}" aria-pressed="${k === look}"><i></i>${n}</button>`).join("")}</div><button class="btn line" id="big">${root.hasAttribute("data-big") ? "Normal text" : "Bigger text"}</button><button class="btn line" id="still">${root.hasAttribute("data-still") ? "Animations on" : "Animations off"}</button><button class="btn line" id="snd">${muted() ? "Sound on" : "Sound off"}</button></div>
    <h3>Help</h3><div class="stack2"><button class="btn line" id="around">Show me around</button><button class="btn line" id="keys">Keyboard shortcuts</button>${S.demo && S.me.role === "manager" ? `<a class="btn line" href="/stage/${A.office}">See two screens at once</a>` : ""}</div><h3>Signing in</h3><div class="stack2"><button class="btn line" id="mypin">Change my PIN</button><button class="btn line" id="myapp" ${S.me.app ? "disabled" : ""}>${S.me.app ? "Authenticator app linked" : "Link an authenticator app"}</button></div>${S.me.before ? `<p class="fine">Your last sign-in before this one: ${day(S.me.before.ts)}, ${clock(S.me.before.ts)}, on ${esc(S.me.before.where)}.</p><button class="btn line wide" id="notme">That was not me</button>` : `<p class="fine">This is your first sign-in. Next time you see here when and where the last one was.</p>`}${S.demo ? `<div class="on-phone"><h3>Try the demo</h3><div class="stack2"><button class="btn line" id="sim2">Test channels</button><button class="btn line" id="five2">Five things to try</button></div></div>` : ""}</div><button class="btn line wide" id="bye">Sign out</button><p class="fine">Your name, this computer and the time are printed faintly over every screen, so a photo can be traced.</p>`, (d, close) => {
    const set = (k, attr, off, yes) => (e) => { const now = !root.hasAttribute(attr); try { localStorage.setItem(k, now ? "1" : "0"); } catch {} dispatchEvent(new Event("comfort")); e.target.textContent = now ? yes : off; };
    if ($("#notme", d)) $("#notme", d).onclick = () => { close(); sure("Was that sign-in somebody else?", S.me.role === "manager" ? "Every other login on your name ends now. Then you choose a new PIN." : "Your account locks at once, on every computer, and your manager is told. They give you a new PIN.", "Yes, that was not me", () => A.api("POST", "/notme", {}).then((r) => r.pin && myPin())); };
    $$("[data-look]", d).forEach((b) => (b.onclick = () => { dispatchEvent(new CustomEvent("theme:pick", { detail: b.dataset.look })); $$("[data-look]", d).forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
    $("#big", d).onclick = set("big", "data-big", "Bigger text", "Normal text"); $("#still", d).onclick = set("still", "data-still", "Animations off", "Animations on");
    if ($("#around", d)) $("#around", d).onclick = () => { close(); go("home"); tour(); }; $("#keys", d).onclick = () => { close(); help(); }; if ($("#sim2", d)) { $("#sim2", d).onclick = () => { close(); go("channels"); }; $("#five2", d).onclick = () => { close(); again(); go("home"); }; } $("#mypin", d).onclick = () => { close(); myPin(); }; $("#myapp", d).onclick = () => { close(); linkApp(S); };
    $("#snd", d).onclick = (e) => { mute(!muted()); e.target.textContent = muted() ? "Sound on" : "Sound off"; }; $("#bye", d).onclick = async () => { close(); await bye(); };
  });
}

// ---------- jump to anything, hide everything ----------
function jump() {
  const actions = [["Add a student", desk.addStudent], ...S.files.map((f) => [f.name, () => act(() => A.api("GET", "/file/" + f.id))]), ["Keyboard shortcuts", help], ["Hide the screen", hide], ["My settings and sign out", profile], ...MENU[S.me.role].map((k) => [`Go to ${PAGES[k][0]}`, () => go(k)])];
  palette([...S.leads.map((l) => ({ name: l.name, note: `${l.roll}, ${l.course}, ${l.stage}`, find: `${l.name} ${l.roll} ${l.course} ${l.city || ""} ${l.stage}`, run: () => inbox.pick(l.id) })), ...actions.map(([n, run]) => ({ name: n, note: "Action", find: n, run }))], (q) => { const a = ask(q, S); return a && { ...a, run: () => go("students", { ids: a.ids, name: a.said }) }; });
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
  dropCall(); inbox.drop(); $(".hidden-screen")?.remove(); document.body.classList.remove("veiled"); $$("dialog").forEach((d) => { d.close(); d.remove(); });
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
  const who = S.staff.find((s) => s.name === row.who && s.role !== "manager"), before = S.audit.filter((r) => r.who === row.who && r.ts <= row.ts && r.seq !== row.seq && r.action !== row.action).slice(0, 3);
  el.innerHTML = `<section class="corners"><p class="a-time">${clockS(row.ts)}</p><h1>${esc(row.who)}</h1><p class="a-what">${esc(row.action)}</p><p>${[row.on, row.detail, row.device].filter(Boolean).map(esc).join(". ")}</p>${before.length ? `<ul class="a-before" aria-label="Just before"><li><b>Just before</b></li>${before.map((r) => `<li><time>${clock(r.ts)}</time>${esc(r.action)}${r.on ? `, ${esc(r.on)}` : ""}</li>`).join("")}</ul>` : ""}<p class="a-next"><b>Lost:</b> nothing left the server. <b>Next:</b> ${who ? `talk to ${esc(who.name.split(" ")[0])}, then unlock them on your Home page.` : "open Security, and approve nothing you do not know."}</p><button class="btn main" id="ack">Got it</button></section>`;
  document.body.append(el); sound("alarm");
  if (!calm && navigator.userActivation?.hasBeenActive) navigator.vibrate?.([80, 60, 80]); // browsers refuse it before the first tap
  $("#ack").onclick = alarmOff; $("#ack").focus({ preventScroll: true });
}
const alarmOff = () => { $(".alarm")?.remove(); sound("hush"); };

function guard() {
  controller?.abort(); controller = new AbortController();
  const o = { signal: controller.signal, capture: true };
  const tell = (kind) => act(() => A.api("POST", "/incident", { kind, where: ((tab === "inbox" || inbox.card()) && inbox.current()) || tab }));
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
    const most = S.away * 60e3; // the manager chooses how long
    if (gone < most) { if (gone > most - 60e3 && !warned) { warned = true; toast("You will be signed out in a minute. Move the mouse to stay.", "look"); } else if (gone < 30e3) warned = false; return; }
    clearInterval(watch); await bye({ idle: true }); toast(`Signed out because nobody was here for ${S.away} minutes.`);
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
    if (e.key === "Escape" && !$("dialog[open]") && !$(".callbox") && inbox.card()) { inbox.shut(); return been(); }
    if (e.key === "Escape" && !$("dialog[open]")) { if (Date.now() - esc1 < 600) hide(); esc1 = Date.now(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || $("dialog[open]") || $(".locked") || $(".hidden-screen") || e.target.closest?.("input,textarea,select")) return;
    const k = e.key.toLowerCase();
    if (k === "?" || k === "/") { e.preventDefault(); k === "?" ? help() : jump(); }
    else if ((tab === "inbox" || inbox.card()) && inbox.key(k)) e.preventDefault();
  }, o);
  const typed = (e) => e.target.closest?.("input,textarea");
  for (const t of ["copy", "cut"]) document.addEventListener(t, (e) => { if (!typed(e)) { e.preventDefault(); toast("Copying is blocked and recorded.", "bad"); tell("copy"); } }, o);
  document.addEventListener("contextmenu", (e) => { if (!typed(e)) e.preventDefault(); }, o);
  document.addEventListener("dragstart", (e) => { if (!e.target.closest?.(".pl-card")) e.preventDefault(); }, o);
}
