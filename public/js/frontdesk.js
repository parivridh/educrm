// The front desk. Staff add a name and get a profile icon and a roll number. No screen has a box for a phone number: the student
// scans a code and types it on their own phone, or behind dots on this computer when they have no phone with them.
import { $, esc, icon, modal, toast, calm } from "./ui.js";
import { avatar } from "./today.js";
import { sound } from "./sound.js";
import * as A from "./api.js";
import qrcode from "./qrcode.mjs";
import { AGREE } from "./templates.js";

let app, card = null, adding = false; // the card on screen that waits for a student
export const setup = (tools) => { app = tools; };
export const busy = () => adding;
const first = (name) => esc(name.split(" ")[0]), LOCK = `<svg class="biglock" viewBox="0 0 24 24" aria-hidden="true"><path class="bow" d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/><path d="M5 10.500h14v10H5z"/><path class="tick2" d="M9 15.500l2.200 2.200 4-4.200"/></svg>`;

export function addStudent() {
  const S = app.S, sel = (n, o) => `<select name="${n}">${o.map((x) => `<option>${esc(x)}</option>`).join("")}</select>`;
  modal(`<h2>Add a student</h2><form class="form"><label>Name<input name="name" required minlength="2" maxlength="60" autocomplete="off"></label><div class="two"><label>Course${sel("course", S.courses)}</label><label>Language${sel("lang", S.langs)}</label></div><label>What do they want to know? (optional)<input name="note" maxlength="300" autocomplete="off"></label>
    <p class="nonum">${icon("lock")}<span>No phone number here. The student types it on their own phone, so nobody in the office sees it.</span></p><button class="btn main wide">Add student</button><p class="err" role="alert"></p></form>`, (d, close) => {
    $("form", d).onsubmit = async (e) => {
      e.preventDefault(); const b = $(".btn.main", d), f = Object.fromEntries(new FormData(e.target)); b.disabled = adding = true;
      try { const r = await A.api("POST", "/walkin", f); close(); show({ ...r, id: r.mine && r.id, on: r.id, about: `${f.course}, ${f.lang}` }); sound("arrive"); }
      catch (x) { b.disabled = false; x.gate ? (close(), app.trouble(x)) : ($(".err", d).textContent = x.message); }
      adding = false;
    };
  });
}
// The same card for a student we already have, whose number is missing or has changed.
export async function askNumber(l) {
  const r = await app.act(() => A.api("POST", `/lead/${l.id}/ask`));
  if (r) show({ id: l.id, on: l.id, name: l.name, roll: l.roll, owner: app.staffName(l.owner), about: `${l.course}, ${l.lang}`, code: r.code });
}
// The server says that a student has typed their number. Which number, it never says.
export function heard(m) {
  if (card?.on === m.id && card.d.isConnected) return card.done(m);
  const l = app.lead(m.id); toast(m.how === "new" ? `${l ? l.name.split(" ")[0] : "The student"} typed their own number. It is locked.` : m.how === "known" ? `That walk-in was here before${m.roll ? `, as ${m.roll}` : `, with ${m.owner}`}` : "Another student already has that number. Nothing was changed.", m.how === "taken" ? "look" : "good");
}

