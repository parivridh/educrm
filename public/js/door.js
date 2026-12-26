// Sign-in: checks the device, then the network, then the person.
import { $, $$, esc, icon, toast, calm } from "./ui.js";
import { sound } from "./sound.js";
import * as A from "./api.js";
const as = new URLSearchParams(location.search).get("as");
const ROLE = { counsellor: "Counsellor", lead: "Team lead", manager: "Manager" };

export async function start() {
  document.title = "EduCRM";
  if (A.signedIn()) { try { await A.door(); return await desk(); } catch {} }
  show();
}
const desk = async () => (await import("./desk.js")).start(() => { A.forget(); history.replaceState(null, "", location.pathname); show(); });

const shell = (inner) => `<main class="vault">
  <section class="door corners"><b class="mark"><a href="/" target="_top" title="Back to the home page">EduCRM</a></b>${inner}</section></main>`;
const checks = (d, n) => `<ul class="checks"><li class="${d ? "ok" : "no"}">${d ? "Registered device" : "Device not registered"}</li><li class="${n ? "ok" : "no"}">${n ? "Office network" : "Not on the office network"}</li></ul>`;

async function show() {
  const app = $("#app");
  let s;
  try { s = await A.door(); }
  catch (e) { app.innerHTML = shell(`<h1>${e.status === 404 ? "No office here" : "Could not connect"}</h1><p>${esc(e.message)}</p><a class="btn main" href="/">Open a demo office</a>`); return; }

  if (s.device !== "approved") return stranger(s);
  if (!s.network) return away(s);

  if (as && !sessionStorage.getItem("auto" + as)) { sessionStorage.setItem("auto" + as, "1"); try { await A.login(as, s.pin); return enter(); } catch (e) { toast(e.message, "bad"); } }
  app.innerHTML = shell(`${checks(true, true)}
    <h1>Who is signing in?</h1>
    <form id="f"><div class="people" role="radiogroup" aria-label="Who is signing in">${s.staff.map((u, i) => `<label><input type="radio" name="u" value="${u.id}" ${i ? "" : "checked"}><span><b>${esc(u.name)}</b><i>${u.locked ? "Locked" : ROLE[u.role]}</i></span></label>`).join("")}</div>
    <label class="pin"><span>PIN</span><input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" value="${s.pin}"></label>
    <button class="btn main wide">Sign in</button><p class="err" id="err" role="alert"></p></form>
    <p class="fine">${s.pin ? "Demo: the PIN is already filled in. " : ""}${s.founder ? `<button class="link" id="out">Try from home instead</button>` : ""}</p>`);
  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    const b = $("#f .btn"); b.disabled = true;
    try { await A.login($("input[name=u]:checked").value, $("#pin").value); enter(); }
    catch (err) { b.disabled = false; if (err.gate) show(); else $("#err").textContent = err.message; }
  };
  const out = $("#out"); if (out) out.onclick = () => { A.outside(true); show(); };
}

async function enter() {
  const v = $(".vault");
  if (v && !calm) { v.classList.add("opening"); sound("open"); await new Promise((r) => setTimeout(r, 1050)); }
  desk();
}

function stranger(s) {
  $("#app").innerHTML = shell(`${checks(false, s.network)}<h1>This device can’t open student data</h1>
    <p>${s.device === "pending" ? "The manager has been told that this device tried to get in. If they approve it, this page opens by itself." : s.device === "revoked" ? "The manager removed this device." : "Only devices registered by the office can sign in, even with the right name and PIN."}</p>
    ${s.device === "unknown" ? `<button class="btn main wide" id="ask">Ask the manager to register it</button>` : ""}`);
  const ask = $("#ask");
  if (ask) ask.onclick = async () => { ask.disabled = true; try { await A.register(); show(); } catch (e) { toast(e.message, "bad"); ask.disabled = false; } };
  if (s.device === "pending") { const wait = setInterval(async () => { try { if ((await A.door()).device !== "pending") { clearInterval(wait); show(); } } catch {} }, 4000); }
}
function away(s) {
  const fake = !!A.outside()["x-demo-outside"];
  $("#app").innerHTML = shell(`${checks(true, false)}<h1>You’re not in the office</h1>
    <p>This laptop is registered, but it is on a different network. Student data stays shut until it is back in the office.</p>
    ${fake ? `<button class="btn main wide" id="try">Try to sign in anyway</button><button class="btn line wide" id="in">Go back to the office</button>`
      : s.founder ? `<button class="btn main wide" id="move">Make this my demo office network</button><p class="fine">Demo offices only. A real college keeps a fixed list of office networks, and only IT can change it.</p>` : ""}<p class="err" id="err" role="alert"></p>`);
  if (fake) {
    $("#in").onclick = () => { A.outside(false); show(); };
    $("#try").onclick = async () => { try { await A.login("ananya", s.pin); } catch (e) { $("#err").textContent = e.message + " This attempt is now in the manager’s log."; } };
  } else if (s.founder) $("#move").onclick = async () => { try { await A.relocate(); show(); } catch (e) { $("#err").textContent = e.message; } };
}
