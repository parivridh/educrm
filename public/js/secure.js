// The manager's security page: how the office is doing in one sentence, then people, devices, rules and the activity log on pages of their own.
import { stamp } from "./lively.js";
import { $, $$, esc, icon, modal, toast, ago, clock, clockS, day, calm } from "./ui.js";
import { enter, countTo } from "./anim.js";
import { sound } from "./sound.js";
import * as A from "./api.js";
import { drill } from "./drill.js";
import { addPerson, person } from "./manage.js";
import { looks, dots, radar, recall, remember, verdict, cheat } from "./watch.js";
import { bars } from "./boss.js";
import { linkApp, opened, report, left } from "./shield.js";
import { RIGHTS, ROLES } from "./rights.js";
import { GROUPS, ALL } from "./protect.js";

export const SNOOP = "Opened many students, helped few";
const ROLE = { counsellor: "Counsellor", lead: "Team lead", manager: "Manager" }, PARTS = [["overview", "Overview"], ["all", "Protections"], ["changes", "Changes"], ["people", "People"], ["devices", "Devices"], ["rules", "Rules"], ["log", "Activity log"]];
let S, app, part = "overview", fine = 0, tried = {}, trying = false, proof = null, whole1 = null, top = 0, words = "", kind = ""; // the last alert waved through, the last check of the log, and what the log is narrowed to

// The log shows the newest entries by itself. Older ones come a page at a time, for one person or one student if the manager asks.
const blank = (x) => ({ bad: false, who: "", lead: "", ...x, older: [], next: undefined, show: 60 });
let seek = blank();
export const start = () => { part = "overview"; told = 0; seek = blank(); proof = whole1 = null; tried = {}; words = kind = ""; };
export const paging = () => seek.older.length > 0;
export const rewind = () => { if (paging()) seek = blank(seek); };
export const open = (to, lead) => { part = to; if (lead) seek = blank({ lead }); };

const newest = () => (seek.bad ? S.alerts : S.audit), whole = () => seek.next === 0 || (seek.bad ? S.alerts.length < 80 : S.audit.at(-1).seq === 1);
const found = () => [...newest().filter((r) => (!seek.who || r.who === seek.who) && (!seek.lead || r.target === "student:" + seek.lead)), ...seek.older];
async function further(change) {
  if (change) seek = blank({ ...seek, ...change }); else seek.show += 60;
  const mine = seek;
  if (found().length < seek.show && !whole()) {
    const r = await app.act(() => A.api("POST", "/log", { before: seek.next || newest().at(-1).seq, who: seek.who, lead: seek.lead, bad: seek.bad }));
    if (r?.rows && mine === seek) { mine.older.push(...r.rows); mine.next = r.next; }
  }
  app.redraw();
}
const on = (id, fn) => { const b = $("#" + id); if (b) b.onclick = fn; };

export function drawSecurity(host, state, tools, first) {
  S = state; app = tools;
  if (part === "log" && seek.lead && found().length < 8 && !whole() && !seek.older.length) further({ lead: seek.lead });
  const count = { changes: S.edits, people: S.staff.filter((s) => s.locked).length, devices: S.devices.filter((d) => d.status === "pending").length };
  if ($(".sc", host)?.dataset.part !== part) host.innerHTML = `<div class="sc" data-part="${part}"><nav class="lt" aria-label="Security">${PARTS.map(([k, n]) => `<button data-part="${k}" aria-current="${k === part ? "page" : "false"}">${n}<em></em></button>`).join("")}</nav><div class="sc-in"></div></div>`, (first = true);
  $$(".lt button", host).forEach((b) => { b.onclick = () => { part = b.dataset.part; app.redraw(); host.scrollTop = 0; }; $("em", b).textContent = count[b.dataset.part] || ""; });
  const box = $(".sc-in", host);
  ({ overview, all: protections, changes, people, devices, rules, log })[part](box, first);
  if (first) enter($$(":scope > *", box), { y: 10, step: 40 });
}

