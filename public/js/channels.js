// Every channel on one page: which of them really work, how much came through, and a test for each. On the right, the gateway
// itself: each message as it passes, with its signature checked. A second part holds what a college puts on its website and walls.
import { $, $$, esc, icon, modal, clock, calm, ago, CH } from "./ui.js";
import { span } from "./boss.js";
import { topics, savedOf } from "./insights.js";
import { sound } from "./sound.js";
import { hub, pulse } from "./hub.js";
import { enter } from "./anim.js";
import { TEMPLATES, BLANKS, PRICE, PLACES, REPLIES } from "./templates.js";
import * as A from "./api.js";
import qrcode from "./qrcode.mjs";

let part = "live", data = null, asking = false, busy = false, steps = "", place = "fair", tried = null, app;
export const forget = () => { part = "live"; data = null; steps = ""; tried = null; };
export const open = (p) => (part = p);
export const code = (text) => { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); };
const page = (path) => `${location.origin}/${path}/${A.office}`, wait = (ms) => new Promise((ok) => setTimeout(ok, calm ? 0 : ms));

// What is real and what is not, in one line each. Nothing here claims more than the app does.
const LIST = (S) => [
  ["whatsapp", S.real.whatsapp, S.real.whatsapp ? "Connected to the college’s own business number" : "Ready for a WhatsApp Business number"],
  ["call", true, "Real in the browser. Phone lines: test mode"],
  ["sms", false, "Ready for any SMS company"],
  ["email", !!S.mail || S.real.email, S.mail ? "Real. Write to this office and answer from here" : "Ready for the college’s own mailbox"],
  ["chat", true, "Real, on the student’s page and any website"],
  ["video", true, "Real, from browser to browser"],
  ["walkin", true, "Real. They scan a code at the desk"],
  ["form", true, "Real, from the website, posters and fairs"],
];
const TITLE = { ...CH, call: "Calls", walkin: "Walk-ins", form: "Enquiry form" };

export function heard(m) {
  if (!data) return;
  if (m.t === "refused") { data.refused++; data.flow.unshift({ ts: m.ts, id: "no" + m.ts, ch: m.ch, bad: 1 }); pulse(m.ch, "in", true); }
  for (const e of m.flow || []) if (!data.flow.some((x) => x.id === e.id)) {
    data.flow.unshift({ ...e, lead: m.lead.id, name: m.lead.name, roll: m.lead.roll }); const c = data.channels[e.ch]; if (c) c[e.dir]++; if (Date.now() - e.ts < 2e4) pulse(e.ch, e.dir);
  }
  data.flow.length = Math.min(data.flow.length, 40);
}
async function fetchAll() {
  asking = true; try { data = await A.api("GET", "/channels"); } catch (e) { app.trouble(e); data = null; } asking = false;
  if (app.tab() === "channels" && data) app.redraw();
}

export function drawChannels(host, S, tools, first) {
  app = tools; const boss = ["lead", "manager"].includes(S.me.role), parts = [["live", "Live"], ["website", "Website and posters"], ["messages", "Works by itself"]];
  if (first && !asking) fetchAll();
  if (!boss) part = "live";
  if ($(".cn", host)?.dataset.part !== part) { host.innerHTML = `<div class="cn" data-part="${part}">${boss ? `<nav class="lt" aria-label="Channels">${parts.map(([k, n]) => `<button data-part="${k}" aria-current="${k === part ? "page" : "false"}">${n}</button>`).join("")}</nav>` : ""}<div class="cn-in"></div></div>`; first = true; }
  $$(".lt button", host).forEach((b) => (b.onclick = () => { part = b.dataset.part; app.redraw(); host.scrollTop = 0; }));
  ({ live, website, messages })[part]($(".cn-in", host), S, first);
}

