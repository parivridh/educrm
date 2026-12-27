// Sign-in: checks the device, then the network, then the person.
import { $, $$, esc, icon, clock, modal, toast, calm } from "./ui.js";
import { initials, tone } from "./insights.js";
import { sound } from "./sound.js";
import { tiles } from "./tiles.js";
import * as A from "./api.js";
const as = new URLSearchParams(location.search).get("as");
const ROLE = { counsellor: "Counsellor", lead: "Team lead", finance: "Accounts", manager: "Manager" };
let wall;

export async function start() {
  document.title = "EduCRM";
  if (A.signedIn()) { try { await A.door(); return await desk(); } catch {} }
  show();
}
const ahead = () => dispatchEvent(new Event("door")); // ahead.js fetches the rest of the office
const desk = async () => (ahead(), await import("./desk.js")).start(() => { A.forget(); history.replaceState(null, "", location.pathname); show(); });

// Every page before the app: the logo, one short column in the middle, and what has been checked so far at the bottom.
function page(inner, checks = [], more = "") {
  $("#app").innerHTML = `<main class="vault"><canvas class="tiles" aria-hidden="true"></canvas>
    <section class="door"><a class="goback" href="/" target="_top" title="Back to the home page" aria-label="Back to the home page">${icon("left")}</a><a class="door-brand" href="/" target="_top" title="Back to the home page"><img src="/icon.svg" alt="" width="36" height="36">EduCRM</a><div class="door-in">${inner}</div></section>
    <footer class="door-foot"><ul>${checks.map(([ok, text]) => `<li class="${ok ? "ok" : "no"}">${text}</li>`).join("")}</ul><nav>${more}<button class="link" id="help">Help</button><button class="link" id="priv">Privacy</button></nav></footer></main>`;
  wall = tiles($(".tiles")); rise($(".door-in")); ahead();
  $("#help").onclick = () => modal(`<h2>Cannot sign in?</h2><p><b>Forgot your PIN?</b> Your manager can set a new one: Security, then People.</p><p><b>Page will not open?</b> It only works on computers the manager has registered, on the office network.</p>`);
  $("#priv").onclick = () => modal(`<h2>What we keep</h2><p>Each sign-in saves your name, this computer and the time. The manager can see it in the activity log.</p><p>Students’ phone numbers and emails never reach this screen.</p>`);
}
const checked = (d, n) => [[d, d ? "Registered device" : "Device not registered"], [n, n ? "Office network" : "Not on the office network"]];

// ---------- movement ----------
const soft = "cubic-bezier(.22,1,.36,1)";
const rise = (box, from = "translateY(14px)") => calm || [...box.children].flatMap((el) => (el.tagName === "FORM" ? [...el.children] : [el])).forEach((el, i) => el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }], { duration: 460, delay: i * 45, easing: soft, fill: "backwards" }));
const shake = (el) => calm || el.animate([0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: "ease-out" });
// One step leaves to the left and the next arrives from the right.
async function slide(inner) {
  const box = $(".door-in"); if (!calm) await box.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-26px)" }], { duration: 150, easing: "ease-in", fill: "forwards" }).finished;
  box.getAnimations().forEach((a) => a.cancel()); box.innerHTML = inner; rise(box, "translateX(30px)"); return box;
}
// The tiles close, the app loads behind them, and they open again on it.
async function enter() {
  const v = $(".vault"); if (!v || calm) return desk();
  sound("open"); v.classList.add("shut"); await wall.close();
  v.classList.add("over"); document.body.append(v);
  try { await desk(); } finally { await wall.open(); v.remove(); }
}