// ---------- overview: what matters most comes first ----------
// The dial: the office network in the middle, and round it one lit part for every protection that is on.
let told = 0;
function dial(list, points) {
  const step = (Math.PI * 2) / list.length, at = (a, r) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  return `<div class="cr1-dial"><div class="cr1-ring"><svg viewBox="-130 -130 260 260" aria-hidden="true"><circle class="t" r="124"/>${list.map(([ok], i) => { const a = -Math.PI / 2 + i * step + 0.035, b = a + step - 0.07; return `<path data-seg="${i}" class="${ok ? "ok" : "no"}" style="animation-delay:${i * 45}ms" d="M${at(a, 109)}A109 109 0 0 1 ${at(b, 109)}"/>`; }).join("")}</svg>${radar(S)}</div><p><b>${points}</b><span class="cr1-of">${list.filter((x) => x[0]).length} of ${list.length} protections on</span></p></div>`;
}
function overview(box) {
  const paused = S.staff.filter((s) => s.paused), locked = S.staff.filter((s) => s.locked && !s.paused), waiting = S.devices.filter((d) => d.status === "pending");
  const many = S.alerts.find((a) => a.action === SNOOP && a.seq > fine && Date.now() - a.ts < 30 * 60e3 && !S.staff.find((s) => s.name === a.who)?.locked), who = many && S.staff.find((s) => s.name === many.who);
  const [tone, title, text, buttons] = S.forged ? ["bad", "The log is not as this computer remembers it", `Entry ${S.forged} has another seal now. Somebody changed the log on the server itself.`, `<button class="btn line" id="trust">I know why, start from here</button>`]
    : S.breach ? ["bad", `${left(S.breach)} to report a data breach`, `${S.breach.n} student${S.breach.n === 1 ? "" : "s"} affected, ${S.breach.told} told so far.`, `<button class="btn main" id="rep">Open the report</button>`]
    : paused.length ? ["bad", "Every screen is locked", "Your team sees a lock and nothing else. New enquiries still arrive, and wait for them.", `<button class="btn main" id="free">Open the office again</button>`]
    : locked.length ? ["bad", `${locked.map((l) => l.name).join(" and ")} ${locked.length > 1 ? "are" : "is"} locked out`, locked[0].lock_reason + ". Nothing left the server.", locked.map((l) => `<button class="btn main" data-unlock="${l.id}">Unlock ${esc(l.name.split(" ")[0])}</button>`).join("")]
    : waiting.length ? ["warn", `${waiting.length} unknown device${waiting.length > 1 ? "s" : ""} at the door`, "Approve it only if you know whose it is. Until then it sees nothing.", `<button class="btn main" id="see">Look at it</button>`]
    : who ? ["warn", `${who.name} is opening many students`, `${many.detail}. It may be nothing, so nobody was locked out. Ask, or lock the screen while you find out.`, `<button class="btn red" id="halt">Lock ${esc(who.name.split(" ")[0])}’s screen</button><button class="btn line" id="fine">It is fine</button>`]
    : ["good", "Nothing has left the office", "Numbers and emails are hidden from everyone, including you.", ""];
  const { list, points } = safety();
  box.innerHTML = `<section class="sc-now cr1 ${tone}" id="hero">${dial(list, points)}<div class="cr1-say"><h2>${icon(tone === "good" ? "shield" : "lock")}${esc(title)}</h2><p>${esc(text)}</p><div class="row">${buttons}<button class="btn ${buttons ? "line" : "main"}" id="drill">Attack this office</button>${paused.length ? "" : `<button class="btn line" id="all">Lock every screen</button>`}</div>
        <dl class="nums"><div><dd id="nb">${S.blocked}</dd><dt>attempts blocked</dt></div><div><dd id="na">${S.auditTotal}</dd><dt>actions logged</dt></div></dl></div>
      <aside class="cr1-feed"><header><h3>Happening now</h3><button type="button" id="alllog">Open the log</button></header><ol>${S.audit.slice(0, 6).map((a) => `<li class="${a.level}${a.seq > told && told ? " just" : ""}"><time>${clock(a.ts)}</time><span title="${esc(a.action)}">${esc(a.action)}</span><em>${esc(S.staff.some((x) => x.name === a.who) ? a.who.split(" ")[0] : a.who === "System" ? "System" : "Device")}</em></li>`).join("")}</ol></aside></section>
    <section class="sc-check"><header><h2>Safety check</h2><span>${list.filter((x) => x[0]).length} of ${list.length} protections are on</span><button class="btn line mini" id="every">See all ${ALL.length}</button><b class="${points >= 85 ? "good" : "warn"}">${points}</b></header><ul>${list.map((x, i) => [...x, i]).sort((a, b) => a[0] - b[0]).map((x) => [x[0], x[1], x.length > 3 ? x[2] : null, x.at(-1)]).map(([ok, t, fix, i]) => `<li class="${ok ? "ok" : "no"}" data-seg="${i}">${icon(ok ? "check" : "close")}<span>${esc(t)}</span>${!ok && fix ? `<button class="btn line mini" data-fix="${i}">${fix[0]}</button>` : ""}</li>`).join("")}</ul></section>`;
  told = S.auditTotal; on("every", () => { part = "all"; app.redraw(); }); on("alllog", () => { part = "log"; app.redraw(); });
  // A protection and its part of the ring belong together: point at one and the other lights up.
  $("#hero").parentElement.onpointerover = (e) => { const k = e.target.closest?.("[data-seg]")?.dataset.seg; $$("[data-seg]", box).forEach((x) => x.classList.toggle("lit", x.dataset.seg === k)); const say = $(".cr1-of", box); if (say) say.textContent = k ? list[k][1] : `${list.filter((x) => x[0]).length} of ${list.length} protections on`; };
  countTo($("#nb"), "blocked", S.blocked); countTo($("#na"), "audit", S.auditTotal);
  $$("[data-fix]", box).forEach((b) => (b.onclick = () => list[b.dataset.fix][2][1]())); on("rep", () => report(S, app));
  // The whole log is checked by itself, once each time a manager signs in.
  if (!whole1) { whole1 = { ok: true }; A.api("POST", "/verify", { seen: recall() }).then((r) => { whole1 = r; if (!r.ok) S.forged ||= r.at; app.redraw(); }, () => (whole1 = null)); }
  on("drill", () => drill(S, () => app.go("security", { part: "log" }))); on("see", () => { part = "devices"; app.redraw(); });
  on("fine", () => { fine = many.seq; app.redraw(); }); on("trust", () => { remember(S.audit[0]); S.forged = 0; app.redraw(); });
  on("halt", () => { fine = many.seq; app.act(() => A.api("POST", "/lock", { user: who.id })); }); on("free", () => app.act(() => A.api("POST", "/unlock", { everyone: true })));
  on("all", () => app.sure("Lock every screen?", "Every counsellor and team lead sees a lock at once. Nothing is lost, and one press opens the office again.", "Lock every screen now", () => A.api("POST", "/lock", { everyone: true }).then(() => sound("slam"))));
  unlocks(box);
}
const unlocks = (box) => $$("[data-unlock]", box).forEach((b) => (b.onclick = () => app.act(() => A.api("POST", "/unlock", { user: b.dataset.unlock }), `${app.staffName(b.dataset.unlock)} is unlocked`)));
// Worked out from this office's real settings.
function safety() {
  const unknown = S.devices.filter((d) => d.status === "pending").length, locked = S.staff.filter((s) => s.locked).length, own = S.devices.filter((d) => d.status === "approved").length, c = S.controls, to = (p) => () => { part = p; app.redraw(); };
  const list = [[true, "Numbers and emails are scrambled where they are stored"], [true, "Messages and notes are scrambled too"], [true, "Nobody can export the list, you included"], [true, `Only ${own} registered device${own === 1 ? "" : "s"} can get in`], [S.nets.length > 0, "Only the office network is let in"],
    [true, "Every change is kept, with what it was before"], [!S.forged, S.forged ? "The log is not as this computer remembers it" : whole1?.count ? `The log was checked today: ${whole1.from > 1 ? `the newest ${whole1.count}` : `all ${whole1.count}`} entries are intact` : "The log is as this computer remembers it", ["Look", to("log")]], [!unknown, unknown ? `${unknown} unknown device waiting for you` : "No unknown device is waiting", ["Look", to("devices")]], [!locked, locked ? `${locked} locked out, have a word` : "Nobody is locked out", ["Look", to("people")]],
    [!!S.two || S.staff.every((s) => s.app), S.two ? "Signing in takes a PIN, your yes and a phone code" : "Everyone signs in with a PIN and an authenticator app", ["Look", to("people")]], [!!S.me.app, "Your own account asks for an authenticator code", ["Link my app", () => linkApp(S, app.redraw)]], [c.burst <= 15, `A screen locks after ${c.burst} students opened in a minute`, ["Fix", to("rules")]], [c.keep > 0, c.keep ? `Files that stay quiet for ${c.keep} months are erased` : "Old files are kept for ever", ["Fix", to("rules")]], [!!c.hours.on, c.hours.on ? `Counsellors get in only from ${c.hours.from} to ${c.hours.to}` : "Counsellors can sign in at any hour", ["Set hours", to("rules")]]];
  return { list, points: Math.round((list.filter((x) => x[0]).length / list.length) * 100) };
}

