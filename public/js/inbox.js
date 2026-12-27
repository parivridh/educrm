// The inbox: everyone on the left, the longest wait first, and one student on the right with every call, message and visit in one place.
import { arrive, LETTER } from "./lively.js";
import { $, $$, esc, icon, CH, cameBy, ago, until, clock, day, toast, modal, calm } from "./ui.js";
import { sash } from "./sash.js";
import { flip, enter, shutter, wipe } from "./anim.js";
import { startCall } from "./call.js";
import { gist } from "./brief.js";
import * as A from "./api.js";
import { score, waitLevel, isLate, dueToday, topics, smsParts, whatsappWindow, lateHour, savedOf, fill, readyFor, nextUp, twinOf, pair, young, answers, hello, held } from "./insights.js";
import { papersBox, bindPapers, view, kindOf } from "./paperdesk.js";
import { PRICE, PLACES, template, suited, offered } from "./templates.js";
import { times, pickTime, picking } from "./when.js";
import { minds, parents } from "./minds.js";
import { outcome, visit, undoable, tally } from "./counsel.js";
import { avatar, waited, stars } from "./today.js";
import { writer } from "./writer.js";
import { iq } from "./iq.js";
import * as queueing from "./queue.js";

const SHOWN = 120; // rows on screen at once
let app, open = null, thread = [], shelf = "all", only = "all", find = "", pane = "chat", seeking = false, pending = null, peeks = {}, channel = "whatsapp", busy = false, loadSeq = 0, seen = new Set(), typer, told = 0, ai = {}, pen = null, chosen = "";
const drafts = new Map(); // half-typed replies
const over = (l) => l.stage === "Enrolled" || l.stage === app.S.lost, first = (l) => l.name.split(" ")[0], lead = () => app.lead(open);
const SHELVES = [["all", "All", () => true], ["waiting", "Waiting", (l) => !!l.wait], ["today", "Today", (l) => !over(l) && dueToday(l)], ["late", "Overdue", (l) => !over(l) && isLate(l)]];

export const setup = (tools) => { app = tools; queueing.reads(() => thread); };
export const current = () => open;
export const shelve = (k) => { shelf = SHELVES.some((x) => x[0] === k) ? k : "all"; };
export function forget() { shut(); past = {}; pending?.now(); drafts.clear(); peeks = {}; open = null; thread = []; shelf = only = "all"; find = ""; seeking = false; pane = "chat"; ai = {}; }
export const drop = () => { pending?.drop(); pending = null; };

// ---------- what the server says while the page is open ----------
export function heard(m, old) {
  if (m.t === "peek") { peeks[m.id] = m.names; if (m.id === open) drawNotices(); return; }
  if (m.t === "type") return m.id === open && typing(true);
  if (m.t === "gone") { if (open === m.id) { if (sheet) shut(); open = null; drawThread(); } return; }
  if (m.t === "leads") { if (m.leads.some((l) => l.id === open)) load(open); return; }
  if (m.t === "seen") { if (m.id === open) { for (const e of thread) if (m.ids.includes(e.id)) e.st = m.st; ticks(); } return; }
  if (m.t === "state") { if (open && lead()?.touched !== old) load(open); return; }
  if (m.lead.id !== open) return;
  if (old && (old.phone !== m.lead.phone || old.email !== m.lead.email) && $(".ib-facts .num")) { $(".ib-facts .num span").textContent = hidden(m.lead); shutter($(".ib-facts .num")); if (channel === "note" && !$("#text")?.value) { channel = channelFor(m.lead); $$("[name=ch]").forEach((r) => (r.checked = r.value === channel)); } drawNotices(); }
  if (old && old.name !== m.lead.name && $("#nm")) $("#nm").textContent = m.lead.name;
  if (m.redo) return load(open);
  const news = (m.ev || []).filter((e) => !thread.some((x) => x.id === e.id));
  if (news.length) { thread.push(...news); if (news.some((e) => e.dir === "in")) typing(false); drawEvents(); }
}

// ---------- the list ----------
const here = (l) => !!(l.online && l.wait); // on their page this second, waiting for us
const APART = "educrm:apart:" + A.office; // pairs somebody has said are two different people
const apart = () => { try { return new Set(JSON.parse(localStorage.getItem(APART)) || []); } catch { return new Set(); } };
export function queue() {
  const on = SHELVES.find((x) => x[0] === shelf)[2];
  return app.S.leads.filter((l) => (l.stage !== app.S.lost && on(l)) || l.id === open)
    .sort((a, b) => nextUp(a, b) || over(a) - over(b) || (a.due || 9e15) - (b.due || 9e15));
}
export function drawInbox(host, isFirst) {
  if (sheet) return drawSide();
  if (!$(".ib", host)) {
    host.innerHTML = `<div class="ib"><section class="ib-list" aria-label="Students"><div id="shelves" class="lt" role="group" aria-label="Which students"></div><div id="rows"></div>${sash("ib")}</section><section class="ib-one" id="thread"></section></div>`;
    $("#rows").onclick = (e) => { const r = e.target.closest("[data-id]"); if (r) pick(r.dataset.id); };
    $("#shelves").onclick = (e) => { const b = e.target.closest("[data-shelf]"); if (b) { shelf = b.dataset.shelf; paint(); $("#rows").scrollTop = 0; } };
    drawThread(); isFirst = true;
    if (!open && innerWidth >= 1000) pick(queue()[0]?.id);
  }
  paint(isFirst);
}
// Who is waiting, on which channel, and for a lead or a manager also for whom. What was said is sent only to the student's own counsellor.
const WAY = { whatsapp: "Wrote on WhatsApp", sms: "Sent an SMS", email: "Sent an email", chat: "Wrote in the web chat", form: "Filled in the enquiry form", walkin: "Came to the office", call: "Tried to call", video: "Tried to video call", file: "Sent documents to check" };
const row = (l) => {
  const said = l.wait ? l.ask || WAY[l.wch] || "Waiting for an answer" : l.stop ? "Asked for no contact" : l.due && !over(l) ? `Follow-up ${until(l.due).replace(" late", " overdue")}` : l.lost || (l.stage === "Enrolled" ? "Enrolled" : "Nothing planned"), late = !l.wait && isLate(l) && !over(l);
  const pic = l.wait ? l.wch : l.stop || over(l) ? "" : l.due ? "clock" : "", who = app.S.me.role === "counsellor" ? "" : app.staffName(l.owner).split(" ")[0];
  return `<button title="${esc(l.name)}, ${esc(l.roll)}${who ? `, with ${esc(who)}` : ""}" class="ib-row ${l.id === open ? "on" : ""} ${l.wait ? "wait" : ""}" data-id="${l.id}">${avatar(l.name)}<b>${esc(l.name)}</b><time class="${l.wait ? waitLevel(l.wait) : ""}">${here(l) ? "Online" : l.wait ? waited(l.wait) : l.touched ? ago(l.touched).replace(" ago", "") : ""}</time><span class="${late ? "bad" : ""}" ${l.wait ? `data-ch="${l.wch}"` : ""}>${pic ? icon(pic) : ""}<span>${esc(said)}</span></span><i class="st1 s${app.S.stages.indexOf(l.stage)}">${esc(l.stage)}</i></button>`;
};
function paint(isFirst) {
  if (!$("#rows")) return drawSide(); // the card is open over another page
  const rows = queue(), mine = app.S.leads.filter((l) => l.stage !== app.S.lost);
  $("#shelves").innerHTML = SHELVES.map(([k, n, on]) => `<button data-shelf="${k}" aria-pressed="${k === shelf}">${n}<em>${mine.filter(on).length}</em></button>`).join("");
  const head = (l, i) => (shelf !== "all" || (i && !l.wait === !rows[i - 1].wait) ? "" : `<h2>${l.wait ? "Waiting for a reply" : "Everyone else"}</h2>`);
  flip($("#thread").parentElement, ".ib-row", () => ($("#rows").innerHTML = rows.slice(0, SHOWN).map((l, i) => head(l, i) + row(l)).join("") + (rows.length > SHOWN ? `<p class="none">These are the first ${SHOWN} of ${rows.length}. Press Ctrl K to find anyone.</p>` : "") || `<p class="none">${shelf === "all" ? "No students yet. New enquiries appear here by themselves." : "Nobody here. Good."}</p>`), isFirst);
  drawSide();
}