// ---------- live ----------
const n = (k, d) => (data ? data.channels[k][d] : "…"), total = (d) => (data ? Object.values(data.channels).reduce((s, c) => s + c[d], 0) : "…");
const TEST = { walkin: ["Add one", "plus"], form: ["Open website", "form"], email: ["Send a real one", "email"] };
let remeasure = () => {};
function live(el, S, first) {
  const waits = data && Object.values(data.channels).map((c) => c.wait).filter((x) => x != null).sort((a, b) => a - b), list = LIST(S);
  if (!$(".hub", el)) {
    const side = (a) => `<div class="hub-side">${a.map(([k]) => `<article class="hub-c" data-ch="${k}"></article>`).join("")}</div>`;
    el.innerHTML = `<section class="hub" aria-label="Every channel, one gateway"><canvas aria-hidden="true"></canvas>${side(list.slice(0, 4))}<div class="hub-mid"><div class="hub-orb">${icon("shield")}<b>Gateway</b></div><dl class="hub-n"></dl><div class="cn-steps" aria-live="polite"></div><ol class="cn-flow" aria-label="Newest messages"></ol></div>${side(list.slice(4))}</section>
      <div class="cn-more"><b>Also try</b><button type="button" class="btn line" data-also="forge">${icon("shield")}Forged message</button><button type="button" class="btn line" data-also="stop">${icon("close")}Student writes STOP</button><button type="button" class="btn line" data-also="night">${icon("moon")}Message at 11 at night</button><button type="button" class="btn line" data-also="missed">${icon("call")}Missed call</button></div>`;
    $$("[data-also]", el).forEach((b) => (b.onclick = () => also(b.dataset.also)));
    if (steps) $(".cn-steps", el).innerHTML = steps; wireSteps(el); if (!S.demo) $(".cn-more", el).remove(); remeasure = null;
  }
  $(".hub-n", el).innerHTML = [["Came in", total("in")], ["Answered", total("out")], ["Usual wait", waits ? span(waits[Math.floor(waits.length / 2)]) : "…"], ["Forged", data ? data.refused : "…"]].map(([k, v]) => `<div><dd>${v}</dd><dt>${k}</dt></div>`).join("");
  for (const [k, on, says] of list) {
    const [text, pic] = (k !== "email" || S.mail) && TEST[k] ? TEST[k] : ["Send a test", "send"], w = data?.channels[k].wait;
    $(`.hub-c[data-ch="${k}"]`, el).innerHTML = `<i class="hub-i">${icon(k)}</i><div><h3>${TITLE[k]}<span class="tag ${on ? "here" : ""}">${on ? "Live" : "Test mode"}</span></h3><p>${says}</p></div>
      <footer><span><b>${n(k, "in")}</b> in</span><span><b>${n(k, "out")}</b> out</span>${w ? `<span title="Usual wait for an answer"><b>${span(w)}</b> wait</span>` : ""}${S.demo ? `<button type="button" class="btn ${k === "email" && S.mail ? "main" : "line"}" data-test="${k}"${busy ? " disabled" : ""} aria-label="${text}: ${TITLE[k]}">${icon(pic)}${text}</button>` : ""}</footer>`;
  }
  $$("[data-test]", el).forEach((b) => (b.onclick = () => one(b.dataset.test, S)));
  flow($(".cn-flow", el)); if (first) enter([...$$(".hub-c", el), $(".hub-orb", el)], { y: 8, step: 34 });
  remeasure ? remeasure() : (remeasure = hub($(".hub", el), () => data?.channels || {}));
}
const seen = new Set();
function flow(el) {
  if (!data) return (el.innerHTML = `<li class="none">Reading the last messages…</li>`);
  const fresh = seen.size > 0;
  el.innerHTML = data.flow.slice(0, 12).map((e) => (e.bad
    ? `<li class="bad" data-k="${e.id}">${icon(e.ch)}<span><b>Refused</b><em>${CH[e.ch]}, the signature did not match</em></span><time>${clock(e.ts)}</time></li>`
    : `<li data-k="${e.id}" data-ch="${e.ch}"><button type="button" data-lead="${e.lead}" title="Open the conversation">${icon(e.ch)}<span><b>${esc(e.name)}</b><em>${e.auto ? "Automatic reply" : e.dir === "in" ? `${TITLE[e.ch]}, came in` : `${TITLE[e.ch]}, went out`}${e.sim ? ", simulated" : ""}</em></span><time title="${new Date(e.ts).toLocaleString("en-IN")}">${Date.now() - e.ts < 864e5 ? clock(e.ts) : ago(e.ts)}</time>${icon("check")}</button></li>`)).join("") || `<li class="none">Nothing yet. The first message shows here by itself.</li>`;
  $$("[data-lead]", el).forEach((b) => (b.onclick = () => app.pick(b.dataset.lead)));
  for (const li of $$("[data-k]", el)) { if (fresh && !seen.has(li.dataset.k)) li.classList.add("just"); seen.add(li.dataset.k); }
}