// ---------- every protection, and a button that checks them from this screen ----------
const live = ALL.filter((x) => x[3]).length;
function protections(box) {
  const done = Object.keys(tried).length, good = Object.values(tried).filter(Boolean).length;
  box.innerHTML = `<section class="pt-top"><div><h2>${ALL.length} protections</h2><p role="status">${trying ? "Checking…" : done ? (good === live ? `All ${live} checks from this screen passed.` : `${live - good} of ${live} checks did not pass. Look at the red ones.`) : `${live} of them can be checked from this screen right now. Nothing is changed.`}</p></div><button class="btn main" id="pt-go" ${trying ? "disabled" : ""}>${done && !trying ? "Check again" : "Check them now"}</button><button class="btn line" id="pt-hit">Attack this office</button></section>
    <div class="pt">${GROUPS.map(([name, list]) => `<section class="bx"><header><h2>${name}</h2><span>${list.length}</span></header><ul>${list.map(([t, how, see, check]) => { const r = tried[t]; return `<li class="${r === true ? "ok" : r === false ? "no" : ""}">${icon(r === false ? "close" : "check")}<div><b>${esc(t)}</b><p>${esc(how)}</p></div>${check && r !== undefined ? `<em>${r ? "Passed" : "Failed"}</em>` : ""}${see ? `<button class="btn line mini" data-see="${see}" aria-label="See it: ${esc(t)}">See it</button>` : ""}</li>`; }).join("")}</ul></section>`).join("")}</div>`;
  const go = { drill: () => drill(S, () => app.go("security", { part: "log" })), channels: () => app.go("channels", { part: "live" }), me: () => ($("#who2") || $("#who"))?.click() };
  $$("[data-see]", box).forEach((b) => (b.onclick = () => (go[b.dataset.see] || (() => { part = b.dataset.see; app.redraw(); }))()));
  on("pt-hit", go.drill);
  on("pt-go", async () => {
    if (trying) return; trying = true; tried = {}; app.redraw();
    for (const [t, , , check] of ALL) if (check) {
      tried[t] = await Promise.resolve().then(() => check(S)).then(Boolean, () => false); app.redraw();
      if (!calm) await new Promise((ok) => setTimeout(ok, 130));
    }
    trying = false; app.redraw(); if (Object.values(tried).every(Boolean)) sound("tick");
  });
}