async function show() {
  let s;
  try { s = await A.door(); }
  catch (e) { page(`<h1>${e.status === 404 ? "No office here" : "Could not connect"}</h1><p>${esc(e.message)}</p><a class="btn main wide" href="/">Open a demo office</a>`); return; }

  if (s.device !== "approved") return stranger(s);
  if (!s.network) return away(s);

  if (as && !sessionStorage.getItem("auto" + as)) { sessionStorage.setItem("auto" + as, "1"); try { await A.login(as, s.pin); return desk(); } catch (e) { toast(e.message, "bad"); } }
  // A demo office offers one account for each role. A real office shows two empty boxes and no names.
  const demo = Object.keys(ROLE).map((r) => { const all = s.staff.filter((u) => u.role === r); return all.find((u) => !u.locked) || all[0]; }).filter(Boolean);
  page(`<h1>Sign in to EduCRM</h1><p>Use your office username and PIN.</p>
    <form id="f"><label class="fld">Username<input id="user" required maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="first.last" value="${esc(demo[0]?.username || "")}"></label>
      <div class="fld"><label for="pin">PIN</label><button type="button" class="link" id="forgot">Forgot PIN?</button><span class="see"><input id="pin" type="password" inputmode="numeric" required maxlength="6" autocomplete="off" placeholder="6 digits" value="${s.pin}"><button type="button" id="eye" aria-label="Show the PIN" aria-pressed="false">${EYE}</button></span></div>
      <button class="btn main wide" id="in"><span>Sign in</span></button><p class="err" id="err" role="alert"></p></form>
    ${demo.length ? `<div class="try"><p>Demo accounts</p><div class="people" role="radiogroup" aria-label="Demo accounts">${demo.map((u, i) => `<label><input type="radio" name="u" value="${u.id}" ${i ? "" : "checked"}><span><i class="av t${tone(u.name)}">${initials(u.name)}</i><b>${ROLE[u.role]}</b><em>${u.locked ? "Locked" : esc(u.name.split(" ")[0])}</em></span></label>`).join("")}</div></div>` : ""}`,
    checked(true, true), s.founder ? `<button class="link" id="out">Pretend I’m at home</button>` : "");
  const user = $("#user"), pin = $("#pin"), go = $("#in");
  if (!demo.length) user.focus();
  // Choosing a demo account types its details in, so it is clear what a real person would do.
  $$("[name=u]").forEach((r) => (r.onchange = () => { const u = demo.find((x) => x.id === r.value); type(user, u.username, 14); type(pin, s.pin, 34); }));
  user.oninput = () => $$("[name=u]").forEach((r) => (r.checked = demo.find((x) => x.id === r.value).username === user.value.trim().toLowerCase()));
  $("#eye").onclick = (e) => { const on = pin.type === "password"; pin.type = on ? "text" : "password"; e.currentTarget.setAttribute("aria-pressed", on); };
  $("#forgot").onclick = () => $("#help").click();
  $("#f").onsubmit = async (e) => {
    e.preventDefault(); if (go.disabled) return;
    const name = user.value.trim(), who = s.staff.find((u) => u.username === name.toLowerCase()), boss = s.staff.find((u) => u.role === "manager");
    go.disabled = true; go.classList.add("busy"); $("#err").textContent = "";
    try { await A.login(name, pin.value, (r, allow) => steps(who, boss, r, allow)); await enter(); }
    catch (err) { if (err.gate || !$("#f")) { show(); toast(err.message, "bad"); } else { go.disabled = false; go.classList.remove("busy"); $("#err").textContent = err.message; shake($("#f")); } }
  };
  const home = $("#out"); if (home) home.onclick = () => { A.outside(true); show(); };
}
const EYE = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/><path class="cross" d="M4 4l16 16"/></svg>`;
function type(input, text, ms) {
  clearInterval(input.typing); if (calm) { input.value = text; return; }
  let n = 0; input.value = ""; input.typing = setInterval(() => { input.value = text.slice(0, ++n); if (n >= text.length) clearInterval(input.typing); }, ms);
}

// The two extra steps. The phones are drawn here in the demo: the manager presses Allow, then the code comes to your own.
const phone = (whose, inner) => `<div class="cell"><p>${esc(whose)}’s phone <em>drawn for the demo</em></p><div class="cell-in"><time>${clock(Date.now()).replace(/ ?[ap]m/i, "")}</time><div class="ping"><header><img src="/icon.svg" alt="" width="20" height="20"><b>EduCRM</b><small>now</small></header>${inner}</div></div></div>`;
const bar = (at, of) => `<ol class="stepbar" aria-label="Step ${at} of ${of}">${Array.from({ length: of }, (_, i) => `<li class="${i < at ? "on" : ""}"></li>`).join("")}</ol>`;
function steps(me, boss, r, allow) {
  const all = r.needsOk ? 3 : 2, app = r.step === "app", first = (u) => u.name.split(" ")[0];
  return new Promise((done, fail) => {
    const code = async () => {
      const box = await slide(`${bar(all, all)}<h1>Enter the code</h1><p>${app ? "Open the authenticator app on your phone and type the six digits it shows." : "We sent six digits to your phone."}</p><div class="boxes">${Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" maxlength="1" autocomplete="off" aria-label="Digit ${i + 1}">`).join("")}</div>
        ${app ? `<form id="lost" hidden><label class="fld">Spare code<input id="spare" required maxlength="11" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="abcde-12345"></label><button class="btn main wide">Sign in</button></form><p class="alone"><button type="button" class="link" id="nophone">I lost my phone</button></p>` : phone(first(me), `<p>Your code is <b class="code">${[...r.demoCode].map((d) => `<i>${d}</i>`).join("")}</b></p><button type="button" class="btn main" id="digits">Fill it in</button>`)}`);
      const boxes = $$(".boxes input", box); let sent = false;
      const check = () => { const v = boxes.map((x) => x.value).join(""); if (v.length === 6 && !sent) { sent = true; if (v === r.demoCode || app) boxes.forEach((x, i) => setTimeout(() => x.classList.add("ok"), calm ? 0 : i * 35)); setTimeout(() => done(v), calm ? 0 : 320); } };
      const put = (i, d) => { boxes[i].value = d; boxes[i].classList.add("in"); check(); };
      boxes.forEach((x, i) => {
        x.oninput = () => { x.value = x.value.replace(/\D/g, "").slice(-1); if (x.value) boxes[i + 1]?.focus(); check(); };
        x.onkeydown = (e) => { if (e.key === "Backspace" && !x.value) boxes[i - 1]?.focus(); };
        x.onpaste = (e) => { const t = e.clipboardData.getData("text").replace(/\D/g, ""); if (t.length === 6) { e.preventDefault(); [...t].forEach((d, k) => put(k, d)); } };
      });
      boxes[0].focus({ preventScroll: true });
      if (app) {
        $("#nophone").onclick = (e) => { $(".boxes").hidden = true; e.currentTarget.parentElement.hidden = true; $("#lost").hidden = false; $("#spare").focus(); };
        $("#lost").onsubmit = (e) => { e.preventDefault(); done($("#spare").value.trim()); };
        return;
      }
      // Each digit flies from the phone into its own box.
      $("#digits").onclick = (e) => { e.currentTarget.disabled = true; $$(".code i", box).forEach((d, i) => {
        if (calm) return put(i, r.demoCode[i]);
        const a = d.getBoundingClientRect(), b = boxes[i].getBoundingClientRect(), fly = d.cloneNode(true); fly.className = "flying"; fly.style.cssText = `left:${a.left}px;top:${a.top}px`; $(".vault").append(fly);
        fly.animate([{ transform: "none" }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(1.25)` }], { duration: 380, delay: i * 60, easing: "cubic-bezier(.5,0,.2,1)", fill: "both" }).finished.then(() => { fly.remove(); put(i, r.demoCode[i]); });
      }); };
    };
    if (!r.needsOk) return code();
    slide(`${bar(2, all)}<h1>Waiting for ${esc(first(boss))}<span class="dots3"><i></i><i></i><i></i></span></h1><p>Nobody gets in until their manager says yes.</p>
      ${phone(first(boss), `<p><b>${esc(me.name)}</b> wants to sign in.</p><button type="button" class="btn main" id="allow">Allow</button>`)}`).then(() => {
      $("#allow").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { await allow(); sound("tick"); b.classList.add("yes"); b.innerHTML = `${icon("check")}Allowed`; setTimeout(code, calm ? 0 : 420); } catch (x) { fail(x); } };
    });
  });
}

