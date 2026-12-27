// Asking for an office, waiting for the answer, and the page where a person decides. Judges and partners bring an invitation and skip this.
import { $, $$, esc, icon, toast, modal } from "./ui.js";
import { createOffice } from "./api.js";
import { workOut } from "./needs.js";
import { team } from "./insights.js";

const get = (k, s = localStorage) => { try { return s.getItem(k) || ""; } catch { return ""; } };
const put = (k, v, s = localStorage) => { try { v ? s.setItem(k, v) : s.removeItem(k); } catch { /* private window */ } };
export const pass = () => get("educrm:pass"), applied = () => get("educrm:apply");
async function ask(what, body, headers = {}) {
  let r; try { r = await fetch("/api/access/" + what, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers }); } catch { throw new Error("No connection. Check your internet and try again."); }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || "Something went wrong."), { field: d.field, status: r.status }); return d;
}
// An invitation arrives in the part of the link after #, which browsers never send to a server, or is typed in.
export async function invitation() {
  const code = location.hash.match(/^#invite=([\w-]{10,40})$/)?.[1]; if (!code) return;
  history.replaceState(null, "", location.pathname);
  try { await ask("check", { pass: code }); put("educrm:pass", code); } catch (e) { toast(e.message, "bad"); }
}
export const typeCode = () => modal(`<h2>Enter your invitation</h2><p>Judges and partners get a code. It opens a demo office straight away.</p><form class="form"><label>Invitation code<input name="code" required autocomplete="off" spellcheck="false" placeholder="TAWG-XXXX-XXXX-XXXX-XXXX"></label><p class="err" role="alert"></p><button class="btn main wide">Continue</button></form>`, (d) => {
  $("form", d).onsubmit = async (e) => { e.preventDefault(); const c = e.target.code.value.trim(); try { await ask("check", { pass: c }); put("educrm:pass", c); location.reload(); } catch (x) { $(".err", d).textContent = x.message; } };
});

const day = (t) => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const shell = (side, card) => { $("#app").innerHTML = `<div class="ap"><header class="ap-top"><a class="nav-brand" href="/"><img src="/icon.svg" alt="" width="26" height="26"><span>EduCRM</span></a></header><main><section class="ap-side">${side}</section><section class="ap-card" id="card">${card}</section></main></div>`; };
const pick = (name, label, list, v) => `<label>${label}<select name="${name}" required><option value="">Choose</option>${list.map((x) => `<option ${x === v ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
const box = (name, label, v, more = "", hint = "") => `<label>${label}<input name="${name}" value="${esc(v || "")}" required ${more}>${hint ? `<small>${hint}</small>` : ""}</label>`;
const ROLES = ["Admissions head", "Counsellor", "Principal or director", "IT or security", "Consultant or partner", "Other"], TEAMS = ["1 to 5", "6 to 20", "21 to 50", "More than 50"];
const STEPS = [
  ["About you", (f) => box("name", "Full name", f.name, 'maxlength="60" autocomplete="name"') + box("email", "Work email", f.email, 'type="email" maxlength="120" autocomplete="email"', "Your college address. Gmail and other free addresses are not accepted.") + pick("role", "Your role", ROLES, f.role)],
  ["Your college", (f) => box("college", "College or organisation", f.college, 'maxlength="100" autocomplete="organization"') + box("site", "Its website", f.site, 'maxlength="200" inputmode="url" placeholder="college.ac.in"', "We compare it with your email address.") + `<div class="nd-ask">${pick("team", "How many counsellors do you need?", TEAMS, f.team)}<p>${f.need ? `You worked out ${esc(f.need)}. ` : "Not sure? "}<button type="button" class="link" id="work">${f.need ? "Work it out again" : "Work it out in 20 seconds"}</button></p></div>`],
  ["Why you want it", (f) => `<label>What will you use the demo for?<textarea name="why" rows="4" required minlength="40" maxlength="600">${esc(f.why || "")}</textarea><small id="left"></small></label><label class="tick"><input type="checkbox" name="agree" required><span>I will not put real students’ data in the demo, and I will report any weakness I find only to EduCRM.</span></label>`],
];

export function start() {
  document.title = "Request access, EduCRM";
  const t = location.hash.match(/^#t=([\w-]{30,40})$/)?.[1]; if (t) { put("educrm:apply", t); history.replaceState(null, "", location.pathname); }
  applied() ? answer() : form();
}
function form() {
  let f = {}, at = 0; try { f = JSON.parse(get("educrm:asking", sessionStorage)) || {}; } catch {}
  shell(`<h1>Request access</h1><p>EduCRM holds student data, so we check who is asking before we open anything, even a demo.</p><ol class="ap-next">${[["You tell us who you are", "Three short steps"], ["We check your college", "Your email, your website and where you are asking from"], ["A person decides", "Usually within a few hours"], ["Your own office opens", "Once, for you only"]].map(([a, b], i) => `<li><i>${i + 1}</i><div><b>${a}</b><span>${b}</span></div></li>`).join("")}</ol><p class="fine">Have an invitation? <button type="button" class="link" id="code">Enter the code</button></p>`, "");
  $("#code").onclick = typeCode;
  const draw = (err = "", field = "") => {
    $("#card").innerHTML = `<ol class="stepbar" aria-hidden="true">${STEPS.map((_, i) => `<li class="${i <= at ? "on" : ""}"></li>`).join("")}</ol><p class="ap-n">Step ${at + 1} of 3</p><h2>${STEPS[at][0]}</h2><form class="form" novalidate>${STEPS[at][1](f)}<p class="err" role="alert">${esc(err)}</p><div class="ap-go">${at ? `<button type="button" class="btn line" id="prev">Back</button>` : ""}<button class="btn main">${at < 2 ? "Next" : "Send application"}</button></div></form>`;
    const el = $("#card form"), save = () => { Object.assign(f, Object.fromEntries([...new FormData(el)].filter(([k]) => k !== "agree"))); put("educrm:asking", JSON.stringify(f), sessionStorage); };
    const left = () => { const n = (f.why || "").trim().length; if ($("#left")) $("#left").textContent = n < 40 ? `${40 - n} more characters` : "Good"; };
    el.oninput = (e) => { if (e.target.name === "team") f.need = undefined; save(); left(); }; left();
    if ($("#work")) $("#work").onclick = () => { save(); workOut((n) => { f.need = n; f.team = team(n); put("educrm:asking", JSON.stringify(f), sessionStorage); draw(); $("#card .btn.main").focus({ preventScroll: true }); }); };
    if ($("#prev")) $("#prev").onclick = () => { save(); at--; draw(); };
    el.onsubmit = async (e) => {
      e.preventDefault(); save(); const bad = $$("input,select,textarea", el).find((x) => !x.checkValidity());
      if (bad) { $(".err", el).textContent = bad.name === "why" ? "Tell us a little more. At least 40 characters." : bad.name === "agree" ? "Tick the box to agree." : bad.value ? "This does not look right." : "Fill this in first."; return bad.focus(); }
      if (at < 2) { at++; return draw(); }
      const b = $(".btn.main", el); b.disabled = true; b.textContent = "Checking…";
      try { const r = await ask("apply", { ...f, agree: el.agree.checked }); put("educrm:apply", r.token); put("educrm:asking", "", sessionStorage); answer(); }
      catch (x) { const i = [["name", "email", "role"], ["college", "site", "team"], ["why", "agree"]].findIndex((l) => l.includes(x.field)); if (i >= 0) at = i; draw(x.message, x.field); }
    };
    ((field && $(`[name=${field}]`, el)) || $("input,textarea", el)).focus({ preventScroll: true });
  };
  draw();
}
let timer;
async function answer() {
  clearTimeout(timer);
  let a; try { a = await ask("status", { token: applied() }); } catch (e) { if (e.status === 404) { put("educrm:apply", ""); return form(); } toast(e.message, "bad"); timer = setTimeout(answer, 30000); return; }
  const over = a.status !== "waiting", yes = a.status === "approved", line = [["done", "We have your application", day(a.sent)], ["done", "Automatic checks are finished", "Your email, your college and your network"], over ? ["done", "A person has reviewed it", day(a.done)] : ["now", "A person is reviewing it", "Usually within a few hours. You can close this page and come back."], over ? [a.status === "refused" ? "no" : "done", { approved: "Approved", used: "Your office is open", refused: "Not approved", expired: "The approval ran out" }[a.status], a.status === "refused" ? a.why : yes ? `Open it before ${day(a.until)}` : a.status === "expired" ? "Nobody opened the office within three days." : ""] : ["", "The answer appears here", ""]];
  shell(`<h1>${yes ? "You are in" : a.status === "refused" ? "We could not approve this" : a.status === "used" ? "Welcome back" : "We are checking your application"}</h1><p>Application <b>${esc(a.ref)}</b></p><p class="fine">This page only opens with your private link. <button type="button" class="link" id="copy">Copy my link</button></p>`,
    `<ol class="ap-line">${line.map(([c, t, s]) => `<li class="${c}"><i>${c === "done" ? icon("check") : c === "no" ? icon("close") : ""}</i><div><b>${esc(t)}</b><span>${esc(s)}</span></div></li>`).join("")}</ol>${yes ? `<button class="btn main wide" id="open">Open my office</button>` : a.status === "used" ? `<a class="btn main wide" href="/w/${esc(a.office)}">Go to my office</a>` : a.status === "waiting" ? "" : `<button class="btn line wide" id="again">Apply again</button>`}`);
  $("#copy").onclick = () => navigator.clipboard.writeText(`${location.origin}/apply#t=${applied()}`).then(() => toast("Copied. Keep it to yourself."), () => toast("Your browser did not allow copying.", "bad"));
  if ($("#again")) $("#again").onclick = () => { put("educrm:apply", ""); form(); };
  if ($("#open")) $("#open").onclick = async (e) => { const b = e.target; b.disabled = true; b.textContent = "Preparing your office…"; try { location.href = "/w/" + (await createOffice(undefined, applied())).id; } catch (x) { toast(x.message, "bad"); answer(); } };
  if (!over) timer = setTimeout(answer, 30000);
}

// ---------- the person who decides ----------
const WHY = ["We could not confirm that you work at this college.", "The website and the email do not match.", "Your reason does not tell us enough. Please apply again."];
export async function review() {
  document.title = "Applications, EduCRM";
  const k = location.hash.match(/^#k=([\w-]{20,60})$/)?.[1]; if (k) { put("educrm:review", k, sessionStorage); history.replaceState(null, "", location.pathname); }
  let key = get("educrm:review", sessionStorage), tab = "waiting", data;
  const load = async () => { try { data = await ask("list", null, { "x-review": key }); draw(); } catch (e) { put("educrm:review", "", sessionStorage); lock(key ? e.message : ""); } };
  const lock = (err) => { shell(`<h1>Applications</h1><p>Only the person who reviews applications can open this page.</p>`, `<h2>Reviewer’s key</h2><form class="form"><label>Key<input name="k" type="password" required autocomplete="off"></label><p class="err" role="alert">${esc(err)}</p><button class="btn main wide">Open</button></form>`); $("#card form").onsubmit = (e) => { e.preventDefault(); key = e.target.k.value.trim(); put("educrm:review", key, sessionStorage); load(); }; };
  const decide = async (ref, yes, why = "") => { try { await ask("decide", { ref, yes, why }, { "x-review": key }); toast(yes ? "Approved. Their page says so now." : "Refused, with your reason."); load(); } catch (e) { toast(e.message, "bad"); } };
  const draw = () => {
    const wait = data.list.filter((a) => a.status === "waiting"), rest = data.list.filter((a) => a.status !== "waiting"), list = tab === "waiting" ? wait : rest;
    $("#app").innerHTML = `<div class="ap rev"><header class="ap-top"><a class="nav-brand" href="/"><img src="/icon.svg" alt="" width="26" height="26"><span>EduCRM</span></a></header><main><h1>Applications</h1><nav class="lt"><button data-t="waiting" aria-pressed="${tab === "waiting"}">Waiting<em>${wait.length}</em></button><button data-t="done" aria-pressed="${tab === "done"}">Decided<em>${rest.length}</em></button></nav>
      ${list.map((a) => `<article class="ap-card"><header><div><h2>${esc(a.name)}</h2><p>${esc(a.role)}, ${esc(a.college)}</p></div><span class="tag ${{ waiting: "amber", approved: "fresh", used: "fresh", refused: "red" }[a.status]}">${{ waiting: `Sent ${day(a.ts)}`, approved: "Approved", used: "Office opened", refused: "Refused" }[a.status]}</span></header>
        <div class="rev-in"><dl><dt>Email</dt><dd>${esc(a.email)}</dd><dt>Website</dt><dd><a class="link" href="https://${esc(a.site)}" target="_blank" rel="noopener noreferrer">${esc(a.site)}</a></dd><dt>Counsellors</dt><dd>${esc(a.team)}${a.need ? `, worked out as ${esc(a.need)}` : ""}</dd><dt>Why</dt><dd>${esc(a.why)}</dd></dl><ul class="rev-c">${a.checks.map(([t, v]) => `<li class="${v === true ? "yes" : "no"}">${icon(v === true ? "check" : "alert")}${esc(t)}${v === null ? " (could not check)" : v ? "" : ": no"}</li>`).join("")}</ul></div>
        ${a.status === "waiting" ? `<footer><button class="btn main" data-yes="${a.ref}">Approve</button><button class="btn line" data-no="${a.ref}">Refuse</button><a class="btn line" href="mailto:${encodeURIComponent(a.email)}?subject=${encodeURIComponent("Your EduCRM application " + a.ref)}">Write to them first</a></footer>` : a.status === "refused" ? `<p class="fine">${esc(a.no)}</p>` : ""}</article>`).join("") || `<p class="ap-none">${tab === "waiting" ? "Nobody is waiting." : "Nothing decided yet."}</p>`}</main></div>`;
    $$("[data-t]").forEach((b) => (b.onclick = () => { tab = b.dataset.t; draw(); }));
    $$("[data-yes]").forEach((b) => (b.onclick = () => decide(b.dataset.yes, true)));
    $$("[data-no]").forEach((b) => (b.onclick = () => modal(`<h2>Why not?</h2><p>They will read this.</p><form class="form"><label>Reason<select name="why">${WHY.map((w) => `<option>${w}</option>`).join("")}</select></label><button class="btn main wide">Refuse</button></form>`, (d, close) => { $("form", d).onsubmit = (e) => { e.preventDefault(); decide(b.dataset.no, false, e.target.why.value); close(); }; })));
  };
  key ? load() : lock("");
}