// ---------- names and courses that somebody changed ----------
let edited = null, editsAt = -1;
function changes(box) {
  if (editsAt !== S.edits) { editsAt = S.edits; A.api("GET", "/changes").then((r) => { edited = r.rows; app.redraw(); }, app.trouble); }
  box.innerHTML = `<section class="bx"><header><h2>Changed names and courses</h2><span>The last seven days</span></header><p>When a counsellor or a team lead changes who a student is or what they apply for, it waits here until you have looked at it.</p><ul class="rw">${(edited || []).map((r) => `<li><span class="pd warn"></span><div><b>${esc(r.roll)}</b><p>${r.field}: <s>${esc(r.was)}</s> to <strong>${esc(r.now)}</strong>. ${esc(r.who)}, ${ago(r.ts)}</p></div><button class="btn line" data-undo="${r.id}">Undo</button><button class="btn main" data-fine="${r.id}">It is right</button></li>`).join("") || `<li class="none">${edited ? "Nothing to check." : "Loading…"}</li>`}</ul></section>`;
  const settle = (id, undo) => app.act(() => A.api("POST", "/changes", { id, undo }), undo ? "Put back as it was" : "Approved").then((r) => { if (r) { edited = edited.filter((x) => String(x.id) !== id); app.redraw(); } });
  $$("[data-undo]", box).forEach((b) => (b.onclick = () => settle(b.dataset.undo, true))); $$("[data-fine]", box).forEach((b) => (b.onclick = () => settle(b.dataset.fine, false)));
}