// ---------- the tests ----------
const step = (h, p, tone = "ok") => ({ h, p, tone });
async function show(list, end) {
  const host = $(".cn-steps"); if (!host) return; host.innerHTML = `<ol class="ty-steps"></ol>`; const el = $("ol", host);
  for (const { h, p, tone } of list) { if (!el.isConnected) break; el.insertAdjacentHTML("beforeend", `<li class="${tone}">${icon(tone === "bad" ? "close" : "check")}<b>${h}</b><span>${esc(p)}</span></li>`); await wait(300); }
  if (end && el.isConnected) el.insertAdjacentHTML("afterend", `<button type="button" class="btn main" data-end="${end[1]}">${end[0]}</button>`);
  steps = host.innerHTML; wireSteps();
}
function wireSteps(root = document) { const b = $("[data-end]", root); if (b) b.onclick = () => (b.dataset.end === "log" ? app.go("security", { part: "log" }) : app.pick(b.dataset.end)); }
async function send(body) {
  if (busy) return; busy = true; $$("[data-test],[data-also]").forEach((b) => (b.disabled = true));
  const r = await app.act(() => A.api("POST", "/simulate", body)); if (r) sound(r.refused ? "slam" : "arrive");
  return r;
}
const rest = () => { busy = false; $$("[data-test],[data-also]").forEach((b) => (b.disabled = false)); };
const arrived = (ch, r) => [step("Reached the gateway", `as ${CH[ch]} would send it`), step("Signature checked", `${r.seal}… matches`), step("Student found", `${r.name}, number stays scrambled`)];
async function one(ch, S) {
  if (ch === "walkin") return $("#walk").click();
  if (ch === "form") return window.open(page("site"), "_blank", "noopener");
  if (ch === "email" && S.mail) return mail(S.mail);
  const r = await send({ channel: ch }); if (!r) return rest();
  const about = topics(r.said || "");
  await show([...arrived(ch, r), step("On the timeline", about.length ? `about ${about.join(" and ").toLowerCase()}` : "every open screen has it")], ["Open the conversation", r.id]); rest();
}
async function also(kind) {
  const boss = app.S.me.role === "manager", r = await send({ forge: { channel: "whatsapp", forge: true }, stop: { channel: "whatsapp", text: "STOP" }, night: { channel: "whatsapp", how: "night" }, missed: { channel: "call", how: "missed" } }[kind]); if (!r) return rest();
  if (kind === "forge") await show([step("Reached the gateway", "someone pretends to be WhatsApp"), step("Signature checked", `should be ${r.found}…, was ${r.seal}…`, "bad"), step("Refused", "nothing was read or saved", "bad"), step("Written in the log", "your manager can see it")], boss && ["See it in the log", "log"]);
  if (kind === "stop") await show([...arrived("whatsapp", r), step("Contact switched off", "nobody can write or call now"), step("Told them so", "START brings it back")], ["Open the conversation", r.id]);
  if (kind === "night") await show([...arrived("whatsapp", r), r.answer ? step("Answered by itself", "“Nobody is at the desk right now…”") : step("Already told today", "one automatic reply in 12 hours"), step("Still waiting for a person", "first on the list in the morning")], ["Open the conversation", r.id]);
  if (kind === "missed") await show([...arrived("call", r), step("Missed call", "first on Home, with Call back")], ["Open the conversation", r.id]);
  rest();
}

