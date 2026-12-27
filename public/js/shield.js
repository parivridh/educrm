// Three jobs around keeping accounts and people safe: linking an authenticator app, looking back at whose files somebody opened,
// and what to do in the 72 hours after a data breach.
import { $, $$, esc, icon, modal, toast, ago, clock } from "./ui.js";
import { sound } from "./sound.js";
import * as A from "./api.js";
import { code } from "./channels.js";

const HOUR = 36e5, NL = "\n";
const date = (ts) => new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }), when = (ts) => `${date(ts)}, ${clock(ts)}`, many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

export async function linkApp(S, done = () => {}) {
  let r; try { r = await A.api("POST", "/app", {}); } catch (e) { return toast(e.message, "bad"); }
  modal(`<h2>Link an authenticator app</h2><p>Google Authenticator, Microsoft Authenticator or any other. From then on signing in takes your PIN and the code on your phone.</p>
    <div class="link2"><div class="qr">${code(r.link)}</div><div><ol><li>Open the app on your phone and scan this square.</li><li>Type the six digits it shows.</li></ol>
      <form class="form"><label>Code from the app<input name="code" required inputmode="numeric" pattern="\\d{6}" maxlength="6" autocomplete="one-time-code"></label><button class="btn main wide">Link it</button><p class="err" role="alert"></p></form></div></div>
    <details class="fine"><summary>I cannot scan it</summary>Choose “Enter a setup key” in the app and type <b class="seal">${r.secret.match(/.{4}/g).join(" ")}</b></details>`, (d, close) => {
    $("form", d).onsubmit = async (e) => {
      e.preventDefault();
      try {
        const { spare } = await A.api("POST", "/app", { code: e.target.code.value }); S.me.app = true; sound("tick"); close(); done();
        modal(`<h2>Your app is linked</h2><p>Write this spare code on paper and keep it at home. If you lose your phone it lets you in once.</p><p class="spare">${esc(spare)}</p><button class="btn main wide" data-x>I wrote it down</button>`);
      } catch (x) { $(".err", d).textContent = x.message; }
    };
  });
}