// ---------- people and devices ----------
function people(box) {
  const seen = looks(S);
  box.innerHTML = `<section class="bx"><header><h2>People</h2><span>Everyone who can sign in</span><button class="btn line" id="outall">Sign everybody out</button><button class="btn main" id="addp">Add a person</button></header><ul class="rw">${S.staff.map((s) => `<li class="${s.locked ? "bad" : ""}"><span class="pd ${s.locked ? "bad" : s.online ? "good" : ""}"></span><div><b>${esc(s.name)}</b><p>${ROLE[s.role]}, signs in as ${esc(s.username)}. ${s.locked ? esc(s.lock_reason) : s.fails >= 5 ? "Too many wrong PINs" : s.online ? "Online now" : "Not signed in"}${s.until ? `. ${s.until < today() ? "Access ended" : "Access ends"} on ${long(s.until)}` : ""}</p></div>${s.role === "manager" ? "" : dots(seen[s.name])}${s.locked || s.fails >= 5 ? `<button class="btn main" data-unlock="${s.id}">Unlock</button>` : `<button class="btn line" data-person="${s.id}" aria-label="Manage ${esc(s.name)}">Manage</button>`}</li>`).join("")}</ul>${S.staff.some((s) => s.role !== "manager" && seen[s.name]?.opened.size) ? `<p class="fine key"><i class="looks"><i></i></i> a student opened in the last half hour <i class="looks"><i class="y"></i></i> and helped</p>` : ""}</section>`;
  box.insertAdjacentHTML("beforeend", `<section class="bx"><header><h2>Who can do what</h2><span>The server checks this on every press</span></header><div class="table rights"><table><thead><tr><th></th>${ROLES.map((r) => `<th>${ROLE[r]}</th>`).join("")}</tr></thead><tbody>${RIGHTS.map(([t, ...v]) => `<tr><th>${t}</th>${v.slice(0, 4).map((x) => `<td class="${x ? "yes" : ""}">${x === "own" ? "Own students" : x ? icon("check") + `<span class="sr">Yes</span>` : `<span aria-label="No">–</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`);
  const due = Date.now() - S.reviewed > 182 * 864e5;
  box.insertAdjacentHTML("beforeend", `<section class="bx"><header><h2>Does everybody still need to get in?</h2><span class="${due ? "warn" : "good"}">${S.reviewed ? `Last checked ${ago(S.reviewed)}` : "Not checked yet"}</span><button class="btn line" id="rev">${due ? "I checked the list" : "Check again"}</button></header><p>Read the people and the computers once every six months. Close what nobody uses. The day and your name go into the log.</p></section>`);
  on("rev", async () => { const r = await app.act(() => A.api("POST", "/reviewed", {}), "Noted in the log"); if (r) { S.reviewed = r.reviewed; app.redraw(); } });
  on("outall", () => app.sure("Sign everybody out?", "Every login ends at once, on every computer. You stay signed in. Nothing is lost, and people sign in again with their PIN.", "Sign everybody out", () => A.api("POST", "/signout", { everyone: true })));
  $("#addp").onclick = () => addPerson(S); unlocks(box);
  $$("[data-person]", box).forEach((b) => (b.onclick = () => person(S, b.dataset.person, app)));
}
function devices(box) {
  const say = { approved: "Registered", pending: "Asking to join", revoked: "Removed" };
  box.innerHTML = `<section class="bx"><header><h2>Devices</h2><span>Only computers on this list can open student data</span></header><ul class="rw">${S.devices.map((d) => `<li class="${d.status === "pending" ? "warn" : ""}"><span class="pd ${d.status === "approved" ? "good" : d.status === "pending" ? "warn" : ""}"></span><div><b>${esc(d.label)}</b><p>${d.status === "pending" ? `Its screen must show <b class="code4s">${d.code}</b>. ` : ""}${say[d.status]}${d.founder ? ", first device" : ""}. ${d.near ? "On the office network" : "Outside the office network"}${d.seen ? `, used ${ago(d.seen)}` : ""}</p></div><button class="btn line" data-rename="${d.id}">Rename</button>${d.founder ? "" : d.status === "approved" ? `<button class="btn line" data-to="revoked" data-dev="${d.id}">Remove</button>` : `<button class="btn main" data-to="approved" data-dev="${d.id}">Approve</button>`}</li>`).join("")}</ul><p class="fine">Office network: ${esc(S.nets.filter((n) => !/^(127\.|::1)/.test(n) || S.nets.length === 1).join(", "))}${S.box ? ". All data is on one PC in this building" : ""}</p></section>
    <section class="bx"><header><h2>The trap</h2><span class="${S.trap ? "bad" : ""}">${S.trap ? `${esc(S.trap.who)} opened it ${ago(S.trap.ts)}` : "Set and waiting"}</span></header><p>Counsellors see a fake file called “Student numbers backup”. Nobody honest needs it, so opening it locks their screen and tells you.</p></section>`;
  $$("[data-dev]", box).forEach((b) => (b.onclick = () => app.act(() => A.api("POST", "/devices", { id: b.dataset.dev, status: b.dataset.to }))));
  $$("[data-rename]", box).forEach((b) => (b.onclick = () => rename(S.devices.find((d) => d.id === b.dataset.rename))));
}
function rename(d) {
  modal(`<h2>Rename this device</h2><form class="form"><label>Name<input name="label" required minlength="2" maxlength="40" value="${esc(d.label)}" autocomplete="off"></label><button class="btn main wide">Save</button><p class="err" role="alert"></p></form>`, (el, close) => {
    $("form", el).onsubmit = async (e) => { e.preventDefault(); try { await A.api("POST", "/devices/name", { id: d.id, label: e.target.label.value }); close(); toast("Renamed", "good"); } catch (x) { $(".err", el).textContent = x.message; } };
  });
}

const today = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10), long = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });

// ---------- rules ----------
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DPDP = [["Ask before you collect", "The student ticks the consent box, on the website or on their own phone, and the date is saved."], ["Ask a parent when they are under 18", "The student’s page gives their mother, father or guardian a link. Until they agree, staff cannot call or write."], ["Use it only for that", "Contact details are only used to talk about admission, through the college’s own channels."], ["Let people see it", "The student’s page has “My data”, showing what the college holds."], ["Let them correct it", "“Correct my details” fixes a wrong name, course or city at once, and the old one stays in the history."], ["Let them say stop", "One button stops all contact. Only the student can start it again."], ["Erase when asked", "The student or a manager can erase the record and every message."], ["Keep it safe", "Scrambled storage, registered devices, office network only, no export."], ["Report a breach", "One press lists who was affected, tells them, and writes the report the Data Protection Board wants within 72 hours."], ["Do not keep it for ever", "Files that go quiet are erased after the time you choose, with two days’ notice."], ["Know what happened", "Every view and change is in a log that shows if anyone tampers with it."]];
function rules(box, first) {
  if (!first && box.contains(document.activeElement)) return; // somebody is choosing
  const c = S.controls, types = {};
  for (const a of S.alerts) if (a.action.startsWith("Blocked")) { const k = a.action.replace("Blocked: ", ""); types[k] = (types[k] || 0) + 1; }
  const most = Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 5);
  box.innerHTML = `<form class="bx" id="controls"><header><h2>Your rules</h2><span>They apply to every screen the moment you save</span></header>
      <label class="rule"><span><b>Office hours only</b><em>Counsellors and team leads can sign in only between these times.</em></span><input type="checkbox" class="switch" name="on" ${c.hours.on ? "checked" : ""}></label>
      <div class="rule"><span><b>Opening and closing time</b><em>Indian time.</em></span><input type="time" name="from" value="${c.hours.from}" required aria-label="Opening time"><input type="time" name="to" value="${c.hours.to}" required aria-label="Closing time"></div>
      <div class="rule"><span><b>Working days</b><em>On other days the door stays shut for everyone but managers.</em></span><div class="days1" role="group" aria-label="Working days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="day" value="${d}" ${c.hours.days.includes(d) ? "checked" : ""}><span>${DAYS[d]}</span></label>`).join("")}</div></div>
      <label class="rule"><span><b>Sign out a screen nobody is using</b><em>For whoever walks away and forgets.</em></span><select name="away">${[5, 10, 15, 30].map((n) => `<option value="${n}" ${n === S.away ? "selected" : ""}>After ${n} minutes</option>`).join("")}</select></label>
      <label class="rule"><span><b>Lock a screen that opens too many students</b><em>Stops someone from paging through the whole list.</em></span><select name="burst">${[5, 10, 15, 25].map((n) => `<option value="${n}" ${n === c.burst ? "selected" : ""}>${n} in a minute</option>`).join("")}</select></label>
      <label class="rule"><span><b>Erase files that go quiet</b><em>The student is told two days before. A reply keeps the file. Enrolled students always stay.</em></span><select name="keep">${[0, 6, 12, 24].map((n) => `<option value="${n}" ${n === c.keep ? "selected" : ""}>${n ? `After ${n} months` : "Never"}</option>`).join("")}</select></label><button class="btn main">Save the rules</button></form>
    <section class="bx"><header><h2>See it for yourself</h2></header><div class="row"><button class="btn line" id="stored">What would a thief get?</button><button class="btn line" id="dpdp">India’s data protection law</button><button class="btn line" id="leak">${S.breach ? "Open the breach report" : "Start a breach report"}</button></div></section>
    ${most.length ? `<section class="bx"><header><h2>What has been blocked</h2></header>${bars(most.map(([k, n]) => [k[0].toUpperCase() + k.slice(1), n / most[0][1], n, "bad"]))}</section>` : ""}`;
  $("#controls").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target.elements;
    const r = await app.act(() => A.api("POST", "/controls", { hours: { on: f.on.checked, from: f.from.value, to: f.to.value, days: $$("[name=day]:checked", e.target).map((x) => +x.value) }, away: +f.away.value, burst: +f.burst.value, keep: +f.keep.value }), "Rules saved");
    if (r) { S.controls = r; S.away = r.away; document.activeElement?.blur(); app.redraw(); }
  };
  on("leak", () => (S.breach ? report(S, app) : opened(S, S.staff.find((s) => s.role === "counsellor").name, app, true)));
  on("dpdp", () => modal(`<h2>India’s data protection law (DPDP)</h2><p>Its duties apply from May 2027. This is how EduCRM meets them today.</p><dl class="law">${DPDP.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`));
  on("stored", async () => {
    try {
      const r = await A.api("GET", "/stored");
      modal(`<h2>What a thief would get</h2><p>Someone who copied the whole database would see this where the numbers are:</p><div class="table"><table><thead><tr><th>Roll no.</th><th>Phone, as stored</th><th>Email, as stored</th></tr></thead><tbody>${r.rows.map((x) => `<tr><td>${esc(x.roll || "")}</td><td class="seal">${esc(x.phone.slice(0, 26))}…</td><td class="seal">${x.email ? esc(x.email.slice(0, 26)) + "…" : "None"}</td></tr>`).join("")}</tbody></table></div><p>And the latest messages look like this:</p>${(r.said || []).map((t) => `<p class="seal">${esc(t.slice(3, 56))}…</p>`).join("")}<p class="fine">The key that unscrambles them is kept apart from the data.</p>`);
    } catch (e) { toast(e.message, "bad"); }
  });
}

// ---------- the activity log ----------
const KINDS = { "": "Everything", in: "Sign-ins", msg: "Messages and calls", stop: "Blocked" }, MATCH = { in: /sign|PIN|device/i, msg: /message|call|video|note|rang/i, stop: /blocked|wrong/i };
const fits = (a) => (!kind || MATCH[kind].test(a.action)) && (!words || `${a.who} ${a.action} ${a.detail} ${a.on}`.toLowerCase().includes(words.toLowerCase()));
let typing = false;
function log(box, first) {
  if (!first && ($("#byname:focus") || ($("#lq2:focus") && !typing))) return; // the list keeps still while somebody is choosing
  const rows = found().filter(fits), names = [...new Set([...S.staff.map((s) => s.name), ...S.audit.map((a) => a.who), ...S.alerts.map((a) => a.who)])], student = (id) => S.leads.find((l) => l.id === id)?.name;
  box.innerHTML = `<section class="bx wide" id="log"><header><h2>Activity log</h2><span>Nobody can change it without being caught</span>${S.demo ? `<button class="btn line" id="cheat">Try to cheat it</button>` : ""}<button class="btn main" id="ver">Check for tampering</button></header><p id="vres" role="status">${proof ? `<span class="${proof.ok ? "good" : "bad"}">Checked at ${clock(proof.ts)}. ${esc(verdict(proof))}</span>` : ""}</p>
    <div class="tools1"><label class="field1">${icon("search")}<input id="lq2" type="search" placeholder="Search the log" aria-label="Search the log" value="${esc(words)}" autocomplete="off"></label><select id="byname" aria-label="Show one person"><option value="">Everyone</option>${names.map((n) => `<option ${n === seek.who ? "selected" : ""}>${esc(n)}</option>`).join("")}</select><select id="bykind" aria-label="Show one kind">${Object.entries(KINDS).map(([k, n]) => `<option value="${k}" ${k === kind ? "selected" : ""}>${n}</option>`).join("")}</select><label class="tick1"><input type="checkbox" id="only" ${seek.bad ? "checked" : ""}>Alerts only</label>${seek.lead ? `<button class="btn line" id="anyone">Only ${esc(student(seek.lead) || "one student")} ✕</button>` : ""}</div>
    <div class="scroll"><table><thead><tr><th>No.</th><th>Time</th><th>Who</th><th>What they did</th><th>Student or device</th><th>Seal</th></tr></thead><tbody>${rows.slice(0, seek.show).map((a) => `<tr class="${a.level} ${proof?.at === a.seq ? "broken" : ""}" data-seq="${a.seq}"><td>${a.seq}</td><td>${day(a.ts) === "Today" ? "" : day(a.ts) + ", "}${clockS(a.ts)}</td><td>${esc(a.who)}</td><td>${esc(a.action)}${a.detail ? `<small>${esc(a.detail)}</small>` : ""}</td><td>${esc(a.target.startsWith("student:") ? student(a.target.slice(8)) || "Erased student" : a.on)}</td><td class="seal">${a.hash.slice(0, 8)}</td></tr>`).join("") || `<tr><td colspan="6">${seek.bad ? "No alerts." : "Nothing here."}</td></tr>`}</tbody></table></div>${rows.length > seek.show || !whole() ? `<button class="btn line wide" id="older">Show older entries</button>` : ""}</section>`;
  on("cheat", () => cheat(S)); on("older", () => further()); on("anyone", () => further({ lead: "" }));
  $("#only").onchange = (e) => further({ bad: e.target.checked }); $("#bykind").onchange = (e) => { kind = e.target.value; e.target.blur(); app.redraw(); };
  const who = $("#byname"); who.onchange = () => { who.blur(); further({ who: who.value }); }; who.onblur = app.soon;
  const q = $("#lq2"); q.oninput = () => { words = q.value; typing = true; log(box); typing = false; const n = $("#lq2"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  if (!first) enter($$("tbody tr", box).filter((r) => r.dataset.seq > top).slice(0, 6), { y: -12 });
  top = S.auditTotal;
  $("#ver").onclick = async () => { const r = await app.act(() => A.api("POST", "/verify", { seen: recall() })); if (!r) return; if (!calm) { $("#log").classList.add("scan"); await new Promise((ok) => setTimeout(ok, 1100)); $("#log")?.classList.remove("scan"); } proof = { ...r, ts: Date.now() }; app.redraw(); if (r.ok) stamp($(".page"), "Verified").then(() => setTimeout(() => $(".page>.stamp1")?.remove(), 700)); };
}
