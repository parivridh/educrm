// The staff app: the menu and the line to the server around every page. Each page is a file of its own.
import { helpers, tour } from "./learn.js";
import { $, $$, esc, icon, CH, clockS, toast, modal, burst, calm } from "./ui.js";
import { dissolve } from "./anim.js";
import * as A from "./api.js";
import { sound, muted, mute } from "./sound.js";
import { onSignal, dropCall } from "./call.js";
import { confetti } from "./road.js";
import { drilling, drill } from "./drill.js";
import { bringIn, myPin } from "./manage.js";
import { sign, unsign, remember, forged } from "./watch.js";
import { help, palette } from "./counsel.js";
import { isLate, dueToday } from "./insights.js";
import { avatar, drawHome } from "./today.js";
import { drawTable, show as tableShows } from "./table.js";
import { drawCalendar } from "./calendar.js";
import { drawPipeline, only as pipelineOf } from "./pipeline.js";
import { drawReports, start as freshReports } from "./reports.js";
import * as inbox from "./inbox.js";
import * as secure from "./secure.js";
import * as B from "./boss.js";
import qrcode from "./qrcode.mjs";

const ROLE = { counsellor: "Counsellor", lead: "Team lead", manager: "Manager" }, IDLE = 15 * 60e3; // minutes away before signing out
// Name, picture, and one plain sentence under the title of the page.
const PAGES = {
  home: ["Home", "home", ""], inbox: ["Inbox", "inbox", "Everyone you talk to, the longest wait first."], students: ["Students", "people", "Every student in one list. Press a name to open it."],
  calendar: ["Calendar", "calendar", "The follow-ups you promised, day by day."], pipeline: ["Pipeline", "pipeline", "How close each student is to joining. Drag a card to move it."],
  reports: ["Reports", "chart", "How admissions are going."], security: ["Security", "shield", "Who can get in, and everything anyone has done."],
};
const MENU = { counsellor: ["home", "inbox", "students", "calendar", "pipeline"], lead: ["home", "inbox", "students", "calendar", "pipeline", "reports"], manager: ["home", "inbox", "students", "calendar", "pipeline", "reports", "security"] };
let S, tab, line, leave, controller, rawLeave, greeted, drawing;
const manager = () => S.me.role === "manager", embedded = window.top !== window; // the guided tour shows this page in a frame
const lead = (id) => S.leads.find((l) => l.id === id), staffName = (id) => S.staff.find((s) => s.id === id)?.name || "Nobody";

// What every page may use.
const app = {
  get S() { return S; }, tab: () => tab, line: () => line, embedded, lead, staffName, merge: (l) => merge(l), act: (...a) => act(...a), trouble: (e) => trouble(e), soon: () => soon(), redraw: () => paint(),
  go, title, sure, moveTo, pick: (id, focus) => inbox.pick(id, focus), ring: (ch) => inbox.ring(ch),
};
inbox.setup(app);

export async function start(onLeave) {
  B.forget(); secure.start(); freshReports(); inbox.forget(); pipelineOf({});
  $("#app").innerHTML = `<div class="skel" role="status" aria-label="Loading"><i></i><i></i><i></i></div>`;
  rawLeave = onLeave;
  leave = () => { inbox.forget(); line?.stop(); line = null; controller?.abort(); unsign(); dropCall(); alarmOff(); onLeave(); };
  S = null; greeted = false; tab = "home";
  try { S = await A.api("GET", "/state"); }
  catch (e) { if (e.gate === "locked") return lockScreen(e.message); throw e; }
  frame(); guard(); seals(); connect();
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
  state(m) { const was = lead(inbox.current())?.touched; S = m.s; secure.rewind(); seals(); soon(); inbox.heard(m, greeted ? NaN : was); greeted = true; },
  lead(m) { const old = lead(m.lead.id); merge(m.lead); soon(); inbox.heard(m, old); },
  leads(m) { const map = new Map(S.leads.map((l) => [l.id, l])); for (const l of m.leads) map.set(l.id, l); S.leads = [...map.values()]; soon(); inbox.heard(m); },
  gone(m) { S.leads = S.leads.filter((l) => l.id !== m.id); inbox.heard(m); soon(); },
  fresh(m) { sound("arrive"); toast(`${m.name} just enquired${m.owner ? `, assigned to ${m.owner.split(" ")[0]}` : ""}`, "good"); },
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
  rtc(m) { onSignal(m.id, m.data); },
};
const hear = (m) => S && Object.hasOwn(ON, m.t) && ON[m.t](m);