// Real email. Opening the window already tells the office who is waiting for it; pressing the button looks in the inbox every few seconds.
function mail(address) {
  modal(`<h2>Send this office a real email</h2><p>Write from your own inbox. It lands here, and your answer from the CRM reaches your real inbox.</p>
    <section class="ty-mail"><div class="qr">${code(`mailto:${address}?subject=${encodeURIComponent("A question about admission")}`)}</div><div><h3>${icon("email")}Scan, or write to</h3><p class="addr"><code>${esc(address)}</code><button type="button" class="btn line" data-copy>Copy</button></p><p class="ty-wait"><button type="button" class="btn main" data-sent>I have sent it</button><span aria-live="polite"></span></p></div></section>`, (d, close) => {
    d.classList.add("ty");
    const say = $(".ty-wait span", d), b = $("[data-sent]", d), look = () => A.api("POST", "/mail", {}); look().catch(() => {});
    copies(d, address);
    b.onclick = async () => {
      b.disabled = true; say.textContent = "Looking for it. This usually takes a few seconds…"; d.classList.add("looking");
      try {
        for (let i = 0; i < 20 && d.isConnected; i++) {
          const { lead } = await look();
          if (lead) { sound("arrive"); say.textContent = "It is here. The address is hidden, even from you."; b.textContent = "Open it and reply"; b.disabled = false; d.classList.remove("looking"); b.onclick = () => { close(); app.pick(lead); }; return; }
          await new Promise((ok) => setTimeout(ok, 4000));
        }
        say.textContent = "Nothing yet. Check the address, then look again.";
      } catch (e) { app.trouble(e); }
      b.textContent = "Look again"; b.disabled = false; d.classList.remove("looking");
    };
  });
}
// The only thing on this page that may be copied is what the college itself publishes.
const copies = (root, text) => { $("[data-copy]", root).onclick = (e) => navigator.clipboard.writeText(text).then(() => (e.target.textContent = "Copied"), () => getSelection().selectAllChildren($("code", root))); };

// ---------- the website and the walls ----------
function website(el, S, first) {
  const line = `<script src="${location.origin}/chat.js" data-office="${A.office}" async></script>`, link = `${page("e")}?from=${place}`;
  el.innerHTML = `<section class="bx"><header><h2>On your website</h2><span>A form, a chat button, an email link and a call-back, all on one timeline</span></header>
      <div class="cn-web"><a class="cn-shot" href="${page("site")}" target="_blank" rel="noopener" aria-label="Open the sample college website"><i></i><span><b></b><u></u><u></u><em></em></span><span class="f"><u></u><u></u><u></u><em></em></span><strong>${icon("chat")}</strong></a>
      <div><p>See it on a sample college website. Whatever you send there arrives here at once.</p><p><a class="btn main" href="${page("site")}" target="_blank" rel="noopener">${icon("arrow")}Open the sample website</a></p></div></div></section>
    <section class="bx"><header><h2>The chat button is one line of code</h2><span>Paste it on any page</span></header><p class="cn-code"><code>${esc(line)}</code><button type="button" class="btn line" data-copy>Copy</button></p><p class="fine">It keeps nothing on your website and sets no cookies.</p></section>
    <section class="bx wide"><header><h2>Posters with a code</h2><span>Each place has a code of its own, so Reports shows which one brings students</span></header>
      <div class="cn-post"><div class="chips" role="group" aria-label="Where will it hang?">${Object.entries(PLACES).filter(([k]) => k !== "site").map(([k, v]) => `<button type="button" data-place="${k}" aria-pressed="${k === place}">${v}</button>`).join("")}</div>
      <div class="qr">${code(link)}</div><div><b>${PLACES[place]}</b><p>Scanning it opens the enquiry page. The report counts the student under “${PLACES[place]}”.</p><p><a class="btn main" href="${page("poster")}?from=${place}" target="_blank" rel="noopener">${icon("file")}Open the poster</a></p></div></div></section>`;
  copies(el, line); $$("[data-place]", el).forEach((b) => (b.onclick = () => { place = b.dataset.place; website(el, S); }));
  if (first) enter($$(":scope>*", el), { y: 8, step: 40 });
}

