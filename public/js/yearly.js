// Once a year EduCRM hands the manager its own report card and one question: would you hire it again? The marks are counted from the
// college's own year, and the answer goes in the log.
import { $, $$, esc, icon, toast } from "./ui.js";
import * as A from "./api.js";
import { FREE_SEATS } from "./insights.js";
import { span } from "./boss.js";

const day = (t) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
// Each mark: the question, what happened, the pass mark in words, and whether it passed. No replies yet is neither.
export const marks = (r, seats) => [
  ["chat", "Did students get an answer?", `${r.answered} of ${r.asked}`, "Pass: 95 in every 100", r.asked ? r.answered / r.asked >= 0.95 : null],
  ["clock", "Was it quick?", span(r.reply), "Pass: a first reply within an hour", r.reply === null ? null : r.reply <= 36e5],
  ["calendar", "Were promises kept?", r.late ? `${r.late} overdue` : "None overdue", "Pass: fewer than 1 in 10 follow-ups overdue", r.open ? r.late / r.open < 0.1 : null],
  ["shield", "Did the data stay in?", `${r.stopped} blocked`, "Pass: every attempt stopped and written down", r.sealed],
  ["lock", "Can you trust the log?", r.sealed ? "Untouched" : "Broken", `Checked just now, newest ${r.checked} of ${r.logged} lines`, r.sealed],
  ["chart", "Was it worth the money?", seats <= FREE_SEATS ? "₹0" : "From $5 a month", `Hosting for ${seats} counsellors`, true],
];
let kept = null, asking = false, no = false;
export function yearly(el, S, st, app) {
  if (!kept) { el.innerHTML = `<p class="fine wide">Counting the year…</p>`; if (!asking) { asking = true; A.api("GET", "/yearly").then((r) => { kept = r; asking = false; app.redraw(); }, () => { asking = false; }); } return; }
  if (el.contains(document.activeElement) && document.activeElement.matches("textarea")) return;
  const r = kept, list = marks(r, S.staff.filter((s) => s.role === "counsellor").length), pass = list.filter((m) => m[4]).length, due = Date.now() > r.due, ask = !r.last || due || no === "ask";
  const draw = () => {
    el.innerHTML = `<section class="yr wide"><header><div><h2>Would you hire EduCRM again?</h2><p>Judge it the way you would judge a person: by the year, not by the promise.</p></div><div class="yr-n" role="img" aria-label="${pass} of ${list.length} marks passed"><b>${pass}<i>/${list.length}</i></b><span>marks passed</span></div></header>
      <ul>${list.map(([i, q, v, p, ok]) => `<li class="${ok === null ? "" : ok ? "ok" : "think"}">${icon(i)}<div><b>${q}</b><p>${p}</p></div><strong>${esc(v)}</strong><em>${ok === null ? "Too early" : ok ? `${icon("check")}Passed` : `${icon("alert")}Think`}</em></li>`).join("")}</ul>
      <footer>${ask ? `<div><b>Knowing what you know now, would you hire it again?</b><p>If the answer is not a quick yes, you have some thinking to do.</p></div><div class="row"><button class="btn main" data-yes>Yes, hire it again</button><button class="btn line" data-no>No</button></div>${no === true ? `<form class="yr-why"><label>What has to get better?<textarea maxlength="200" rows="2" required></textarea></label><button class="btn main">Put it on record</button></form>` : ""}`
        : `<div><b>${esc(r.last.who)} answered “${r.last.again ? "Yes, hire it again" : "No"}” on ${day(r.last.ts)}</b><p>${r.last.why ? `${esc(r.last.why)}. ` : ""}Asked again on ${day(r.due)}.</p></div><div class="row"><button class="btn line" data-again>Answer again</button></div>`}</footer></section>
      <p class="fine wide">Counted from ${day(r.since)} until today. Nobody can edit a mark. A slow reply can be the software or the team, so look at both.</p>`;
    const send = async (again, why) => { try { kept = await A.api("POST", "/yearly", { again, why }); no = false; toast(again ? "Hired for another year. It is in the log." : "On record. Now you know what to ask for.", again ? "good" : "look"); app.redraw(); } catch (e) { toast(e.message, "bad"); } };
    if ($("[data-yes]", el)) $("[data-yes]", el).onclick = () => send(true);
    if ($("[data-no]", el)) $("[data-no]", el).onclick = () => { no = true; draw(); $("textarea", el).focus(); };
    if ($("[data-again]", el)) $("[data-again]", el).onclick = () => { no = "ask"; app.redraw(); };
    const f = $(".yr-why", el); if (f) f.onsubmit = (e) => { e.preventDefault(); const why = $("textarea", f).value.trim(); document.activeElement.blur(); send(false, why); };
  };
  draw();
}
export const fresh = () => { kept = null; };