// ---------- the menu, the title and the page ----------
function frame() {
  document.title = `EduCRM, ${S.me.name}`;
  const item = (id, pic, text) => `<button class="nav-item" ${id} title="${text}">${icon(pic)}<span>${text}</span><em></em></button>`;
  const traps = item('id="exp"', "down", "Export all students") + S.files.map((f) => item(`data-file="${esc(f.id)}"`, "file", esc(f.name))).join("");
  $("#app").innerHTML = `<div class="app"><aside class="nav"><a class="nav-brand" href="/" target="_top" title="Back to the home page"><img src="/icon.svg" alt="" width="26" height="26"><span>EduCRM</span></a>
      <nav aria-label="Pages">${MENU[S.me.role].map((k) => item(`data-tab="${k}"`, PAGES[k][1], PAGES[k][0])).join("")}</nav>
      <div class="nav-more">${S.demo ? `<h2>Try the demo</h2>${item('id="sim"', "send", "Send a test message")}<h2>Try to steal data</h2>${traps}${manager() ? item('id="hack"', "shield", "Attack this office") : ""}` : `<h2>Files</h2>${traps}`}</div>
      <div class="nav-foot"><button class="me" id="who" title="Your settings">${avatar(S.me.name)}<span><b>${esc(S.me.name)}</b><em><i id="net" title="Live connection"></i>${ROLE[S.me.role]}</em></span></button></div></aside>
    <div class="page"><header class="top"><div><h1 id="ttl"></h1><p id="sub"></p></div><button class="top-find" id="seek">${icon("search")}<span>Find a student</span><kbd>Ctrl K</kbd></button>${S.me.role === "counsellor" ? "" : `<button class="btn line" id="imp" title="Import a list">${icon("up")}<span>Import a list</span></button>`}<button class="btn main" id="walk" title="Add a student">${icon("plus")}<span>Add student</span></button></header>
      <main id="view" tabindex="0"></main></div></div>`;
  helpers($("#view"));
  // Asked for on the front page: show this person around, once.
  const q = new URLSearchParams(location.search);
  if (q.has("learn")) { q.delete("learn"); history.replaceState(null, "", location.pathname + (q.size ? "?" + q : "")); setTimeout(tour, 900); }
  $$("[data-tab]").forEach((b) => (b.onclick = () => go(b.dataset.tab)));
  $$("[data-file]").forEach((b) => (b.onclick = () => act(() => A.api("GET", "/file/" + b.dataset.file))));
  const on = (id, fn) => { const b = $("#" + id); if (b) b.onclick = fn; };
  on("exp", () => act(() => A.api("POST", "/export"))); on("imp", () => bringIn(S, trouble)); on("walk", walkin); on("sim", simulator); on("who", profile); on("seek", jump);
  on("hack", () => drill(S, () => go("security", { part: "log" })));
  view();
}
// Opens a page. The second part says what to show on it, such as { view: "Overdue" } or { part: "log" }.
function go(to, how = {}) {
  if (to === "students") tableShows(how);
  if (to === "pipeline") pipelineOf(how);
  if (to === "security" && how.part) secure.open(how.part, how.lead);
  tab = to; view();
}
function title(name, sub) { const t = $("#ttl"), s = $("#sub"); if (t && t.textContent !== name) t.textContent = name; if (s && s.textContent !== sub) s.textContent = s.title = sub; }
function view() {
  const v = $("#view"); $$("[data-tab]").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false"));
  v.className = "pg-" + tab; v.onclick = null; v.innerHTML = ""; v.scrollTop = 0;
  if (tab !== "home") title(PAGES[tab][0], PAGES[tab][2]);
  // One filled button to a page: on Home and in the Inbox that is Reply or Send.
  const add = $("#walk"), old = $("#imp"); add.className = "btn " + (tab === "home" || tab === "inbox" ? "line" : "main"); add.hidden = tab === "reports" || tab === "security"; if (old) old.hidden = tab !== "students";
  paint(true);
}
function paint(first = false) {
  const v = $("#view"); if (!S || !v) return;
  counts();
  ({ home: () => drawHome(v, S, app, first), inbox: () => inbox.drawInbox(v, first), students: () => drawTable(v, S, app), calendar: () => drawCalendar(v, S, app), pipeline: () => drawPipeline(v, S, app, first), reports: () => drawReports(v, S, app, first), security: () => secure.drawSecurity(v, S, app, first) })[tab]();
}
// The numbers beside the menu: who is waiting, what is due, and who is at the door.
function counts() {
  const live = S.leads.filter((l) => l.stage !== "Enrolled" && l.stage !== S.lost), n = { inbox: live.filter((l) => l.wait).length, calendar: live.filter((l) => !l.stop && (isLate(l) || dueToday(l))).length };
  if (manager()) n.security = S.devices.filter((d) => d.status === "pending").length + S.staff.filter((s) => s.locked).length;
  $$("[data-tab]").forEach((b) => { const e = $("em", b), k = b.dataset.tab; e.textContent = n[k] || ""; e.className = k === "security" ? "alert" : ""; });
}