// Whose files did this person open? The same list serves a quiet question and a breach report.
const DAYS = [["1", "Last 24 hours"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["365", "Last year"]];
export function opened(S, who, app, start) {
  const first = who.split(" ")[0], names = new Map(S.leads.map((l) => [l.id, l]));
  modal(`<h2>${start ? "Start a breach report" : `Files ${esc(first)} opened`}</h2>${start ? `<p>Choose whose account was misused and when. EduCRM finds every student who was affected.</p><label class="fld1">Account<select id="ow">${S.staff.map((s) => `<option ${s.name === who ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>` : ""}
    <label class="fld1">When<select id="od">${DAYS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label><div id="ol" aria-live="polite"></div>
    ${start ? `<button class="btn red wide" id="os">Start the report</button>` : `<button class="btn line wide" id="ob">Something is wrong, start a breach report</button>`}`, (d, close) => {
    const range = () => ({ who: $("#ow", d)?.value || who, from: Date.now() - $("#od", d).value * 24 * HOUR, to: Date.now() });
    const load = async () => {
      try {
        const { students: s } = await A.api("POST", "/breach", range());
        $("#ol", d).innerHTML = s.length ? `<p class="fine">${many(s.length, "student")}</p><ul class="rw short">${s.slice(0, 60).map((x) => `<li><div><b>${esc(names.get(x.id)?.name || x.roll)}</b><p>${esc(x.roll)}, opened ${x.times === 1 ? "once" : `${x.times} times`}${x.papers ? `, ${many(x.papers, "document")}` : ""}, last ${ago(x.ts)}</p></div></li>`).join("")}</ul>` : `<p class="empty">No files were opened in this time.</p>`;
      } catch (e) { $("#ol", d).innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    };
    $("#od", d).onchange = load; if ($("#ow", d)) $("#ow", d).onchange = load; load();
    if (start) $("#os", d).onclick = async () => { try { const v = range(), r = await A.api("POST", "/breach", { ...v, start: true }); S.breach = { ...v, found: r.found, n: r.students.length, told: 0 }; close(); app.redraw(); report(S, app); } catch (e) { toast(e.message, "bad"); } };
    else $("#ob", d).onclick = () => { close(); opened(S, who, app, true); };
  });
}

export const left = (b) => { const h = Math.floor((b.found + 72 * HOUR - Date.now()) / HOUR); return h < 0 ? "The 72 hours are over" : `${many(h, "hour")} left`; };
// The board gets facts and counts. There is no name, number or email in it, so it is the one thing that may leave the office.
const words = (b, blocked) => ["Personal data breach: report to the Data Protection Board of India", "", `1. Found on: ${when(b.found)}`, `2. What happened: the staff account of one person was misused between ${when(b.from)} and ${when(b.to)}.`, `3. Whose data: ${many(b.n, "student")} whose files were opened in that time.`,
  "4. What could be seen: name, course, city, messages, and documents where they were opened. Phone numbers and emails are hidden from every member of staff, and lists cannot be exported.", `5. What we did: the account was locked, every login was ended, and ${many(b.told, "affected student")} ${b.told === 1 ? "was" : "were"} told.`,
  `6. What stops it from happening again: registered computers only, office network only, a lock after too many files, ${many(blocked, "attempt")} blocked so far, and a log that shows any change.`, "7. Contact at the college: (fill in the name of your data protection contact)"].join(NL);

export async function report(S, app) {
  const b = S.breach, u = S.staff.find((s) => s.name === b.who); let r;
  try { r = await A.api("POST", "/breach", { who: b.who, from: b.from, to: b.to }); } catch (e) { return toast(e.message, "bad"); }
  const text = `Around ${date(b.to)} a staff account at our college was misused and your admission file was opened. Your phone number and email were never visible. We have closed the account. Be careful with calls or messages that ask for money or a code. Questions? Reply here.`;
  modal(`<h2>Breach report</h2><p>${esc(b.who)}, ${esc(when(b.from))} to ${esc(when(b.to))}. <b class="warn">${left(b)}</b> to report it.</p>
    <ol class="br3"><li class="${!u || u.locked ? "ok" : ""}" id="b1"><div><b>Stop it</b><p>${!u || u.locked ? "The account is closed." : u.role === "manager" ? "Change this manager’s PIN under People." : `Lock ${esc(b.who)}’s account on every computer.`}</p></div>${u && !u.locked && u.role !== "manager" ? `<button class="btn red" id="bl">Lock it now</button>` : ""}</li>
      <li class="${b.told ? "ok" : ""}"><div><b>Tell the ${many(r.students.length, "student")}</b><p>${b.told ? `${b.told} told.` : "The law asks you to tell each of them without delay."}</p>${b.told || !r.students.length ? "" : `<textarea id="bt" rows="5" aria-label="Message to the students">${esc(text)}</textarea><button class="btn main" id="bs">Send to ${many(r.students.length, "student")}</button>`}</div></li>
      <li><div><b>Report to the Data Protection Board</b><p>The report is written for you, without a single name or number in it.</p><textarea readonly rows="7" aria-label="Report" id="br">${esc(words(b, S.blocked))}</textarea><div class="row"><button class="btn line" id="bc">Copy the report</button><button class="btn main" id="bd">The board has it, close this</button></div></div></li></ol><p class="err" role="alert"></p>`, (d, close) => {
    const go = (id, fn) => { const x = $(id, d); if (x) x.onclick = async () => { x.disabled = true; try { await fn(); } catch (e) { x.disabled = false; $(".err", d).textContent = e.message; } }; }, again = () => { close(); app.redraw(); report(S, app); };
    go("#bl", async () => { await A.api("POST", "/lock", { user: u.id }); u.locked = 1; again(); });
    go("#bs", async () => { const x = await A.api("POST", "/breach/tell", { ids: r.students.map((s) => s.id), text: $("#bt", d).value }); S.breach.told += x.told; sound("tick"); toast(`${many(x.told, "student")} told${x.missed ? `, ${x.missed} left no way to reach them` : ""}.`, "good"); again(); });
    go("#bc", async () => { await navigator.clipboard.writeText($("#br", d).value); $("#bc", d).disabled = false; toast("Copied. There is no student’s name or number in it.", "good"); });
    go("#bd", async () => { await A.api("POST", "/breach/done", {}); S.breach = null; close(); app.redraw(); toast("The breach report is closed. It stays in the activity log.", "good"); });
  });
}
