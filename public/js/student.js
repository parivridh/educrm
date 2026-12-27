// The student's side: enquiry form, then a live chat, call and video with the counsellor.
import { $, esc, icon, clock, toast, modal, halo, CH } from "./ui.js";
import * as A from "./api.js";
import { peer, camera, voice, wave } from "./call.js";
import { sound } from "./sound.js";
import { t, language, setLanguage, NAMES } from "./words.js";
import { initials, tone } from "./insights.js";
import { papersRow, openPapers } from "./mypapers.js";
const KEY = "educrm:me:" + A.office;
const from = new URLSearchParams(location.search).get("from") || ""; // which poster, fair or website sent them here
const me = () => ({ "x-portal": localStorage.getItem(KEY) || "" });
let line, vid;

export async function start() {
  document.title = "Admissions enquiry";
  const code = location.hash.match(/^#d=([\w-]{20})$/)?.[1];
  if (code) { history.replaceState(null, "", location.pathname); return desk(code); } // scanned at the front desk
  if (localStorage.getItem(KEY)) { try { return await chat(await A.open("GET", "/me", null, me())); } catch (e) { if (e.status === 404) localStorage.removeItem(KEY); } }
  form();
}
async function form(keep = {}) {
  let p; try { p = await A.open("GET", "/public"); } catch (e) { $("#app").innerHTML = `<main class="enq"><section><h1>Enquiries are closed</h1><p>${esc(e.message)}</p></section></main>`; return; }
  const opt = (a) => a.map((x) => `<option>${esc(x)}</option>`).join("");
  $("#app").innerHTML = `<main class="enq"><section>${languages()}<b class="mark">${t("brand")}</b><h1>${t("title")}</h1><p>${t("sub")}</p>
    <form class="form" id="f"><label>${t("name")}<input name="name" required maxlength="60" autocomplete="name"></label><label>${t("phone")}<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="${t("digits")}"></label><label>${t("email")}<input name="email" type="email" autocomplete="email"></label>
    <div class="two"><label>${t("course")}<select name="course">${opt(p.courses)}</select></label><label>${t("lang")}<select name="lang">${opt(p.langs)}</select></label></div><label>${t("question")}<textarea name="question" rows="3" maxlength="500"></textarea></label>
    <label class="tick"><input type="checkbox" name="consent" required><span>${t("consent")} <a href="/privacy" target="_blank" rel="noopener">Privacy policy</a></span></label><label class="tick"><input type="checkbox" name="minor"><span>${t("under18")}</span></label><button class="btn dark wide">${t("send")}</button><p class="err" id="err" role="alert"></p>
    <p class="fine">${t("demo")}</p></form></section></main>`;
  document.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => { const keep = Object.fromEntries(new FormData($("#f"))); setLanguage(b.dataset.l); form(keep); }));
  // What was typed survives a reload, on this computer only, until the form is sent.
  if (!Object.keys(keep).length) try { keep = JSON.parse(sessionStorage.getItem("educrm:form")) || {}; delete keep.consent; } catch {}
  $("#f").oninput = () => { try { sessionStorage.setItem("educrm:form", JSON.stringify(Object.fromEntries(new FormData($("#f"))))); } catch {} };
  const check = digitsLeft($("[name=phone]"));
  for (const [k, v] of Object.entries(keep)) { const i = $("#f").elements[k]; if (i && i.type !== "checkbox") i.value = v; else if (i) i.checked = true; }
  $("[name=lang]").value = { en: keep.lang || "English", hi: "Hindi", kn: "Kannada" }[language()];
  check();
  $("#f").onsubmit = async (e) => {
    e.preventDefault(); const b = $("#f .btn"), d = Object.fromEntries(new FormData(e.target)); b.disabled = true;
    try {
      const r = await A.open("POST", "/enquire", { ...d, ...(from && { from }), consent: d.consent === "on", words: language(), minor: d.minor === "on" });
      sessionStorage.removeItem("educrm:form"); await enter(r.portal);
    } catch (x) { b.disabled = false; $("#err").textContent = x.message; }
  };
}
// Counts the digits while they are typed, so a missing one is noticed at once.
function digitsLeft(num) {
  const left = document.createElement("small"); left.className = "digits"; left.setAttribute("aria-live", "polite"); num.after(left);
  const check = () => { const n = num.value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").length; left.textContent = !n ? "" : n < 10 ? t("more", 10 - n) : n === 10 ? t("good") : ""; left.classList.toggle("ok", n === 10); };
  num.addEventListener("input", check); return check;
}
async function enter(portal, papers) {
  localStorage.setItem(KEY, portal);
  try { await chat(await A.open("GET", "/me", null, me()), papers); }
  catch { localStorage.removeItem(KEY); $("#app").innerHTML = `<main class="enq"><section><h1>${t("thanks")}</h1><p>${t("thanks2")}</p></section></main>`; }
}
// Someone at the front desk scanned the code on the counsellor’s screen. Their number goes from this phone straight to the server.
async function desk(code) {
  let p; try { p = await A.open("POST", "/desk/open", { code }); } catch { if (localStorage.getItem(KEY)) return start(); $("#app").innerHTML = `<main class="enq"><section><b class="mark">${t("brand")}</b><h1>${t("deskOld")}</h1><p>${t("deskOld2")}</p></section></main>`; return; }
  setLanguage({ Hindi: "hi", Kannada: "kn" }[p.lang] || "en"); // the language they asked for at the desk
  if (p.parent) return parents(code, p);
  // A private link from the college. It is used up only by a press, because some mail programs open every link to look at it.
  if (p.link) {
    const show = () => {
      $("#app").innerHTML = `<main class="enq"><section>${languages()}<b class="mark">${t("brand")}</b><h1>${t("linkHi", esc(p.name))}</h1><p class="lockp">${icon("lock")}<span>${t("linkP")}</span></p><button class="btn dark wide" id="openme">${t("linkGo")}</button><p class="err" id="err" role="alert"></p></section></main>`;
      document.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => { setLanguage(b.dataset.l); show(); }));
      $("#openme").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { await enter((await A.open("POST", "/desk/enter", { code }, me())).portal, true); } catch (x) { b.disabled = false; $("#err").textContent = x.message; } };
    };
    return show();
  }
  const draw = (keep = {}) => {
    $("#app").innerHTML = `<main class="enq"><section>${languages()}<b class="mark">${t("brand")}</b><h1>${t("deskHi", esc(p.name))}</h1><p class="lockp">${icon("lock")}<span>${t("deskP")}</span></p>
      <form class="form" id="f"><label>${t("phone")}<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="${t("digits")}"></label><label>${t("email")}<input name="email" type="email" autocomplete="email"></label><label class="tick"><input type="checkbox" name="consent" required><span>${t("consent")}</span></label><button class="btn dark wide">${t("deskGo")}</button><p class="err" id="err" role="alert"></p><p class="fine">${t("demo")}</p></form></section></main>`;
    const f = $("#f"), check = digitsLeft(f.phone); f.phone.value = keep.phone || ""; f.email.value = keep.email || ""; f.consent.checked = !!keep.consent; check();
    document.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => { const k = Object.fromEntries(new FormData(f)); setLanguage(b.dataset.l); draw(k); }));
    f.onsubmit = async (e) => {
      e.preventDefault(); const b = $(".btn", f); b.disabled = true;
      try { await enter((await A.open("POST", "/desk", { code, phone: f.phone.value, email: f.email.value, consent: f.consent.checked, words: language() })).portal); toast(t("deskDone"), "good"); }
      catch (x) { b.disabled = false; $("#err").textContent = x.message; }
    };
  };
  draw();
}
// A mother, father or guardian, on their own phone: what the college asks for, in their language, and one press to agree.
function parents(code, p) {
  $("#app").innerHTML = `<main class="enq"><section>${languages()}<b class="mark">${t("brand")}</b><h1>${t("parHi", esc(p.name))}</h1><p>${t("parP", esc(p.name))}</p><ul class="parl"><li>${icon("lock")}${t("par1")}</li><li>${icon("shield")}${t("par2")}</li><li>${icon("close")}${t("par3")}</li></ul>
    <form class="form" id="f"><label>${t("parName")}<input name="name" required minlength="3" maxlength="60" autocomplete="name"></label><div class="relf" role="radiogroup" aria-label="${t("parRel")}">${["mother", "father", "guardian"].map((r, i) => `<label><input type="radio" name="rel" value="${r}" required><span>${t(r)}</span></label>`).join("")}</div>
    <label class="tick"><input type="checkbox" name="adult" required><span>${t("parAdult")} <a href="/privacy" target="_blank" rel="noopener">Privacy policy</a></span></label><button class="btn dark wide">${t("parGo")}</button><p class="err" id="err" role="alert"></p></form></section></main>`;
  document.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => { setLanguage(b.dataset.l); parents(code, p); }));
  $("#f").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target.elements, b = $("#f .btn"); b.disabled = true;
    try { await A.open("POST", "/desk/parent", { code, name: f.name.value, rel: f.rel.value, adult: f.adult.checked }); $("#app").innerHTML = `<main class="enq"><section><b class="mark">${t("brand")}</b><h1>${t("thanks")}</h1><p>${t("parDone", esc(p.name))}</p></section></main>`; }
    catch (x) { b.disabled = false; $("#err").textContent = x.message; }
  };
}
const languages = () => `<div class="langs" role="group" aria-label="Language">${Object.entries(NAMES).map(([k, n]) => `<button type="button" data-l="${k}" lang="${k}" aria-pressed="${k === language()}">${n}</button>`).join("")}</div>`;
async function chat(s, papers) {
  let me1 = s, typing;
  $("#app").innerHTML = `<main class="stu"><header><span class="av" id="face" aria-hidden="true"></span><div><h1 id="cn"></h1><span id="st" aria-live="polite"></span></div><button class="btn mini" id="mydata">${icon("lock")}${t("myData")}</button></header><p class="privacy">${icon("lock")}${t("private")}</p><ol class="way" id="way" aria-label="${t("way")}" hidden></ol><button type="button" class="paprow need" id="par" hidden></button><button type="button" class="paprow" id="paps" hidden></button><p class="offline" id="off" role="status" hidden>${t("offline")}</p><div class="log" id="log" aria-live="polite"></div>
    <div class="quick">${["qFees", "qHostel", "qDate"].map((k) => `<button type="button" data-q="${k}">${t(k)}</button>`).join("")}<button type="button" id="visit">${t("qVisit")}</button></div>
    <form id="c"><button type="button" class="btn line" id="callme" title="${t("askCall")}" aria-label="${t("askCall")}">${icon("call")}</button><input id="t" maxlength="500" placeholder="${t("write")}" aria-label="${t("write")}" autocomplete="off"><button class="btn dark" aria-label="Send">${icon("send")}</button></form></main>`;
  const status = (typing) => { $("#st").textContent = me1.stopped ? t("noContact") : typing ? t("typing") : me1.online ? t("online") : t("soon"); $("#st").classList.toggle("dots", !!typing); $("#st").classList.toggle("on", !!me1.online && !me1.stopped); };
  // Where they are on the way to joining: enquiry, counselling, application, admission. Only a phone that has proved it is theirs sees it.
  const way = (step) => { const el = $("#way"), at = [0, 0, 1, 2, 3][step]; el.hidden = at === undefined; if (el.hidden || el.dataset.at === String(at)) return; el.dataset.at = at; el.innerHTML = [0, 1, 2, 3].map((i) => `<li class="${i < at ? "done" : i === at ? "now" : ""}"${i === at ? ` aria-current="step" title="${t("wayNow")}"` : ""}>${i < at ? icon("check") : ""}<span>${t("way" + i)}</span></li>`).join(""); };
  // Tells the counsellor that the newest message was really on their screen, once.
  // Inside a college's website that is only while the chat window there is open.
  let read = 0, seen = parent === window; const tell = () => { const last = me1.chat.filter((m) => m.dir === "out").at(-1)?.id; if (seen && last > read && document.visibilityState === "visible" && line?.send({ t: "read", id: last }) !== false) read = last; };
  let had = s.chat.length;
  const draw = (x) => {
    if (parent !== window && x.chat.slice(had).some((m) => m.dir === "out")) parent.postMessage({ educrm: "new" }, "*"); // the website puts a dot on its button
    had = x.chat.length; me1 = x; way(x.step); $("#par").hidden = x.parent !== 1 || x.stopped; $("#par").innerHTML = `${icon("people")}<span><b>${t("parRow")}</b><em>${t("parRow2")}</em></span>${icon("arrow")}`; const row = $("#paps"); row.hidden = !x.papers || x.stopped; if (x.papers) { row.innerHTML = papersRow(x.papers); row.classList.toggle("need", x.papers.some((p) => p.s === 0 || p.s === 3)); } setTimeout(tell); const by = x.counsellor || t("team"); $("#cn").textContent = by; $("#face").textContent = initials(by); $("#face").className = "av t" + tone(by); status();
    $("#log").innerHTML = `<p class="first">${t(x.counsellor ? "hello" : "helloTeam", esc(x.name.split(" ")[0]), esc(x.course), esc(x.counsellor))}</p>` + x.chat.map((m, i) => `<p class="b ${m.dir}">${esc(m.text)}<i>${clock(m.ts)}${m.dir === "in" && i === x.chat.length - 1 ? ` · ${t("sent")} ✓` : ""}</i></p>`).join("") + (x.stopped ? `<p class="first stopped">${t("stopped")}</p>` : "");
    $("#log").scrollTop = 1e9;
  };
  draw(s);
  $("#par").onclick = async () => {
    try {
      const [{ code }, { default: qrcode }] = await Promise.all([A.open("POST", "/me/parent", {}, me()), import("./qrcode.mjs")]), url = `${location.origin}/e/${A.office}#d=${code}`, q = qrcode(0, "M"); q.addData(url); q.make();
      modal(`<h2>${t("parTitle")}</h2><p>${t("parHow")}</p><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div><button class="btn dark wide" id="shr">${t("parSend")}</button>`, (d) => { d.querySelector("#shr").onclick = async (e) => { try { if (navigator.share) await navigator.share({ title: t("parTitle"), url }); else { await navigator.clipboard.writeText(url); e.target.textContent = t("copied"); } } catch {} }; });
    } catch (e) { e.status === 404 ? gone() : toast(e.message, "bad"); }
  };
  const papersNow = () => openPapers(me1.papers, me, async () => { await load(); return me1.papers; }); $("#paps").onclick = papersNow; if (papers && s.papers) papersNow();
  const load = async () => { try { draw(await A.open("GET", "/me", null, me())); } catch (e) { if (e.status === 404) gone(); } };
  const post = async (data) => { try { await A.open("POST", "/me/chat", data, me()); if (me1.stopped) load(); return true; } catch (x) { x.status === 404 ? gone() : toast(x.message, "bad"); } };
  $("#c").onsubmit = async (e) => { e.preventDefault(); const msg = $("#t").value.trim(); if (!msg) return; $("#t").value = ""; if (!(await post({ text: msg })) && $("#t")) $("#t").value = msg; };
  $("#callme").onclick = (e) => { const b = e.currentTarget; modal(`<h2>${t("callWhen")}</h2><div class="stack">${["now", "evening", "morning"].map((k) => `<button class="btn line wide" data-when="${k}">${t(k)}</button>`).join("")}</div>`, (d, close) => d.querySelectorAll("[data-when]").forEach((w) => (w.onclick = async () => { close(); b.disabled = true; if (await post({ call: true, when: w.dataset.when })) toast(t("willCall"), "good"); setTimeout(() => (b.disabled = false), 20000); }))); };
  document.querySelectorAll("[data-q]").forEach((b) => (b.onclick = async () => { b.disabled = true; await post({ text: t(b.dataset.q) }); setTimeout(() => (b.disabled = false), 5000); }));
  $("#visit").onclick = () => {
    const list = []; for (let i = 1; list.length < 4; i++) { const d = new Date(); d.setDate(d.getDate() + i); if (d.getDay()) list.push(d.toLocaleDateString({ en: "en-IN", hi: "hi-IN", kn: "kn-IN" }[language()], { weekday: "long", day: "numeric", month: "short" })); }
    modal(`<h2>${t("visitAsk")}</h2><div class="stack">${list.map((d, i) => `<button class="btn line wide" data-day="${i}">${d}</button>`).join("")}</div>`, (d, close) => d.querySelectorAll("[data-day]").forEach((w) => (w.onclick = () => { close(); post({ text: t("visitMsg", list[+w.dataset.day]) }); })));
  };
  const net = () => { const el = $("#off"); if (el) el.hidden = navigator.onLine; }; addEventListener("online", net); addEventListener("offline", net); net();
  let told = 0; $("#t").oninput = () => { if (Date.now() - told > 2500) { told = Date.now(); line.send({ t: "type" }); } };
  $("#mydata").onclick = async () => { try { mine(await A.open("GET", "/me/about", null, me()), load); } catch (e) { e.status === 404 ? gone() : toast(e.message, "bad"); } };
  // The server sends each change as it happens; the page only asks again when the counsellor changes.
  line = A.live("student", async () => (await A.open("POST", "/me/ticket", {}, me())).ticket, (m) => {
    if (m.t === "me") draw(m.me);
    else if (m.t === "msg") { if (!me1.chat.some((x) => x.id === m.m.id)) draw({ ...me1, chat: [...me1.chat, m.m] }); }
    else if (m.t === "who") { me1.online = m.online; status(); }
    else if (m.t === "type") { status(true); clearTimeout(typing); typing = setTimeout(() => $("#st") && status(), 3500); }
    else if (m.t === "you") load();
    else if (m.t === "rtc") rtc(m);
  }, (up, e) => { if (up) tell(); if (e?.status === 404) gone(); });
  document.addEventListener("visibilitychange", tell);
  addEventListener("message", (e) => { if (e.source === parent && ["open", "shut"].includes(e.data?.educrm)) { seen = e.data.educrm === "open"; tell(); } });
}
// What the college holds, and what the student can do about it.
function mine(m, changed) {
  const row = (k, v) => (v ? `<dt>${t(k)}</dt><dd>${esc(v)}</dd>` : ""), date = (ts) => new Date(ts).toLocaleDateString({ en: "en-IN", hi: "hi-IN", kn: "kn-IN" }[language()], { day: "numeric", month: "long", year: "numeric" });
  modal(`<h2>${t("myData")}</h2><p>${t("hold")}</p><dl class="mine">${row("name", m.name)}${row("phone", m.phone)}${row("mail", m.email)}${row("course", m.course)}${row("lang", m.lang)}${row("city", m.city)}${row("talks", Object.entries(m.n).map(([c, k]) => `${CH[c] || c} ${k}`).join(", "))}${row("agreed", t("only", date(m.agreed)))}</dl>
    <p class="fine">${icon("lock")}${t("hidden")}</p><p class="fine">${t("wrong")}</p>
    <div class="stack"><button class="btn line wide" id="fix">${t("fix")}</button>${m.stopped ? `<p class="stopped">${t("stopped")}</p>` : `<button class="btn line wide" id="stop">${t("stop")}</button><p class="fine">${t("stopP")}</p>`}<button class="btn red wide" id="erase">${t("erase")}</button><p class="fine">${t("eraseP")}</p></div><p class="fine law">${t("law")}</p>`, (d, close) => {
    const oops = (e) => toast(e.message, "bad"); let sure = false;
    $("#fix", d).onclick = () => { close(); fix(m, changed); };
    if ($("#stop", d)) $("#stop", d).onclick = async () => { try { await A.open("POST", "/me/stop", {}, me()); close(); toast(t("stopDone"), "good"); changed(); } catch (e) { oops(e); } };
    $("#erase", d).onclick = async (e) => {
      if (!sure) { sure = true; e.target.textContent = t("eraseB"); return; }
      try { await A.open("POST", "/me/erase", {}, me()); close(); gone(true); } catch (x) { oops(x); }
    };
  });
}
// The right to correct: name, course, language and city. A number is changed at the desk, because it opens the chat.
async function fix(m, changed) {
  const o = await A.open("GET", "/public").catch(() => ({ courses: [m.course], langs: [m.lang] })), pick = (list, at) => [...new Set([at, ...list])].filter(Boolean).map((x) => `<option ${x === at ? "selected" : ""}>${esc(x)}</option>`).join("");
  modal(`<h2>${t("fix")}</h2><form class="form"><label>${t("name")}<input name="name" required minlength="2" maxlength="60" value="${esc(m.name)}"></label><label>${t("course")}<select name="course">${pick(o.courses, m.course)}</select></label><label>${t("lang")}<select name="lang">${pick(o.langs, m.lang)}</select></label><label>${t("city")}<input name="city" maxlength="40" value="${esc(m.city || "")}"></label><button class="btn dark wide">${t("save")}</button></form>`, (d, close) => {
    $("form", d).onsubmit = async (e) => { e.preventDefault(); try { await A.open("POST", "/me/fix", Object.fromEntries(new FormData(e.target)), me()); close(); toast(t("saved"), "good"); changed(); } catch (x) { toast(x.message, "bad"); } };
  });
}
function gone(erased) { line?.stop(); hang(); localStorage.removeItem(KEY); $("#app").innerHTML = `<main class="enq"><section><h1>${erased ? t("gone") : t("ended")}</h1><p>${erased ? t("gone2") : t("ended2")}</p><button class="btn dark" id="again">${t("again")}</button></section></main>`; $("#again").onclick = () => form(); }