// ---------- small windows ----------
function sure(name, text, yes, fn, done) { modal(`<h2>${name}</h2><p>${text}</p><button class="btn red wide" id="yes">${yes}</button>`, (d, close) => { $("#yes", d).onclick = () => { close(); act(fn, done); }; }); }
function moveTo(id, stage, reason) {
  if (lead(id)?.stage === stage) return;
  if (stage === S.stages.at(-1)) confetti();
  stage === S.lost && !reason ? why(id) : act(() => A.api("POST", `/lead/${id}/stage`, { stage, reason }));
}
function why(id) {
  modal(`<h2>Why is ${esc(lead(id).name.split(" ")[0])} not joining?</h2><p>They leave your list. If they write again, they come straight back.</p><div class="stack">${S.reasons.map((r) => `<button class="btn line wide" data-why="${esc(r)}">${esc(r)}</button>`).join("")}</div>`, (d, close) => $$("[data-why]", d).forEach((b) => (b.onclick = () => { close(); moveTo(id, S.lost, b.dataset.why); })));
}
function walkin() {
  const sel = (n, o) => `<select name="${n}">${o.map((x) => `<option>${x}</option>`).join("")}</select>`;
  modal(`<h2>Add a student</h2><form class="form"><label>Name<input name="name" required maxlength="60" autocomplete="off"></label><label>Phone<input name="phone" required inputmode="tel" autocomplete="off" placeholder="10 digits"></label><div class="two"><label>Course${sel("course", S.courses)}</label><label>Language${sel("lang", S.langs)}</label></div><label>What do they want to know?<input name="note" maxlength="300"></label><label class="tick"><input type="checkbox" name="consent" required><span>The student agreed to be contacted about admission.</span></label><p class="fine">The number is encrypted and masked as soon as you save it.</p><button class="btn dark wide">Save this student</button><p class="err" role="alert"></p></form>`, (d, close) => {
    $("form", d).onsubmit = async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); try { const r = await A.api("POST", "/walkin", { ...f, consent: f.consent === "on" }); close(); r.stop ? toast(`${r.name} had asked for no contact. Messages and calls stay off until they write to us.`, "look") : toast(r.fresh ? `${r.name} is with ${r.owner || "the team"}` : `${r.name} was already here. Added to the same timeline.`); } catch (x) { x.gate ? (close(), trouble(x)) : ($(".err", d).textContent = x.message); } };
  });
}
function simulator() {
  const link = `${location.origin}/e/${A.office}`, q = qrcode(0, "M"); q.addData(link); q.make();
  const at = inbox.current(), l = at && lead(at);
  modal(`<h2>Bring in a message</h2><p>Scan this with a phone and send a real enquiry. It lands here within a second.</p><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div><p class="center"><a class="link" href="${link}" target="_blank" rel="noopener">Open the enquiry page</a></p>
    <h3>Or simulate a provider</h3><p>Sends the same data WhatsApp or a phone company would, through the same gateway${l ? `, from ${esc(l.name)}` : ""}.</p><div class="row chips">${["whatsapp", "sms", "email", "call", "video"].map((c) => `<button data-sim="${c}">${icon(c)}${CH[c]}</button>`).join("")}</div>`, (d, close) => { // the box closes, so the message can be seen arriving behind it
    $$("[data-sim]", d).forEach((b) => (b.onclick = async () => { b.disabled = true; try { const r = await A.api("POST", "/simulate", { channel: b.dataset.sim, lead: at }); close(); toast(`${CH[b.dataset.sim]} from ${r.name}`); } catch (e) { b.disabled = false; trouble(e); } }));
  });
}
function profile() {
  const root = document.documentElement, day = root.dataset.theme === "quartz";
  modal(`<h2>${esc(S.me.name)}</h2><p>${ROLE[S.me.role]}, on ${esc(S.me.device)}</p><div class="set"><h3>Look</h3><div class="stack2"><button class="btn line" id="look">${day ? "Night theme" : "Day theme"}</button><button class="btn line" id="big">${root.hasAttribute("data-big") ? "Normal text" : "Bigger text"}</button><button class="btn line" id="still">${root.hasAttribute("data-still") ? "Animations on" : "Animations off"}</button><button class="btn line" id="snd">${muted() ? "Sound on" : "Sound off"}</button></div>
    <h3>Help</h3><div class="stack2"><button class="btn line" id="around">Show me around</button><button class="btn line" id="keys">Keyboard shortcuts</button><a class="btn line" href="/stage/${A.office}">See two screens at once</a><button class="btn line" id="mypin">Change my PIN</button></div></div><button class="btn line wide" id="bye">Sign out</button><p class="fine">Your name, this computer and the time are printed faintly over every screen, so a photo can be traced.</p>`, (d, close) => {
    const set = (k, attr, off, yes) => (e) => { const now = !root.hasAttribute(attr); try { localStorage.setItem(k, now ? "1" : "0"); } catch {} dispatchEvent(new Event("comfort")); e.target.textContent = now ? yes : off; };
    $("#look", d).onclick = () => { dispatchEvent(new CustomEvent("theme:pick", { detail: root.dataset.theme === "quartz" ? "night" : "quartz" })); close(); };
    $("#big", d).onclick = set("big", "data-big", "Bigger text", "Normal text"); $("#still", d).onclick = set("still", "data-still", "Animations off", "Animations on");
    $("#around", d).onclick = () => { close(); go("home"); tour(); }; $("#keys", d).onclick = () => { close(); help(); }; $("#mypin", d).onclick = () => { close(); myPin(); };
    $("#snd", d).onclick = (e) => { mute(!muted()); e.target.textContent = muted() ? "Sound on" : "Sound off"; }; $("#bye", d).onclick = async () => { close(); await bye(); };
  });
}