// ---------- one student ----------
// What the screen says about contact details it is never given.
const hidden = (l) => (l.phone && l.email ? "contacts hidden" : l.phone ? "number hidden" : l.email ? "email hidden" : "no number yet");
const can = (l, ch) => (ch === "note" ? true : ch === "chat" ? l.chat : l.stop || young(l) ? false : !!(ch === "email" ? l.email : l.phone));
// Answer where the student is: their open page first, then the channel they last wrote on.
export const channelFor = (l) => (l.online || l.stop ? ["chat"] : [l.wch === "chat" ? "" : l.wch, "whatsapp", "email", "chat"]).find((ch) => ["whatsapp", "sms", "email", "chat"].includes(ch) && can(l, ch)) || "note";
// Where a free answer can go right now: WhatsApp takes one only for a day after the student wrote there.
export const freeFor = (l) => { const ch = channelFor(l), fresh = l.wch === "whatsapp" && l.wait && Date.now() - l.wait < 864e5; return ch !== "whatsapp" || fresh ? ch : ["email", "sms", "chat"].find((x) => can(l, x)) || ch; };
// The student card slides in from the right over any other page, so nobody loses their place in a list. A phone and the guided tour open the inbox.
let sheet = null, order = null, wise = false, past = {}, wide = false;
export const card = () => (sheet ? open : null);
export function shut() {
  if (!sheet) return; const el = sheet; sheet = null; order = null; pending?.now();
  for (const x of $$(".app>.page,.app>.nav")) x.inert = false;
  $("#thread", el).removeAttribute("id"); $$("[id]", el).forEach((x) => x.removeAttribute("id")); el.classList.add("bye"); el.inert = true; setTimeout(() => el.remove(), calm ? 0 : 220);
}
function slide() {
  if (sheet) return; sheet = document.createElement("div"); sheet.className = "dw";
  sheet.innerHTML = `<div class="dw-bg"></div><button type="button" class="dw-x" aria-label="Close" title="Close (Esc)">${icon("close")}</button><section class="ib-one" id="thread" role="dialog" aria-modal="true" aria-label="Student"></section>`;
  $(".app").append(sheet); for (const x of $$(".app>.page,.app>.nav")) x.inert = true;
  const away = () => { shut(); app.been(); }; $(".dw-bg", sheet).onclick = away; $(".dw-x", sheet).onclick = away; $(".dw-x", sheet).focus({ preventScroll: true });
}
const line1 = () => (sheet && order?.includes(open) ? order : queue().map((l) => l.id)).filter((id) => app.lead(id));
function step(n) { const ids = line1(), to = ids[ids.indexOf(open) + n]; if (to) pick(to, false, order); }
export async function pick(id, focus, list) {
  if (!id || !app.lead(id)) return;
  if (id !== open) { wise = false; if (only === "changes") only = "all"; pending?.now(); only = "all"; find = ""; seeking = false; pane = "chat"; chosen = ""; }
  open = id; thread = []; seen = new Set(); channel = channelFor(lead());
  if (app.tab() === "inbox") { paint(); drawThread(); app.been(); }
  else if (app.embedded || innerWidth <= 880) app.go("inbox");
  else { slide(); order = list || order; drawThread(); app.been(); }
  if (await load(id)) { shutter($(".ib-facts .num")); if (focus) $("#text")?.focus({ preventScroll: true }); }
}
// The list alone, on a small screen.
export function list() { open = null; drawThread(); paint(); }
// Opening a student is the only request that returns their messages, and it is always logged.
async function load(id) {
  const seq = ++loadSeq;
  try {
    const r = await A.api("GET", "/lead/" + id); if (seq !== loadSeq || open !== id) return;
    thread = [...r.events, ...thread.filter((e) => e.id > (r.events.at(-1)?.id || 0))]; app.merge(r.lead); drawEvents(); paint();
    return true;
  } catch (e) { app.trouble(e); }
}
function drawThread() {
  const el = $("#thread"), l = open && lead(); if (!el) return;
  el.parentElement.classList.toggle("reading", !!l);
  if (!l) { el.innerHTML = `<div class="ib-empty">${LETTER}<b>Pick a student on the left</b><p>You will see every call, message and visit here.</p></div>`; return; }
  // The conversation in the middle, the person on the right, the way every shared inbox lays it out.
  el.innerHTML = `<header class="lc"><div class="lc-nav"><button type="button" id="prev1">${icon("back")}Prev</button><span id="nth"></span><button type="button" id="next1">Next${icon("back")}</button><button type="button" id="more1" aria-expanded="${wide}" aria-controls="fields">${wide ? "Show less" : "Show more"}</button></div>
    <div class="lc-top"><div class="ib-head"><button class="ib-back" id="back" aria-label="Back to the list">${icon("back")}</button>${avatar(l.name)}<div class="lc-who"><h2 id="nm">${esc(l.name)}</h2><p class="lc-rate"><select id="stg1" aria-label="Stage"></select><span id="rate1"></span></p><p class="ib-facts"><span>${esc(l.roll)}</span><span class="num">${icon("lock")}<span>${hidden(l)}</span></span></p></div></div><p class="lc-own">${avatar(app.staffName(l.owner))}<span>${esc(app.staffName(l.owner))}</span></p></div>
      <dl class="lc-f" id="fields"></dl>
      <div class="ib-acts" role="toolbar" aria-label="What to do"><button type="button" id="call">${icon("call")}<span>Call</span></button><button type="button" id="video">${icon("video")}<span>Video</span></button><button type="button" id="later">${icon("clock")}<span>Call later</span></button><button type="button" id="wa1">${icon("whatsapp")}<span>WhatsApp</span></button><button type="button" id="note1">${icon("note")}<span>Add note</span></button><button type="button" id="docs1">${icon("file")}<span>Files</span></button><button type="button" id="iqb">${icon("spark")}<span>Ask AI</span></button><button type="button" id="info">${icon("people")}<span>Details</span></button><button type="button" id="untall" title="Show the top again (Esc)">${icon("down1")}<span>Show top</span></button></div></header>
    <div class="lc-body"><div class="ib-talk"><section class="iq" id="iq" aria-label="Student summary" hidden></section><div class="ib-kinds" id="kinds" role="toolbar" aria-label="Show in the chat"></div><div id="notices"></div>
    <div class="ib-chat"><div class="ib-log"><div class="events" id="events" role="region" aria-label="Conversation" tabindex="0"></div><button type="button" id="latest" class="btn line" hidden>Jump to newest</button><p id="typing" aria-live="polite"></p></div>
      <form class="ib-send" id="composer"><div id="suggest"></div>
        <div class="ib-way"><div class="ib-by" role="radiogroup" aria-label="Send by">${["whatsapp", "sms", "email", "chat", "note"].map((c) => `<label title="${CH[c]}" data-ch="${c}"><input type="radio" name="ch" value="${c}" ${c === channel ? "checked" : ""}><span>${icon(c)}<i>${CH[c]}</i></span></label>`).join("")}</div><p id="hint"></p></div>
        <p class="ib-rule" id="rule" hidden></p><div class="byline" id="byline" aria-live="polite"></div><div class="ib-ready" id="ready" hidden></div>
        <div class="ib-box"><textarea id="text" rows="1" maxlength="1000" aria-label="Message"></textarea><div class="ib-bar"><button type="button" class="aiw" id="aiw"></button><button type="button" class="savedb" id="saved" title="Saved replies. You can also type /">${icon("note")}<span>Saved replies</span></button><span id="count"></span><button class="btn main send" aria-label="Send">${icon("send")}<span>Send</span></button></div></div>
        <p class="err" id="cerr" role="alert"></p><div id="after"></div></form></div></div>
    <aside class="ib-info" aria-label="Student details"><button type="button" class="btn line" id="chatback">${icon("back")}Back to the chat</button><nav id="path" aria-label="Stage"></nav><div id="brief"></div><div class="ib-details" id="side"></div></aside></div>`;
  const show = (k) => { pane = k; el.dataset.pane = k; };
  show(pane); $("#info").onclick = () => show("details"); $("#chatback").onclick = () => show("chat");
  $("#back").onclick = () => { list(); app.been(); };
  $("#prev1").onclick = () => step(-1); $("#next1").onclick = () => step(1);
  $("#more1").onclick = (e) => { wide = !wide; e.target.textContent = wide ? "Show less" : "Show more"; e.target.setAttribute("aria-expanded", wide); drawTop(); };
  $("#stg1").onchange = (e) => { const to = e.target.value; e.target.value = lead().stage; e.target.blur(); app.moveTo(l.id, to); };
  const by = (ch) => { talkOn(ch); $("#text").focus(); };
  $("#wa1").onclick = () => by("whatsapp"); $("#note1").onclick = () => by("note"); $("#iqb").onclick = () => { wise = !wise; show("chat"); drawIq(); };
  $("#docs1").onclick = () => { show("details"); const p = $("#side .pp", el); if (!p) return toast("No documents are needed here.", "look"); p.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" }); p.classList.remove("ping"); void p.offsetWidth; p.classList.add("ping"); };
  $("#call").onclick = () => ring("call"); $("#video").onclick = () => ring("video"); $("#later").onclick = () => later(lead());
  $$("[name=ch]", el).forEach((r) => (r.onchange = () => { channel = r.value; hint(); }));
  const ev = $("#events"), latest = $("#latest"), away = () => ev.scrollHeight - ev.scrollTop - ev.clientHeight;
  let stick = true;
  ev.onscroll = () => { latest.hidden = away() < 160; stick = away() < 40; };
  // Notices and drafts change the height of the conversation. Someone reading the newest message stays on it.
  new ResizeObserver(() => { if (stick) ev.scrollTop = ev.scrollHeight; latest.hidden = away() < 160; }).observe(ev);
  latest.onclick = () => (ev.scrollTop = ev.scrollHeight);
  ev.onclick = (e) => { const b = e.target.closest("[data-pin]"); if (b) app.act(() => A.api("POST", `/lead/${l.id}/pin`, { event: +b.dataset.pin }), +b.dataset.pin ? "Pinned" : "Unpinned"); };
  composer(l); drawEvents(); drawSide(); letters(); arrive($(".ib-head .av", el));
  // Clicking into the conversation gives it the whole height. The button beside Follow up, or Esc, brings the rest back.
  const talk = $(".ib-chat", el); talk.addEventListener("pointerdown", () => tall(true));
  $("#saved").onclick = () => { const t = $("#text"); if (t.value.startsWith("/")) put(""); else if (t.value.trim()) toast("Saved replies open in an empty box. Send or clear what you wrote first."); else put("/"); };
  $("#untall").onclick = () => tall(false);
  // Moving the mouse out of the conversation brings the top back. Only a click makes it tall, never hovering.
  let out; talk.onpointerleave = (e) => { if (e.pointerType === "mouse" && !e.buttons) out = setTimeout(() => tall(false), 140); };
  talk.onpointerenter = () => clearTimeout(out);
}
export function tall(yes) {
  const a = $(".app"), top = $(".top"); if (!a || a.classList.contains("inchat") === yes) return;
  if (yes) a.style.setProperty("--top", top.offsetHeight + "px");
  a.classList.toggle("inchat", yes); top.inert = yes;
}

// ---------- writing ----------
function composer(l) {
  const box = $("#text");
  box.value = drafts.get(l.id) || ""; pen = writer(app, lead, { box, bar: $("#byline"), button: $("#aiw"), send: $(".send"), channel: () => channel });
  box.oninput = () => {
    drafts.set(l.id, box.value); letters(); slash();
    box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 168) + "px"; $("#cerr").textContent = "";
    if (channel === "chat" && lead()?.online && Date.now() - told > 2500) { told = Date.now(); app.line()?.send({ t: "type", id: open }); }
  };
  box.onkeydown = (e) => {
    // Ctrl and Enter: send, and open whoever is next in line.
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && box.value.trim() && !box.value.startsWith("/")) { e.preventDefault(); const n = queue().find((x) => x.wait && x.id !== l.id); $("#composer").requestSubmit(); return n && !$("dialog") && pick(n.id, true); }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); const pickd = box.value.startsWith("/") && $("#suggest button"); pickd ? pickd.click() : $("#composer").requestSubmit(); }
    if (e.key === "Escape") { box.blur(); tall(false); }
  };
  if (box.value) requestAnimationFrame(() => { box.style.height = Math.min(box.scrollHeight, 168) + "px"; }); // a reply that was put there for them shows whole
  $("#composer").onsubmit = (e) => {
    e.preventDefault(); if (box.classList.contains("thinking")) return;
    const tpl = $("#composer").classList.contains("fixed") ? chosen : "", text = tpl ? template(tpl, l, app.S.me.name) : box.value.trim(), via = channel; if (!text) return box.focus(); if (busy || pending) return;
    if (!app.embedded && ["whatsapp", "sms"].includes(via) && lateHour()) return app.sure("It is late", `It is ${clock(Date.now())}. ${esc(first(l))}’s phone will buzz now. Send it anyway?`, "Send anyway", async () => deliver(l, via, text, tpl));
    if (app.embedded || via === "note" || via === "chat") return deliver(l, via, text, tpl);
    if (!tpl) { box.value = ""; pen.quiet(); pen.face(); drafts.delete(l.id); } $("#cerr").textContent = "";
    pending = undoable($("#after"), `Sending to ${first(l)} by ${CH[via]}`,
      () => { pending = null; deliver(l, via, text, tpl); },
      () => { pending = null; if (tpl) return; drafts.set(l.id, text); if (open === l.id && $("#text")) { $("#text").value = text; $("#text").focus(); pen.face(); } });
  };
}
async function deliver(l, via, text, tpl) {
  busy = true;
  // A real email takes a few seconds to leave, so the screen says what is happening.
  const slow = setTimeout(() => { if (open === l.id && $("#after")) $("#after").innerHTML = `<p class="going" role="status">Sending by ${CH[via]}…</p>`; }, 400);
  try {
    await A.api("POST", `/lead/${l.id}/send`, { channel: via, ...(tpl ? { template: tpl } : { text }) });
    if (!tpl) drafts.delete(l.id); if (open === l.id && $("#text")?.value.trim() === text) { $("#text").value = ""; pen.quiet(); $("#text").style.height = "auto"; }
    if ($("#cerr")) $("#cerr").textContent = ""; letters();
    if (via !== "note") { count("sent", l.id); offerNext(l.id); }
  } catch (err) {
    if (["locked", "network", "device"].includes(err.gate) || err.status === 401) app.trouble(err);
    else { if (!tpl) drafts.set(l.id, text); if (open === l.id && $("#cerr")) { if (!tpl) $("#text").value = text; $("#cerr").textContent = err.message; } else toast(err.message, "bad"); }
  }
  clearTimeout(slow); $(".going")?.remove();
  busy = false;
}
export const answered = (id) => count("sent", id);
const count = (kind, id) => tally(app.S.me.id, (t) => { t[kind]++; if (!t.who.includes(id)) t.who.push(id); });
// After a reply, the next person who is waiting is one press away.
function offerNext(done) {
  const el = $("#after"), n = app.S.me.role === "counsellor" && queue().find((l) => l.wait && l.id !== done); if (!el) return;
  el.innerHTML = n ? `<button type="button" class="btn line nextup">Next: ${esc(first(n))}, waiting ${esc(waited(n.wait).toLowerCase())}</button>` : "";
  if (n) $(".nextup", el).onclick = () => pick(n.id, true);
}
function letters() {
  const el = $("#count"), v = $("#text")?.value || ""; if (!el) return;
  el.textContent = !v || v.startsWith("/") ? "" : channel === "sms" ? `${v.length} letters, ${smsParts(v)} SMS` : v.length > 700 ? `${v.length} of 1000` : "";
}
function suggestions() {
  const l = lead(), came = l?.wait && l.wch !== "file" ? thread.filter((e) => e.dir === "in").reverse() : [], rang = came[0]?.text === "Missed call", last = came.find((e) => e.text !== "Missed call") || came[0];
  // After a missed call, the answer to what they had written before it, with a sorry in front.
  const hit = !last ? [] : last === came[0] || !rang ? answers(last.text, l, app.S.left) : answers(last.text, l, app.S.left).map((t) => `Sorry we missed your call, ${first(l)}. ${t}`);
  return last && !hit.length && !thread.some((e) => e.dir === "out") ? [hello(l)] : hit.slice(0, 2);
}
// What the AI wrote is used only while the conversation is still the one it read.
const drafted = () => (ai.id === open && ai.at === thread.length ? ai : {});
const put = (text) => { const t = $("#text"); t.value = text; t.dispatchEvent(new Event("input")); t.focus(); };
function drawSuggest() {
  const el = $("#suggest"); if (!el || el.dataset.slash) return;
  const draft = !lead()?.stop && drafted().reply, list = [...(draft ? [draft] : []), ...suggestions()].slice(0, 2);
  if (el.dataset.k === list.join()) return;
  el.dataset.k = list.join();
  el.innerHTML = list.map((t) => `<button type="button" title="${t === draft ? "Written by AI. Check it before you send." : "Press to use this reply. You can change it before you send."}">${t === draft ? "<b>AI reply</b>" : "<b>Suggested</b>"}<span>${esc(t)}</span></button>`).join("");
  $$("button", el).forEach((b, i) => (b.onclick = () => put(list[i])));
  enter($$("button", el), { y: 6 });
}
// Typing / brings up the saved replies, already filled in with this student's name and course.
function slash() {
  const el = $("#suggest"), v = $("#text").value, l = lead();
  if (!v.startsWith("/")) { if (el.dataset.slash) { delete el.dataset.slash; el.dataset.k = ""; drawSuggest(); } return; }
  const list = savedOf(app.S).filter(([k, t]) => (k + " " + t).toLowerCase().includes(v.slice(1).toLowerCase())).slice(0, 12);
  el.dataset.slash = 1; el.dataset.k = "/";
  el.innerHTML = list.map(([k, t]) => `<button type="button"><b>/${esc(k)}</b> <span>${esc(fill(t, l))}</span></button>`).join("") || `<p>No saved reply has that word.</p>`;
  $$("button", el).forEach((b, i) => (b.onclick = () => put(fill(list[i][1], l))));
}
// Says what a message costs and whether it really travels, before it is sent.
const COST = { whatsapp: "About ₹0.12 a reply, after 1,000 free each month.", sms: "The phone company charges for each SMS.", email: "Free to send.", note: "Only staff can see notes." };
function hint() {
  const el = $("#hint"), l = lead(), form = $("#composer"); if (!el || !l) return;
  // A student who asked for no contact is left alone until they write again.
  const was = form.classList.contains("quiet"), box = $("#text"), rule = $("#rule"), say = (t, warn) => { el.textContent = el.title = warn ? "" : t; rule.hidden = !warn; rule.innerHTML = warn ? icon("alert") + `<span>${esc(t)}</span>` : ""; };
  form.classList.toggle("quiet", !!l.stop); $$("[name=ch]", form).forEach((r) => (r.disabled = !can(l, r.value)));
  for (const b of $$("#call,#video")) b.disabled = young(l) || (!!l.stop && !(l.chat && l.online));
  $("#later").disabled = !!l.stop || young(l); $("#wa1").disabled = !can(l, "whatsapp");
  if ($("[name=ch]:checked", form)?.disabled || (was && !l.stop)) { channel = channelFor(l); $$("[name=ch]", form).find((r) => r.value === channel).checked = true; }
  for (const [id, ch] of [["#wa1", "whatsapp"], ["#note1", "note"]]) $(id).setAttribute("aria-pressed", !wise && channel === ch);
  box.placeholder = channel === "note" ? "Write a note that only staff can see" : `Write to ${first(l)}, rough words are fine`; pen?.face();
  if (l.guest && channel === "chat") return say(`Someone typed this number on the website. Make sure it is ${first(l)} before you share anything.`, true);
  if (young(l)) return say(`Under 18. A parent has to agree first.${l.chat ? " You may answer their chat." : ""}`);
  if (l.stop) return say(l.chat ? "They asked for no contact. Someone opened a new chat with their number, and you may answer it there." : `${first(l)} asked for no contact. You can only add a note. If they write again, you can reply.`);
  const win = channel === "whatsapp" && thread.length > 0 && whatsappWindow(thread);
  say(channel === "chat" ? (l.online ? "Free, and they are on their page right now." : l.chat ? "Free. They will see it when they open their page." : "This student has not opened the web chat yet.") : (win ? win.text + " " : "") + COST[channel]); letters(); readyOnes(l, channel === "whatsapp" && thread.length > 0 && !win?.open, win);
}
// WhatsApp lets a college write freely only within 24 hours of the student's last message. After that the box gives way to the
// messages WhatsApp has approved, each with its price, and to the channels where one can still write freely.
const rupees = (n) => "₹" + n.toFixed(2);
function readyOnes(l, on, win) {
  const el = $("#ready"), form = $("#composer"), is = on && !l.stop; form.classList.toggle("fixed", is); el.hidden = !is; if (!is) return;
  const list = offered(l), t = list.find((x) => x.id === chosen) || suited(l), free = ["chat", "email", "sms"].filter((ch) => can(l, ch)).slice(0, 2); chosen = t.id;
  const k = [l.id, t.id, !!win, free].join(); if (el.dataset.k === k) return; el.dataset.k = k;
  el.innerHTML = `<p>${icon("clock")}<span>${win ? `${esc(first(l))} last wrote on WhatsApp over 24 hours ago` : `${esc(first(l))} has not written on WhatsApp yet`}, so it takes only these ready messages.${free.length ? " Write freely by " : ""}${free.map((ch) => `<button type="button" data-by="${ch}">${ch === "sms" ? "SMS" : CH[ch].toLowerCase()}</button>`).join(" or ")}</span></p>
    <div class="opts" role="group" aria-label="Ready messages">${list.map((x) => `<button type="button" aria-pressed="${x === t}" data-tpl="${x.id}">${esc(x.name)}</button>`).join("")}</div>
    <blockquote>${esc(template(t.id, l, app.S.me.name))}</blockquote><footer><span>${rupees(PRICE[t.kind])} for this message, before tax</span><button class="btn main">${icon("send")}Send</button></footer>`;
  $$("[data-tpl]", el).forEach((b) => (b.onclick = () => { chosen = b.dataset.tpl; readyOnes(l, on, win); $(`[data-tpl="${chosen}"]`, el).focus(); }));
  $$("[data-by]", el).forEach((b) => (b.onclick = () => { $(`[name=ch][value="${b.dataset.by}"]`, form).click(); $("#text").focus(); }));
}
function typing(yes) {
  const el = $("#typing"); if (!el) return;
  const box = $("#events"), low = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  clearTimeout(typer); el.textContent = yes ? `${first(lead())} is typing…` : ""; if (low) box.scrollTop = box.scrollHeight;
  if (yes) typer = setTimeout(() => typing(false), 3500);
}

