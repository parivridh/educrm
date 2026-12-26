// The counsellor's shortcuts and small windows: jump to anything, keys, call outcomes, campus visits and a moment to undo.
import { $, $$, esc, icon, modal, toast, CH } from "./ui.js";
import { followUps } from "./insights.js";

export const KEYS = [["Ctrl K", "Jump to a student or an action"], ["/", "Search"], ["J  K", "Next or previous student"], ["R", "Write a reply"], ["N", "Write a private note"], ["C", "Call"], ["Esc Esc", "Hide the screen"], ["?", "This list"]];
export const help = () => modal(`<h2>Keyboard shortcuts</h2><dl class="keys">${KEYS.map(([k, what]) => `<dt>${k.split("  ").map((x) => `<kbd>${x}</kbd>`).join(" ")}</dt><dd>${what}</dd>`).join("")}</dl>`);

// Type a few letters, press Enter.
export function palette(items) {
  modal(`<h2 class="sr">Jump to</h2><input class="pal-q" type="search" placeholder="Jump to a student or an action" aria-label="Jump to a student or an action" autocomplete="off"><ul class="pal" role="listbox"></ul>`, (d, close) => {
    const q = $(".pal-q", d), list = $(".pal", d);
    let shown = [], at = 0;
    const draw = () => {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      shown = items.filter((i) => words.every((w) => i.find.toLowerCase().includes(w))).slice(0, 8); at = Math.min(at, Math.max(0, shown.length - 1));
      list.innerHTML = shown.map((i, n) => `<li role="option" aria-selected="${n === at}" data-n="${n}"><b>${esc(i.name)}</b><span>${esc(i.note || "")}</span></li>`).join("") || `<li class="none">Nothing matches.</li>`;
    };
    const run = (n) => { const i = shown[n]; if (i) { close(); i.run(); } };
    q.oninput = () => { at = 0; draw(); };
    q.onkeydown = (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % (shown.length || 1); draw(); }
      if (e.key === "Enter") { e.preventDefault(); run(at); }
    };
    list.onclick = (e) => { const li = e.target.closest("[data-n]"); if (li) run(+li.dataset.n); };
    draw(); setTimeout(() => q.focus(), 0);
  });
}

// Right after a call, while it is fresh: how it went, and one line to remember.
export const OUTCOMES = ["Interested", "Call back", "Not sure yet", "No answer", "Wrong number"];
export function outcome(name, save) {
  modal(`<h2>How did the call with ${esc(name)} go?</h2><label class="when">A line to remember (optional)<input id="onote" maxlength="200" autocomplete="off"></label><div class="stack">${OUTCOMES.map((o) => `<button class="btn line wide" data-o="${o}">${o}</button>`).join("")}</div><p class="fine">“Call back” also sets a follow-up for tomorrow at 10.</p>`, (d, close) => {
    $$("[data-o]", d).forEach((b) => (b.onclick = () => { const note = $("#onote", d).value.trim(); close(); save(b.dataset.o, note, b.dataset.o === "Call back" ? followUps().find(([k]) => k === "Tomorrow 10 am")[1] : 0); }));
  });
}

// A campus visit in two presses: the message goes out and the reminder is set.
export function visit(name, via, book) {
  const when = [];
  for (let i = 1; i <= 4; i++) for (const h of [11, 15]) { const d = new Date(); d.setDate(d.getDate() + i); d.setHours(h, 0, 0, 0); if (d.getDay()) when.push(d); }
  const say = (d) => `${d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, ${h12(d)}`, h12 = (d) => (d.getHours() === 11 ? "11 am" : "3 pm");
  modal(`<h2>Book a campus visit</h2><p>Pick a time. ${esc(name)} gets it by ${CH[via]}, and you get a reminder.</p><div class="slots2">${when.map((d, i) => `<button class="btn line" data-v="${i}">${say(d)}</button>`).join("")}</div>`, (d, close) => {
    $$("[data-v]", d).forEach((b) => (b.onclick = () => { const t = when[+b.dataset.v]; close(); book(`Your campus visit is set for ${say(t)}. Bring a parent along if you like. See you!`, t.getTime()); }));
  });
}

// Five seconds to change your mind before a message leaves.
export function undoable(host, label, send, undo) {
  let left = 5, timer, done = false;
  const bar = document.createElement("div");
  bar.className = "undo"; bar.setAttribute("role", "status");
  const text = () => (bar.firstElementChild.textContent = `${label} in ${left}…`);
  bar.innerHTML = `<span></span><button type="button" class="btn line">Undo</button><button type="button" class="link">Send now</button>`;
  const end = (go) => { if (done) return; done = true; clearInterval(timer); bar.remove(); go(); };
  bar.children[1].onclick = () => end(undo); bar.children[2].onclick = () => end(send);
  text(); host.append(bar);
  timer = setInterval(() => (--left > 0 ? text() : end(send)), 1000);
  return { now: () => end(send), drop: () => end(() => {}) };
}

// What this person has done today, on this computer. A count for them, not a measure of them.
export function tally(user, add) {
  const key = `educrm:today:${user}:${new Date().toDateString()}`;
  let t; try { t = JSON.parse(localStorage.getItem(key)); } catch {}
  t ||= { sent: 0, calls: 0, who: [] };
  if (add) { add(t); try { localStorage.setItem(key, JSON.stringify(t)); } catch { toast("This browser cannot keep today’s count."); } }
  return t;
}
export const chip = (text, kind = "") => `<span class="chip ${kind}">${esc(text)}</span>`;
export const waitIcon = (ch) => (ch && CH[ch] ? `<i class="via ch-${ch}" title="Last wrote on ${CH[ch]}">${icon(ch)}</i>` : "");