const hang = () => { if (!vid) return; vid.hush?.(); vid.p?.pc.close(); vid.stream?.getTracks().forEach((x) => x.stop()); vid.el.remove(); vid = null; };
const say = (data) => line.send({ t: "rtc", data });
async function rtc(m) {
  const d = m.data;
  if (d.bye) return hang();
  if (d.ring) {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([200, 100, 200]);
    hang(); sound("ring");
    const video = d.ring === "video", el = document.createElement("aside"); el.className = "ringing";
    el.innerHTML = `<div class="ring-art">${halo(700)}</div>${video ? `<div class="cb-video"><video id="rv" autoplay playsinline></video><video id="lv" autoplay playsinline muted></video></div>` : wave + `<audio id="rv" autoplay></audio>`}<b>${esc(m.from)}</b><p>${t(video ? "calling" : "ringing")}</p><div class="row"><button class="btn red" id="no">${t("decline")}</button><button class="btn main" id="yes">${t("answer")}</button></div>`;
    document.body.append(el); vid = { el, hush: () => sound("hush") };
    $("#no", el).onclick = () => { say({ bye: 1 }); hang(); };
    $("#yes", el).onclick = async () => {
      const v = vid; v.hush(); $("#yes", el).remove(); $("#no", el).textContent = t(video ? "endVideo" : "endCall"); $("p", el).textContent = "";
      try { v.stream = await camera(video); } catch { toast(video ? "Allow the camera or microphone to answer." : "Allow the microphone to answer.", "bad"); say({ bye: 1 }); return hang(); }
      if (vid !== v) return v.stream.getTracks().forEach((x) => x.stop());
      el.classList.add("on"); if (video) $("#lv", el).srcObject = v.stream;
      const ice = await A.open("GET", "/me/ice", null, me()).then((r) => r.ice, () => []); if (vid !== v) return;
      v.p = peer(say, ice, { onStream: (s) => { $("#rv", el).srcObject = s; if (!video) { v.hush(); v.hush = voice(s, [...el.querySelectorAll(".cb-wave i")]); } }, onEnd: hang });
      v.stream.getTracks().forEach((x) => v.p.pc.addTrack(x, v.stream));
      say({ ready: 1 });
    };
  } else vid?.p?.signal(d);
}