// ---------- the conversation ----------
// One tick: sent. Two: it reached their phone. Two in colour: they have read it.
const TICKS = { 2: ["checks", "Delivered"], 3: ["checks", "Read"], [-1]: ["alert", "Not delivered"] };
const tick = (e) => { if (e.dir !== "out" || e.ch === "note" || CALLS.includes(e.ch)) return ""; const [pic, says] = TICKS[e.st] || ["check", "Sent"]; return `<i class="tk" data-tick="${e.id}" data-st="${e.st || 0}" title="${says}" role="img" aria-label="${says}">${icon(pic)}${e.st === -1 ? says : ""}</i>`; };
const ticks = () => $$("[data-tick]").forEach((x) => { const e = thread.find((y) => y.id === +x.dataset.tick); if (e && String(e.st || 0) !== x.dataset.st) x.outerHTML = tick(e); });
const CALLS = ["call", "video", "walkin", "file"], kind = (ch) => (["call", "video"].includes(ch) ? "call" : ch === "form" ? "chat" : ch);
// Everything a student ever sent is on one timeline. These chips narrow it to one channel, and the glass looks for a word.
const KINDS = [["whatsapp", "WhatsApp"], ["sms", "SMS"], ["email", "Email"], ["chat", "Website"], ["call", "Calls"], ["walkin", "Visits"], ["file", "Documents"], ["note", "Notes"]];
function drawKinds() {
  const el = $("#kinds"); if (!el) return;
  const log = !!thread.length, has = KINDS.map(([k, n]) => [k, n, thread.filter((e) => e.ch !== "system" && kind(e.ch) === k).length]).filter(([, , n]) => n), k = JSON.stringify([has, only, seeking, open]); if (el.dataset.k === k) return;
  el.dataset.k = k; el.hidden = !log && !seeking;
  el.innerHTML = seeking ? `<label>${icon("search")}<input type="search" id="look1" placeholder="Find a word in this conversation" aria-label="Find a word in this conversation" value="${esc(find)}"></label><button type="button" data-seek title="Close" aria-label="Close the search">${icon("close")}</button>`
    : `<button type="button" data-kind="all" aria-pressed="${only === "all"}">Activity</button>${has.map(([id, name, n]) => `<button type="button" data-kind="${id}" data-ch="${id}" aria-pressed="${only === id}">${icon(id)}${name}<em>${n}</em></button>`).join("")}<button type="button" data-kind="changes" aria-pressed="${only === "changes"}">${icon("pulse")}Changes</button><button type="button" data-seek title="Find a word in this conversation" aria-label="Find a word in this conversation">${icon("search")}</button>`;
  $$("[data-kind]", el).forEach((b) => (b.onclick = () => { only = b.dataset.kind; seen.clear(); drawEvents(); }));
  $("[data-seek]", el).onclick = () => { seeking = !seeking; find = ""; if (only === "changes") only = "all"; drawEvents(); $("#look1")?.focus(); };
  const box = $("#look1", el); if (box) { box.oninput = () => { find = box.value.trim().toLowerCase(); drawEvents(); }; box.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); $("[data-seek]", el).click(); } }; }
}
function drawEvents() {
  const el = $("#events"), l = lead(); if (!el || !l) return;
  drawKinds(); $("#thread").toggleAttribute("data-log", only === "changes"); if (only === "changes") return changes(el, l);
  const fits = (e) => (only === "all" || kind(e.ch) === only) && (!find || e.text.toLowerCase().includes(find)), asks = l.wait && [...thread].reverse().find((e) => e.dir === "in");
  let d = "", html = "";
  const list = thread.filter(fits), said = (e) => e && e.ch !== "system" && !CALLS.includes(e.ch);
  for (const [i, e] of list.entries()) {
    const next = list[i + 1], last = !said(next) || next.who !== e.who || next.dir !== e.dir || (next.ch === "note") !== (e.ch === "note") || day(next.ts) !== day(e.ts); // the face is shown once, beside the last of a run
    if (day(e.ts) !== d) html += `<h3>${(d = day(e.ts))}</h3>`;
    const by = esc(e.dir === "in" ? e.who.split(" ")[0] : e.who), sim = e.sim ? ", simulated" : "", foot = `${CH[e.ch]} · ${by} · ${clock(e.ts)}${e.sim ? " · simulated" : ""}`, pin = e.ch === "note" ? `<button type="button" data-pin="${l.pin === e.id ? 0 : e.id}">${l.pin === e.id ? "Unpin" : "Pin to top"}</button>` : "";
    html += e.dir === "sys" && e.ch === "system" ? `<p class="ib-sys">${esc(e.text)} · ${by} · ${clock(e.ts)}</p>`
      : CALLS.includes(e.ch) ? `<article data-ev="${e.id}" data-ch="${e.ch}" class="ib-fact${e.ch === "call" && /^Missed/.test(e.text) ? " missed" : ""}" title="${foot}">${icon(e.ch)}<p>${esc(e.text)}</p><footer>${e.ch === "file" ? "sent by " : ""}${by}, ${clock(e.ts)}${sim}</footer>${e.ch === "file" ? `<button type="button" class="link" data-look="${kindOf(e.text)}">View</button>` : ""}</article>`
      : `<article data-ev="${e.id}" data-ch="${e.ch}" class="ib-ev ${e.ch === "note" ? "note" : e.dir} ${last ? "last" : ""}">${last ? avatar(e.dir === "in" ? l.name : e.who) : ""}<div class="bub"><p>${esc(e.text)}</p><footer title="${foot}">${e.ch === "note" ? `Note by ${by}` : CH[e.ch]}, ${clock(e.ts)}${sim}${tick(e)}${pin}</footer></div>${e.dir === "in" && !l.stop && !over(l) ? queueing.grip("say:" + e.id, "this message") : ""}${e === asks ? `<b class="late1">${/now/i.test(waited(l.wait)) ? "Waiting for a reply" : `No reply for ${waited(l.wait).toLowerCase()}`}</b>` : ""}</article>`;
  }
  el.innerHTML = html || `<p class="none">${find ? "Nobody wrote that here." : "Nothing of this kind yet."}</p>`;
  $$("[data-look]", el).forEach((b) => (b.onclick = () => view(l, b.dataset.look, app)));
  drawBrief(); drawSuggest(); drawNotices(); hint(); el.scrollTop = el.scrollHeight;
  const news = $$("[data-ev]", el).filter((x) => !seen.has(x.dataset.ev));
  enter(news.slice(-6), { y: 12, step: 35 });
  news.forEach((x) => seen.add(x.dataset.ev));
}
// Every change to the record, one line each: what it was, what it is now, who and when.
async function changes(el, l) {
  const say = (x, v) => (!v ? "empty" : x.field === "Follow-up" || x.field === "Contact stopped" ? `${day(+v)}, ${clock(+v)}` : v), draw = () => {
    if (only !== "changes" || open !== l.id || !$("#events")) return;
    $("#events").innerHTML = `<ul class="chg">${past[l.id].map((x) => `<li>${icon("pulse")}<span>${esc(x.field)}</span><p>${x.was === "Hidden" ? "<em>changed, never shown</em>" : `<em>${esc(say(x, x.was))}</em>${icon("arrow")}<b>${esc(say(x, x.now))}</b>`}</p><time>${ago(x.ts)}</time>${avatar(x.who)}</li>`).join("")}<li>${icon("plus")}<span>Added</span><p><em>${esc(cameBy(l.source))}</em>${icon("arrow")}<b>${esc(app.S.stages[0])}</b></p><time>${ago(l.created)}</time>${avatar(l.name)}</li></ul>`;
  };
  if (past[l.id]) draw(); else el.innerHTML = `<p class="none">Looking up the changes…</p>`;
  const r = await app.act(() => A.api("GET", `/lead/${l.id}/history`)); if (r) { past[l.id] = r.rows; draw(); }
}
// Back to the conversation, with this way of writing picked.
function talkOn(ch) {
  wise = false; drawIq(); $("#chatback").click(); if (only === "changes") { only = "all"; seen.clear(); drawEvents(); }
  const r = $(`#thread [name=ch][value=${ch}]`); if (r && !r.disabled) r.click();
}
// The summary takes the place of the conversation while it is open.
function drawIq() {
  const el = $("#iq"), l = lead(); if (!el || !l) return; el.hidden = !wise; $("#thread").toggleAttribute("data-iq", wise); $("#iqb").setAttribute("aria-pressed", wise); hint(); if (!wise) return;
  // Puts a reply in the box, on a way of writing that takes free words: never in a note, and not on a WhatsApp that is closed.
  const put1 = (t) => { for (const ch of [channel === "note" ? channelFor(l) : channel, "chat", "email", "sms"]) if (ch !== "note" && can(l, ch)) { talkOn(ch); if ($("#ready").hidden) break; } put(t); };
  iq(el, { l, thread, S: app.S, summary: drafted().summary, words: gist(l, thread), talk: talkAbout(l), reply: l.stop ? "" : drafted().reply || suggestions()[0], ask: async () => { await readIt(); drawIq(); }, close: () => { wise = false; drawIq(); $("#iqb").focus(); }, use: put1,
    act: (k) => (k === "call" ? ring("call") : k === "later" ? later(l) : k === "move" ? app.moveTo(l.id, app.S.stages[app.S.stages.indexOf(l.stage) + 1]) : put1(suggestions()[0] || "")) });
}
// Anything to know before answering: a pinned note, or a colleague on the same student.
function drawNotices() {
  const el = $("#notices"), l = lead(); if (!el || !l) return;
  const pin = l.pin && thread.find((e) => e.id === l.pin), others = peeks[l.id] || [], twin = twinOf(l, app.S.leads, app.S.lost, apart());
  el.innerHTML = (twin ? `<p class="same1">${icon("people")}<span>There is another <b>${esc(twin.name)}</b>, ${esc(twin.roll)}. Is it the same student?</span><button type="button" data-join>Yes, join them</button><button type="button" data-apart>No</button></p>` : "") + (l.phone || l.stop || over(l) ? "" : `<p class="nonum1">${icon("lock")}<span>${esc(first(l))} has not typed a phone number yet.</span><button type="button" data-ask>Show the code</button></p>`) + (others.length ? `<p class="peek1">${icon("people")}<span><b>${esc(others.join(" and "))}</b> ${others.length > 1 ? "have" : "has"} this student open too.</span></p>` : "") + (pin ? `<p>${icon("note")}<span>${esc(pin.text)}</span><button type="button" data-unpin>Unpin</button></p>` : "");
  if (twin) {
    const [keep, other] = [l, twin].sort((a, b) => a.created - b.created); // the first record stays, with its roll number
    $("[data-join]", el).onclick = () => app.sure(`Join the two records of ${esc(l.name)}?`, `Every message, call and visit of ${esc(other.roll)} moves into ${esc(keep.roll)}, on one timeline. This cannot be undone.`, "Join them", async () => { await A.api("POST", "/join", { keep: keep.id, other: other.id }); pick(keep.id); }, "Joined. One student, one timeline");
    $("[data-apart]", el).onclick = () => { localStorage.setItem(APART, JSON.stringify([...apart(), pair(l, twin)])); drawNotices(); };
  }
  const ask = $("[data-ask]", el); if (ask) ask.onclick = () => app.askNumber(l);
  const off = $("[data-unpin]", el); if (off) off.onclick = () => app.act(() => A.api("POST", `/lead/${l.id}/pin`, { event: 0 }), "Unpinned");
}
// One line to catch up on a longer conversation. The rules are always there. The AI is asked only when someone presses the button.
function drawBrief() {
  const el = $("#brief"), l = lead(), S = app.S; if (!el || !l) return;
  const a = drafted(), mind = minds(thread).sort((x, y) => y.open - x.open), family = parents(thread), text = a.summary || (thread.length > 2 && gist(l, thread)) || "", k = text + S.ai + mind.map((m) => m.topic + m.open); if (el.dataset.k === k) return;
  el.dataset.k = k;
  // Every worry they raised, with whoever on the team it was, so that nobody has to ask twice.
  const row = mind.length ? `<div class="minds" title="${esc(text)}"><b>On their mind</b>${mind.slice(0, 4).map((m) => (m.open && !l.stop ? `<button type="button" class="open" data-mind="${m.topic}"${queueing.hand(l, "mind:" + m.topic)} title="Nobody has answered this yet. Press for a ready reply, or drag it onto the next follow-up">${m.topic}, not answered</button>` : `<span title="Answered. Drag it onto the next follow-up to talk about it again"${queueing.hand(l, "mind:" + m.topic)}>${icon("check")}${m.topic}</span>`)).join("")}${family ? `<span title="They mentioned a parent">${icon("people")}Parents involved</span>` : ""}</div>` : "";
  el.innerHTML = row && !a.summary ? row + (S.ai ? `<button class="btn line" id="askai">Summarise with AI</button>` : "") : text ? `<p title="${esc(text)}"><b>${a.summary ? "AI summary" : "In short"}</b> ${esc(text)}</p>${S.ai && !a.summary ? `<button class="btn line" id="askai">Summarise with AI</button>` : ""}${a.summary ? `<small>No number, email or known name was sent. Check it before you rely on it. <button type="button" class="link2" id="aisent">See what the AI was sent</button></small>` : ""}` : "";
  if (a.summary) wipe($("#brief p"));
  if ($("#aisent")) $("#aisent").onclick = () => modal(`<h2>What the AI was sent</h2><p>This, and nothing else. Names, numbers and emails were taken out first.</p><pre class="sent1" tabindex="0">${esc(a.sent)}</pre>`);
  $$("[data-mind]", el).forEach((b) => (b.onclick = () => put(readyFor(b.dataset.mind, l))));
  if ($("#askai")) $("#askai").onclick = (e) => { e.target.disabled = true; e.target.textContent = "Reading…"; readIt(); };
}
async function readIt() {
    const id = open, at = thread.length;
    const r = await app.act(() => A.api("POST", `/lead/${id}/brief`));
    if (r?.summary) ai = { id, at, ...r };
    else if (r) { if (r.off === "none") app.S.ai = false; toast(r.off === "used" ? "Today’s free AI is used up. This summary follows plain rules." : "The AI did not answer. This summary follows plain rules."); }
    if (open === id && $("#brief")) { $("#brief").dataset.k = ""; drawBrief(); drawSuggest(); }
}