function stranger(s) {
  page(`<h1>This device can’t open student data</h1>
    <p>${s.device === "pending" ? `The manager has been told that this device tried to get in. Read them these four digits, so that they approve the right one. Then this page opens by itself.</p><p class="code4">${s.code}` : s.device === "revoked" ? "The manager removed this device." : "Only devices registered by the office can sign in, even with the right name and PIN."}</p>
    ${s.device === "unknown" ? `<button class="btn main wide" id="ask">Ask the manager to register it</button>` : ""}`, checked(false, s.network));
  const ask = $("#ask");
  if (ask) ask.onclick = async () => { ask.disabled = true; try { await A.register(); show(); } catch (e) { toast(e.message, "bad"); ask.disabled = false; } };
  if (s.device === "pending") { const wait = setInterval(async () => { try { if ((await A.door()).device !== "pending") { clearInterval(wait); show(); } } catch {} }, 4000); }
}
function away(s) {
  const fake = !!A.outside()["x-demo-outside"];
  page(`<h1>You’re not in the office</h1>
    <p>This laptop is registered, but it is on a different network. Student data stays shut until it is back in the office.</p>
    ${fake ? `<button class="btn main wide" id="try">Try to sign in anyway</button><button class="btn line wide" id="in">Go back to the office</button>`
      : s.founder ? `<button class="btn main wide" id="move">Make this my demo office network</button><p class="fine">Demo offices only. A real college keeps a fixed list of office networks, and only IT can change it.</p>` : ""}<p class="err" id="err" role="alert"></p>`, checked(true, false));
  if (fake) {
    $("#in").onclick = () => { A.outside(false); show(); };
    $("#try").onclick = async () => { try { await A.login("ananya", s.pin); } catch (e) { $("#err").textContent = e.message + " This attempt is now in the manager’s log."; shake($(".door-in")); } };
  } else if (s.founder) $("#move").onclick = async () => { try { await A.relocate(); show(); } catch (e) { $("#err").textContent = e.message; } };
}