// On the left who they are to the office: an icon, a name, a roll number. On the right the code for their phone.
function show({ id, on, name, roll, owner, about, code }) {
  const who = first(name), link = `${location.origin}/e/${A.office}#d=${code}`;
  modal(`<div class="fd"><section class="idcard">${avatar(name)}<h2>${esc(name)}</h2><b class="rollno">${esc(roll)}</b><p>${esc(about)}<br>With ${esc(owner || "nobody yet")}</p></section><section class="scan"></section></div>`, (d, close) => {
    const box = $(".scan", d), on2 = (sel, fn) => { const b = $(sel, box); if (b) b.onclick = fn; }; let code1;
    d.classList.add("wide1"); count($(".rollno", d), roll);
    const scan = () => {
      box.innerHTML = `<h3>Ask ${who} to scan this</h3><p>They type their number on their own phone. Nobody here sees it.</p><canvas role="img" aria-label="Code for ${who}’s phone"></canvas><p class="waits" role="status">Waiting for ${who}<span class="dots3"><i></i><i></i><i></i></span></p><div class="links"><button class="link" data-here>No phone? Type it here</button>${app.S.demo ? `<button class="link" data-phone>Show me the phone page</button>` : ""}</div>`;
      code1 = tiles($("canvas", box), link);
      on2("[data-here]", here); on2("[data-phone]", () => window.open(link, "_blank", "width=420,height=760,noopener"));
    };
    const here = () => {
      box.innerHTML = `<h3>Turn the screen to ${who}</h3><p>The digits show as dots, so nobody around can read them.</p><form class="form"><label>Phone number<input name="phone" class="dotted" required inputmode="numeric" maxlength="16" autocomplete="off" placeholder="10 digits"></label><label class="tick"><input type="checkbox" name="consent" required><span>${AGREE.desk}</span></label><button class="btn main wide">Lock my number</button><p class="err" role="alert"></p></form><div class="links"><button class="link" data-back>Show the code again</button></div>`;
      code1 = null; on2("[data-back]", scan); $("input", box).focus();
      $("form", box).onsubmit = async (e) => {
        e.preventDefault(); const b = $(".btn", box); b.disabled = true;
        try { await A.open("POST", "/desk", { code, phone: e.target.phone.value, consent: e.target.consent.checked, words: "desk", here: true }); setTimeout(() => card?.d === d && card.done({ how: "new" }), 1500); } // the live line usually says so first
        catch (x) { b.disabled = false; $(".err", box).textContent = x.message; }
      };
    };
    const done = async (m) => {
      card = null; await code1?.close(); if (!d.isConnected) return;
      const [head, text, open] = {
        new: ["Number locked", `${who} typed it. No screen in this office will ever show it.`, id],
        known: [`${who} was here before`, m.roll ? "Same student, so this visit is now on their old timeline. They keep their first roll number." : `They are with ${esc(m.owner)}. This visit was added there.`, m.now],
        taken: ["That number is taken", `Another student already has it, so nothing was changed. ${who} was not told.`, null],
      }[m.how];
      if (m.roll) { const r = $(".rollno", d); r.textContent = m.roll; r.classList.add("newroll"); }
      box.innerHTML = `<div class="shut1 ${m.how}">${LOCK}<h3>${head}</h3><p role="status">${text}</p>${open ? `<button class="btn main" data-open>Open ${who}</button>` : `<button class="btn line" data-x>Close</button>`}</div>`;
      sound(m.how === "taken" ? "block" : "open"); on2("[data-open]", () => { close(); app.pick(open); });
    };
    card = { d, on, done }; scan();
  });
}
// The roll number runs up to its place, because it was given this second.
function count(el, roll) {
  const [, head, tail] = roll.match(/^(.*-)(\d+)$/) || []; if (calm || !tail) return;
  const to = +tail, from = Math.max(0, to - 24), t0 = performance.now();
  (function f(t) { const k = Math.min(1, (t - t0) / 620); el.textContent = head + String(Math.round(from + (to - from) * (1 - (1 - k) ** 3))).padStart(tail.length, "0"); if (k < 1 && el.isConnected) requestAnimationFrame(f); })(t0);
}
// The code as small tiles. They grow from the middle, and close up again once the number is in.
function tiles(canvas, text) {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), side = n + 8, px = Math.max(4, Math.floor(224 / side)), d = Math.min(devicePixelRatio || 1, 3), g = canvas.getContext("2d");
  canvas.width = canvas.height = side * px * d; canvas.style.width = canvas.style.height = side * px + "px";
  const draw = (k) => {
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = "#fff"; g.fillRect(0, 0, side * px, side * px); g.fillStyle = "#0b0b11";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!q.isDark(r, c)) continue;
      const s = Math.min(1, Math.max(0, k * 2 - Math.hypot(r - n / 2, c - n / 2) / (n * 0.71))) * px, at = (px - s) / 2; if (s) g.fillRect((c + 4) * px + at, (r + 4) * px + at, s, s);
    }
  };
  const run = (from, to, ms) => new Promise((ok) => {
    if (calm) { draw(to); return ok(); }
    const t0 = performance.now(); setTimeout(ok, ms + 300);
    (function f(t) { const k = Math.min(1, (t - t0) / ms); draw(from + (to - from) * k); k < 1 && canvas.isConnected ? requestAnimationFrame(f) : ok(); })(t0);
  });
  run(0, 1, 700);
  return { close: () => run(1, 0, 420) };
}