// ---------- stage, follow-up and details ----------
// Where the student has got to, as a short bar. Pressing a part of it moves them there.
function drawPath() {
  const el = $("#path"), l = open && lead(); if (!el || !l) return;
  const { stages, lost } = app.S, at = stages.indexOf(l.stage), next = stages[at + 1]; el.className = `s${at}`;
  el.innerHTML = l.stage === lost ? `<h3>Stage</h3><p class="bad">Not joining. ${esc(l.lost)}</p>` : `<h3>Stage<b class="st1 s${at}">${esc(l.stage)}</b></h3><ol>${stages.map((x, i) => `<li class="s${i} ${i <= at ? "past" : ""}"><button type="button" data-to="${esc(x)}" title="Move to ${esc(x)}" aria-label="${esc(x)}"${i === at ? ' aria-current="step"' : ""}></button></li>`).join("")}</ol>${next ? `<button type="button" class="btn line" data-to="${esc(next)}">Move to ${esc(next)}</button>` : ""}`;
  $$("[data-to]", el).forEach((b) => (b.onclick = () => app.moveTo(l.id, b.dataset.to)));
}
const setDue = (l, t, ok = "Follow-up set", visit) => app.act(() => A.api("POST", `/lead/${l.id}/due`, { due: t, ...(visit && { visit }) }), ok);
function later(l) { modal(`<h2>When will you get back to ${esc(first(l))}?</h2><p>They come back to the top of your Home page at that time.</p>${times()}`, (d, close) => pickTime(d, (t) => { close(); setDue(l, t); })); }
const date = (t) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
// Under the name: the stage, the chance of joining, and the first things to know. Contact details are said to be there, and never shown.
function drawTop() {
  const l = open && lead(), S = app.S, pick1 = $("#stg1"); if (!l || !pick1) return;
  if (document.activeElement !== pick1) { pick1.innerHTML = [...S.stages, S.lost].map((x) => `<option ${x === l.stage ? "selected" : ""}>${esc(x)}</option>`).join(""); pick1.className = `s${S.stages.indexOf(l.stage)}`; }
  $("#rate1").innerHTML = over(l) ? "" : stars(l, S);
  const safe = (v) => (v ? `<span class="hid1">${icon("lock")}Hidden</span>` : "<i>Not given yet</i>"), when = l.due ? `${day(l.due)}, ${clock(l.due)}` : "";
  $("#fields").innerHTML = [["call", "Phone", safe(l.phone)], ["email", "Email", safe(l.email)], ["file", "Roll number", esc(l.roll)], ["cap", "Course", `<mark>${esc(l.course)}</mark>`], ["home", "City", esc(l.city || "")], ["chat", "Language", esc(l.lang)], ["hub", "Came by", esc(cameBy(l.source))], ["clock", "Next follow-up", esc(when)]].slice(0, wide ? 8 : 4).map(([p, k, v]) => `<div><dt>${icon(p)}${k}</dt><dd>${v || "<i>Empty</i>"}</dd></div>`).join("");
  const ids = line1(), at = ids.indexOf(open); $("#nth").textContent = at < 0 ? "" : `${at + 1} of ${ids.length}`; $("#prev1").disabled = at < 1; $("#next1").disabled = at < 0 || at === ids.length - 1;
}
function drawSide() {
  drawPath(); drawTop(); hint();
  const el = $("#side"), l = open && lead(), S = app.S, boss = S.me.role === "manager"; if (!el || !l) return;
  if ((el.contains(document.activeElement) && document.activeElement.matches("select,input")) || (el.dataset.of === l.id && picking(el))) return; // do not redraw under their hands
  el.dataset.of = l.id;
  const h = score(l, S.stages), asked = topics(thread.filter((e) => e.dir === "in" && e.ch !== "file").map((e) => e.text).join(" "));
  el.innerHTML = `<section class="due1"><h3>${icon("clock")}Next follow-up</h3>${l.stop ? `<p>None. They asked for no contact.</p>` : `<p class="lead1 ${isLate(l) ? "bad" : ""}">${l.due ? `${day(l.due) === "Today" ? "Today" : new Date(l.due).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${clock(l.due)}` : "Not planned"}</p>${queueing.box(l)}${times(true)}${over(l) ? "" : `<button class="btn line" id="visit">${icon("walkin")}Book a campus visit</button>`}`}</section>
    ${l.stage === S.lost ? "" : papersBox(l)}
    <section class="who1"><h3>${icon("people")}Student</h3><dl><dt class="dup">Course</dt><dd class="dup">${esc(l.course)}</dd><dt class="dup">Language</dt><dd class="dup">${esc(l.lang)}</dd>${l.city ? `<dt class="dup">City</dt><dd class="dup">${esc(l.city)}</dd>` : ""}<dt>Came by</dt><dd>${esc(cameBy(l.source))}${l.via ? `<small>${esc(PLACES[l.via])}</small>` : ""}</dd>${asked.length ? `<dt>Asked about</dt><dd>${esc(asked.join(", "))}</dd>` : ""}
      ${["Applied", "Enrolled"].includes(l.stage) ? `<dt>Fee</dt><dd>${l.fee ? `Received ${day(l.fee).toLowerCase()}` : "Not received yet"}</dd>` : ""}<dt>Counsellor</dt><dd>${S.me.role === "counsellor" ? esc(app.staffName(l.owner)) : `<select id="own" aria-label="Counsellor, with the students each one has" title="The number is how many students each one has">${S.staff.filter((s) => s.role === "counsellor").map((s) => `<option value="${s.id}" ${s.id === l.owner ? "selected" : ""}>${esc(s.name)} (${held(S, s.id)})</option>`).join("")}</select>`}<small>${esc(l.why)}</small></dd>
      <dt>Agreed to contact</dt><dd>${l.stop ? `<span class="bad">Withdrawn on ${date(l.stop)}</span>` : l.consent?.when ? `${date(l.consent.when)}<small>${esc(l.consent.how)}${l.consent.words ? `: “${esc(l.consent.words)}”` : ""}</small>` : "Not recorded"}</dd>${l.consent?.minor ? `<dt>Under 18</dt><dd>${l.consent.parent ? `Their ${l.consent.parent.rel} agreed<small>${date(l.consent.parent.when)}</small>` : `<span class="warn">Waiting for a parent</span>`}</dd>` : ""}</dl><button class="btn line" id="edit">Edit details</button></section>
    ${over(l) ? "" : `<section class="odds1"><h3>${icon("chart")}Chance of joining</h3><p class="lead1"><span class="heat1 ${h.label.toLowerCase()}">${h.label}</span>${h.points} out of 100</p><ul class="why1">${h.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></section>`}
    <section><h3>More</h3><div class="links">${over(l) ? "" : `<button id="nojoin">Mark as not joining</button>`}<button id="past">See every change</button>${boss ? `<button id="looked">See who opened this student</button>` : ""}${l.stop ? "" : `<button id="nocall">They asked for no contact</button>`}${boss ? `<button id="wipe" class="bad">Erase this student</button>` : ""}</div></section>`;
  pickTime(el, (t) => { el.dataset.of = ""; setDue(l, t); }); bindPapers(el, l, app, channelFor(l)); queueing.wire(el, l);
  const on = (id, fn) => { const b = $("#" + id, el); if (b) b.onclick = fn; };
  on("visit", () => { const via = channelFor(l) === "note" ? "whatsapp" : channelFor(l); visit(first(l), via, async (text, at) => { await deliver(l, via, text); await setDue(l, at, "Visit booked", true); }); });
  on("looked", () => app.go("security", { part: "log", lead: l.id })); on("edit", () => edit(l)); on("nojoin", () => app.moveTo(l.id, S.lost));
  on("nocall", () => app.sure(`Did ${esc(first(l))} ask for no contact?`, `Nobody here can message or call them after this. Only ${esc(first(l))} can start it again, by writing to you.`, "Yes, stop all contact", () => A.api("POST", `/lead/${l.id}/stop`), "Saved. They will be left alone."));
  on("wipe", () => app.sure(`Erase ${esc(l.name)}?`, "Do this only when the student has asked for it. Their name, number, email and every message are deleted for good. Nobody can bring them back.", "Erase for good", () => A.api("POST", `/lead/${l.id}/erase`), "Erased"));
  on("past", async () => {
    const r = await app.act(() => A.api("GET", `/lead/${l.id}/history`)); if (!r) return;
    const show = (x, v) => (!v ? "nothing" : x.field === "Follow-up" || x.field === "Contact stopped" ? `${day(+v)}, ${clock(+v)}` : v);
    modal(`<h2>Every change</h2>${r.rows.length ? `<ul class="past">${r.rows.map((x) => `<li><b>${esc(x.field)}</b><span>${x.was === "Hidden" ? "changed (never shown)" : `<s>${esc(show(x, x.was))}</s> to ${esc(show(x, x.now))}`}</span><em>${esc(x.who)}, ${day(x.ts)}, ${clock(x.ts)}</em></li>`).join("")}</ul>` : "<p>Nothing has been changed yet.</p>"}`);
  });
  const own = $("#own", el); if (own) own.onchange = () => { own.blur(); app.act(() => A.api("POST", "/assign", { lead: l.id, to: own.value }), `Moved to ${app.staffName(own.value)}`); };
}
function edit(l) {
  const S = app.S, sel = (n, o, v) => `<select name="${n}">${[...new Set([v, ...o])].map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
  modal(`<h2>${esc(l.name)}</h2><form class="form"><label>Name<input name="name" required minlength="2" maxlength="60" value="${esc(l.name)}" autocomplete="off"></label><div class="two"><label>Course${sel("course", S.courses, l.course)}</label><label>Language${sel("lang", S.langs, l.lang)}</label></div><label>City<input name="city" maxlength="40" value="${esc(l.city)}" autocomplete="off"></label>
    ${l.stop ? "" : `<p class="nonum">${icon("lock")}<span>Only ${esc(first(l))} can type a phone number or an email. ${l.phone || l.email ? "Is something wrong? Send them a private link, and they correct it themselves from home." : "Nothing is on file yet."}</span></p>${l.phone || l.email ? `<div class="opts lnk" role="group" aria-label="Send them a link">${["whatsapp", "sms", "email"].filter((c) => (c === "email" ? l.email : l.phone)).map((c) => `<button type="button" data-link="${c}">${icon(c)}Send a link by ${CH[c]}</button>`).join("")}</div>` : `<button type="button" class="btn line wide" id="askn">Let them type it now</button>`}`}<button class="btn main wide">Save</button><p class="err" role="alert"></p></form>`, (d, close) => {
    const ask = $("#askn", d); if (ask) ask.onclick = () => { close(); app.askNumber(l); };
    $$("[data-link]", d).forEach((b) => (b.onclick = async () => { b.disabled = true; try { const r = await A.api("POST", `/lead/${l.id}/link`, { channel: b.dataset.link }); close(); r.link ? sentLink(l, r.link, b.dataset.link) : toast(`${first(l)} has the link`, "good"); } catch (x) { b.disabled = false; x.gate ? (close(), app.trouble(x)) : ($(".err", d).textContent = x.message); } }));
    $("form", d).onsubmit = async (e) => { e.preventDefault(); try { await A.api("POST", `/lead/${l.id}/edit`, Object.fromEntries(new FormData(e.target))); close(); toast("Saved"); } catch (x) { x.gate ? (close(), app.trouble(x)) : ($(".err", d).textContent = x.message); } };
  });
}
const sentLink = (l, link, by) => modal(`<h2>${esc(first(l))} has a private link</h2><p>They open it at home and type the right number or email. It works once, until this time tomorrow, and nobody here ever sees the link or the number.</p><p>${CH[by]} is simulated in this demo, so you can open it yourself and be ${esc(first(l))}.</p><a class="btn main wide" href="${esc(link)}" target="_blank" rel="noopener" data-x>Open the student’s page</a>`);
export const ring = (ch = "call") => { const l = lead(); if (!l || $("#call")?.disabled) return; if (!l.phone && !l.online) return app.askNumber(l); startCall({ lead: l, channel: ch, talk: talkAbout(l), line: app.line(), relay: () => A.api("GET", "/ice").then((r) => r.ice, () => []), fail: (t) => toast(t, "bad"), finish: async (r, done) => {
  if (!(await app.act(() => A.api("POST", `/lead/${l.id}/call`, r), done))) return;
  count("calls", l.id);
  if (!app.embedded) outcome(first(l), async (how, note, due) => {
    await app.act(() => A.api("POST", `/lead/${l.id}/send`, { channel: "note", text: `Call outcome: ${how}${note ? ". " + note : ""}` }), "Saved");
    if (due) await setDue(l, due, "Follow-up set for tomorrow, 10 am");
  });
} }); };

// What to say on the call: what is still open first, with a line ready for it.
function talkAbout(l) {
  const all = minds(thread), open1 = all.filter((m) => m.open).slice(0, 3), done = all.filter((m) => !m.open).map((m) => m.topic);
  const queued = queueing.toCover(l); if (!all.length && !queued.length) return "";
  return `<section class="cb-talk">${queued.length ? `<h3>You queued these</h3><ul>${queued.map((x) => `<li><b>${esc(queueing.called(l, x.k))}</b></li>`).join("")}</ul>` : ""}<h3>${open1.length ? "Answer these" : "Nothing is unanswered"}</h3>${open1.length ? `<ul>${open1.map((m) => `<li><b>${m.topic}</b>${esc(readyFor(m.topic, l))}</li>`).join("")}</ul>` : ""}${done.length ? `<p>Already answered: ${esc(done.join(", "))}</p>` : ""}${parents(thread) ? "<p>Their parents are part of this. Offer to speak to them too.</p>" : ""}</section>`;
}
// Another page has a message ready for a student.
export async function write(id, text) { drafts.set(id, text); await pick(id, true); if (open === id && channel === "whatsapp" && !whatsappWindow(thread)?.open) $("#ready [data-by]")?.click(); }

// The keys that work on this page.
export function key(k) {
  if (k === "j" || k === "k") { const q = queue(), i = q.findIndex((l) => l.id === open), n = q[i < 0 ? 0 : Math.min(q.length - 1, Math.max(0, i + (k === "j" ? 1 : -1)))]; if (n && n.id !== open) pick(n.id); return true; }
  if (k === "r") { $("#text")?.focus(); return true; }
  if (k === "n") { const r = $('[name=ch][value="note"]'); if (r) { r.click(); $("#text").focus(); } return true; }
  if (k === "c") { ring("call"); return true; }
}