// ---------- jump to anything, hide everything ----------
// Numbers are not on this screen, so the server looks up who a full number belongs to.
const contact = (t) => /^\d{10,13}$/.test(t.replace(/[\s+().-]/g, "")) || /^\S+@\S+\.\S+$/.test(t.trim());
async function find(text) {
  const r = await act(() => A.api("POST", "/find", { text: text.trim() })); if (!r) return;
  r.id ? inbox.pick(r.id) : toast(r.with ? `This is ${r.with.split(" ")[0]}’s student.` : "Nobody here has that number.");
}
function jump() {
  const actions = [["Add a student", walkin], ["Keyboard shortcuts", help], ["Hide the screen", hide], ["My settings and sign out", profile], ...MENU[S.me.role].map((k) => [`Go to ${PAGES[k][0]}`, () => go(k)])];
  palette([...S.leads.map((l) => ({ name: l.name, note: `${l.roll}, ${l.course}, ${l.stage}`, find: `${l.name} ${l.roll} ${l.course} ${l.city} ${l.stage}`, run: () => inbox.pick(l.id) })), ...actions.map(([n, run]) => ({ name: n, note: "Action", find: n, run }))],
    (q) => contact(q) && { name: `Who has this ${q.includes("@") ? "email" : "number"}?`, note: "The server looks it up without showing it", run: () => find(q) });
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
  const who = S.staff.find((s) => s.name === row.who && s.role !== "manager");
  el.innerHTML = `<section class="corners"><p class="a-time">${clockS(row.ts)}</p><h1>${esc(row.who)}</h1><p class="a-what">${esc(row.action)}</p><p>${[row.on, row.detail, row.device].filter(Boolean).map(esc).join(". ")}</p><p class="a-next"><b>Lost:</b> nothing left the server. <b>Next:</b> ${who ? `talk to ${esc(who.name.split(" ")[0])}, then unlock them on your Home page.` : "open Security, and approve nothing you do not know."}</p><button class="btn main" id="ack">Got it</button></section>`;
  document.body.append(el); sound("alarm");
  if (!calm && navigator.userActivation?.hasBeenActive) navigator.vibrate?.([80, 60, 80]); // browsers refuse it before the first tap
  $("#ack").onclick = alarmOff; $("#ack").focus({ preventScroll: true });
}
const alarmOff = () => { $(".alarm")?.remove(); sound("hush"); };

function guard() {
  controller?.abort(); controller = new AbortController();
  const o = { signal: controller.signal, capture: true };
  const tell = (kind) => act(() => A.api("POST", "/incident", { kind, where: (tab === "inbox" && inbox.current()) || tab }));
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
    const k = e.key.toLowerCase();
    if (k === "?" || k === "/") { e.preventDefault(); k === "?" ? help() : jump(); }
    else if (tab === "inbox" && inbox.key(k)) e.preventDefault();
  }, o);
  const typed = (e) => e.target.closest?.("input,textarea");
  for (const t of ["copy", "cut"]) document.addEventListener(t, (e) => { if (!typed(e)) { e.preventDefault(); toast("Copying is blocked and recorded.", "bad"); tell("copy"); } }, o);
  document.addEventListener("contextmenu", (e) => { if (!typed(e)) e.preventDefault(); }, o);
  document.addEventListener("dragstart", (e) => { if (!e.target.closest?.(".pl-card")) e.preventDefault(); }, o);
}