// ---------- what goes out without a person ----------
function rules(el) {
  const time = (k) => $(`[data-after=${k}]`, el);
  const save = async () => {
    const want = Object.fromEntries(RULES.map(([k]) => [k, { on: $(`[data-rule=${k}]`, el).checked, ...(time(k) && { after: +time(k).value }) }])), before = data.rules; data.rules = { ...before, ...want }; const r = await app.act(() => A.api("POST", "/rules", want), "Saved"); if (!r) data.rules = before;
    if (r) data.rules = r.rules; else app.redraw();
  };
  const wake = (k) => { const w = $(`[data-wf=${k}]`, el); w.classList.remove("woke"); void w.offsetWidth; w.classList.add("woke"); };
  $$("[data-rule],[data-after]", el).forEach((x) => (x.onchange = () => {
    const k = x.dataset.rule || x.dataset.after; if (x.dataset.rule) { $(`[data-wf=${k}]`, el).classList.toggle("on", x.checked); if (x.checked) { wake(k); sound("tick"); } } else $(`[data-wf=${k}] li:nth-child(2) em`, el).textContent = x.selectedOptions[0].textContent.replace("after ", "");
    save();
  }));
  // The demo does not wait for the clock: the same rule works on one sample student right away.
  $$("[data-tryrule]", el).forEach((b) => (b.onclick = async () => {
    const k = b.dataset.tryrule; b.disabled = true; const r = await app.act(() => A.api("POST", "/rules/try", { rule: k })); b.disabled = false; if (!r) return;
    sound("tick");
    const said = k === "first" ? `<b>${esc(r.name)}</b> moved from ${esc(r.from)} to ${esc(r.to)}.` : `<b>${esc(r.name)}</b> got ${k === "visit" ? "a visit reminder" : "a friendly word"} by ${CH[r.by]}${S0().real[r.by] ? "" : ", simulated"}.`;
    tried = { k, id: r.id, html: `<p class="ru-did" role="status">${icon("check")}<span>${said}</span><button type="button" class="btn line">Open the conversation</button></p>` }; app.redraw();
  }));
  if (tried) { $(`[data-rule=${tried.k}]`, el).closest(".rule").insertAdjacentHTML("afterend", tried.html); wake(tried.k); $(".ru-did button", el).onclick = () => app.pick(tried.id); }
}
// Replies the team has worded once. Counsellors open them in the inbox and can still change every word.
function saved(el, S) {
  const host = $("#savedr", el), list = savedOf(S), keep = (next, said) => app.act(() => A.api("POST", "/replies", { list: next }), said).then((r) => { if (r) { S.saved = r.saved; saved(el, S); } return r; });
  host.innerHTML = `<header><h2>Saved replies</h2><span>Everyone can use them in the inbox</span><button type="button" class="btn line" data-new>Add a reply</button></header><table class="cn-tpl"><tbody>${list.map(([k, t], i) => `<tr><td><b>/${esc(k)}</b></td><td>${esc(t).replace(/\{(name|course)\}/g, (_, w) => `<mark>${BLANKS[w]}</mark>`)}</td><td class="num"><button type="button" class="btn line" data-reply="${i}" aria-label="Change ${esc(k)}">Change</button></td></tr>`).join("")}</tbody></table>`;
  const edit = (i) => modal(`<h2>${i < 0 ? "New saved reply" : "Change a saved reply"}</h2><form class="form"><label>Short name<input name="k" required maxlength="24" placeholder="fees" value="${i < 0 ? "" : esc(list[i][0])}"></label><label>Words<textarea name="t" rows="4" required maxlength="600">${i < 0 ? "" : esc(list[i][1])}</textarea></label><p class="fine">Write {name} or {course} and each student sees their own.</p><button class="btn main wide">Save</button>${i < 0 || list.length < 2 ? "" : `<button type="button" class="btn line wide" data-gone>Remove it</button>`}</form>`, (d, close) => {
    const done = async (next, said) => { if (await keep(next, said)) close(); };
    $("form", d).onsubmit = (e) => { e.preventDefault(); const f = e.target.elements, one = [f.k.value, f.t.value]; done(i < 0 ? [...list, one] : list.map((x, n) => (n === i ? one : x)), "Saved for everyone"); };
    if ($("[data-gone]", d)) $("[data-gone]", d).onclick = () => done(list.filter((_, n) => n !== i), "Removed");
  });
  $("[data-new]", host).onclick = () => edit(-1); $$("[data-reply]", host).forEach((b) => (b.onclick = () => edit(+b.dataset.reply)));
}
const S0 = () => app.S;
// What a rule does, as three stops. While it is on, a light runs from the first to the last.
const STOPS = { first: [["form", "New enquiry"], ["clock", ""], ["people", "Next counsellor"]], chase: [["chat", "Goes quiet"], ["clock", ""], ["send", "One message"]], visit: [["walkin", "Visit booked"], ["moon", "6 pm the day before"], ["send", "A reminder"]] };
const RULES = [
  ["first", "Pass on a student nobody answers", "A new enquiry goes to another counsellor who is at their desk.", [15, 30, 60, 120], (n) => (n < 60 ? `after ${n} minutes` : `after ${n / 60} hour${n > 60 ? "s" : ""}`)],
  ["chase", "Write to a student who went quiet", "Once, by day only. By email when they gave one, which is free. Otherwise by WhatsApp, ₹0.86.", [2, 3, 5, 7], (n) => `after ${n} days`],
  ["visit", "Remind them of a campus visit", "At six the evening before. By email or WhatsApp, ₹0.12."],
];
function messages(el, S, first) {
  const on = data?.auto, R = data?.rules || {}, did = data?.did || {}, count = { first: did.moved, chase: did.asked, visit: did.visited };
  const row = ([k, title, text, list, say]) => `<div class="rule wf ${R[k]?.on ? "on" : ""}" data-wf="${k}"><ol class="wf1" aria-hidden="true">${STOPS[k].map(([i, t], n) => `<li>${icon(i)}<em>${t || say(R[k]?.after || list[1]).replace("after ", "")}</em></li>`).join("")}</ol><span><b>${title}</b><em>${text}${count[k] ? ` <i>Done ${count[k] === 1 ? "once" : `${count[k]} times`}.</i>` : ""}</em></span>${S.demo ? `<button type="button" class="btn line" data-tryrule="${k}">Try it</button>` : ""}
    ${list ? `<select data-after="${k}" aria-label="When: ${title}">${list.map((n) => `<option value="${n}" ${n === R[k]?.after ? "selected" : ""}>${say(n)}</option>`).join("")}</select>` : ""}<input type="checkbox" class="switch" data-rule="${k}" aria-label="${title}" ${R[k]?.on ? "checked" : ""} ${data ? "" : "disabled"}></div>`;
  el.innerHTML = `<section class="bx wide" id="ru"><header><h2>Rules</h2><span>Whatever they do is on the student’s timeline and in the activity log</span></header>${RULES.map(row).join("")}</section>
    <section class="bx"><header><h2>When nobody is at the desk</h2><label class="cn-on"><input type="checkbox" class="switch" id="auto" ${on ? "checked" : ""} ${data ? "" : "disabled"}><span>${on ? "On" : "Off"}</span></label></header>
      <blockquote>${esc(REPLIES.closed.en)}</blockquote><p class="fine">In English, Hindi or Kannada, whichever the student chose. Once in 12 hours, and they still wait first in line for a person.</p></section>
    <section class="bx"><header><h2>Words that stop everything</h2></header><dl class="cn-words"><dt>STOP</dt><dd>also बंद करो and ನಿಲ್ಲಿಸಿ</dd><dd>Nobody can write to them or call them again</dd><dt>START</dt><dd>also शुरू करो and ಪ್ರಾರಂಭಿಸಿ</dd><dd>They hear from you again</dd></dl><p class="fine">On every channel. Both are written in the activity log.</p></section>
    <section class="bx wide" id="savedr"></section>
    <section class="bx wide"><header><h2>Ready WhatsApp messages</h2><span>WhatsApp allows only these when a student has not written for 24 hours</span></header><table class="cn-tpl"><tbody>${TEMPLATES.map((t) => `<tr><td><b>${t.name}</b></td><td>${esc(t.text).replace(/\{(\w+)\}/g, (_, k) => `<mark>${BLANKS[k]}</mark>`)}</td><td class="num">₹${PRICE[t.kind].toFixed(2)}</td></tr>`).join("")}</tbody></table></section>`;
  rules(el); saved(el, S);
  $("#auto", el).onchange = async (e) => { const want = e.target.checked, r = await app.act(() => A.api("POST", "/auto", { on: want }), want ? "Students now get an answer at night" : "Switched off"); if (r) data.auto = r.auto; messages(el, S); };
  if (first) enter($$(":scope>*", el), { y: 8, step: 40 });
}
