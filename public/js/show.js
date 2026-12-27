// The moving parts of the front page: the padlock that watches the pointer, the tabs over the big screen, the list that plays by
// itself, and the picker that says what each role can do. Everything here also works with animations off.
import { $, $$, icon, calm } from "./ui.js";
import { themed } from "./halftone.js";
import { caution } from "./caution.js";
export const lock = (cls = "") => `<svg class="lk ${cls}" viewBox="0 0 120 140" aria-hidden="true"><path class="lk-top" d="M34 66V42a26 26 0 0 1 52 0v24"/><rect class="lk-body" x="8" y="56" width="104" height="80" rx="24"/><g class="lk-eyes"><ellipse cx="43" cy="84" rx="16" ry="19"/><ellipse cx="77" cy="84" rx="16" ry="19"/><g class="lk-look"><circle cx="43" cy="84" r="8"/><circle cx="77" cy="84" r="8"/></g></g><path class="lk-smile" d="M50 116q10 8 20 0"/></svg>`;
export const shot = (k, alt, cls = "") => `<img class="${cls}" data-src="/shots/${k}.jpg" alt="${alt}">`;

// The film of the real app. Each step names the line of the brief it answers, and pressing a step jumps there.
// The first number is the second it begins in the film.
const DEMO = [
  [0, "A new enquiry arrives", "Capture every lead and share it out", "Meera asks from her own phone. A second later she is on Ananya’s list, chosen by course and language.", "Ananya Rao", "counsellor"],
  [4.5, "One timeline, one reply", "Every channel reaches one student timeline", "Lakshmi’s WhatsApp, emails and calls sit in one list. One press drafts the answer, and Ananya approves it.", "Ananya Rao", "counsellor"],
  [15.7, "A call with no number", "Contacts stay masked", "Ananya rings Lakshmi. Both of them see only the college’s number.", "Ananya Rao", "counsellor"],
  [20.9, "One step closer to joining", "A counselling pipeline", "Drag the card, and every screen in the office follows.", "Ananya Rao", "counsellor"],
  [25.5, "She tries to take the list", "Bulk export is blocked", "No file is made. Her screen locks on the spot.", "Ananya Rao", "counsellor"],
  [30.9, "The manager already knows", "Every view is logged", "The alarm rings on Vikram’s screen, and the log shows each step that led to it.", "Vikram Sethi", "manager"],
  [39, "What it costs", "The lowest cost for each counsellor", "₹0 for 20 counsellors, beside the published prices of the others.", "Vikram Sethi", "manager"],
];
const END = 45;
export const screens = () => `<div class="mi-demo"><ol class="mi-steps">${DEMO.map(([, h, ask, p], i) => `<li><button type="button" data-step="${i}"${i ? "" : ' aria-current="step"'}><b>${h}</b><span><em>The brief: ${ask}</em>${p}</span><i aria-hidden="true"></i></button></li>`).join("")}</ol>
  <div class="mi-reel">${lock("big")}<div class="mi-frame"><div class="mi-bar2"><span class="mi-who"></span>${caution()}<button type="button" class="mi-stop" aria-label="Play the film">${icon("play")}</button></div><video muted playsinline loop preload="none" aria-label="A film of the real app, pressed through from a new enquiry to the cost page. The steps beside it say what happens."></video></div></div></div>`;

const CAN = {
  "a counsellor": [["call", "Call", "Ring a student without seeing the number"], ["whatsapp", "Reply", "WhatsApp, SMS, email and web chat from one box"], ["spark", "Fix my words", "Type it rough and AI tidies it"], ["shield", "Read the worry", "See what is holding a student back"], ["calendar", "Follow up", "Pick a day and it reminds you"], ["walkin", "Add a walk-in", "They scan a code and type their own number"], ["pipeline", "Move a student", "Drag the card and every screen keeps up"], ["search", "Ask anything", "Ctrl K, then type it in plain words"]],
  "a team lead": [["people", "See every student", "Not only your own"], ["system", "Move students", "Hand one to another counsellor"], ["chart", "Open Reports", "How admissions are going this week"], ["clock", "Spot long waits", "Who has been left without an answer"], ["file", "Read why they left", "The reasons, counted"], ["spark", "Try a what if", "See what one better step would bring"], ["check", "Fix this first", "The one change that matters most"], ["inbox", "Step in", "Open any conversation and help"]],
  "the accounts office": [["file", "Record fees", "Mark a fee as received, and every screen knows"], ["cap", "See fee-stage students", "Only those who have applied or joined"], ["lock", "Nothing else", "No chats, notes, numbers or towns are sent to them"], ["shield", "Leave a trail", "Any other try is refused and logged"]],
  "a manager": [["lock", "Lock a person out", "One press, on every screen they have open"], ["shield", "Read the log", "Every view, every try, in order"], ["check", "Check for tampering", "Proves nobody edited the log"], ["home", "Approve a device", "New computers wait for your yes"], ["clock", "Set office hours", "Nobody signs in at midnight"], ["people", "Add or remove staff", "Leavers take nothing with them"], ["file", "Bring in the old list", "Numbers are scrambled on the way in"], ["system", "Share students out", "By language and by course"]],
};
// A small moving picture for each kind of card. It moves only while its card is the one being shown.
const ART = {
  call: `<i class="a-ring"></i><i class="a-ring"></i><u class="a-dot">${icon("call")}</u>`,
  whatsapp: `<p class="a-in"></p><p class="a-out"></p>`,
  spark: `<p class="a-rough"></p><p class="a-neat"></p>`,
  shield: `<p></p><p class="a-hit"></p><p></p><i class="a-scan"></i>`,
  calendar: `<div class="a-days">${"<s></s>".repeat(10)}</div>`,
  walkin: `<div class="a-code">${"<s></s>".repeat(16)}</div><i class="a-scan"></i>`,
  pipeline: `<div class="a-cols"><s></s><s></s><s></s><u></u></div>`,
  search: `<div class="a-find">${icon("search")}<b></b></div>`,
  people: `<div class="a-ppl"><u>AR</u><u>FK</u><u>RM</u><u>+</u></div>`,
  system: `<div class="a-swap"><u>AR</u><i></i><u>FK</u></div>`,
  chart: `<div class="a-bars"><s></s><s></s><s></s><s></s><s></s></div>`,
  clock: `<svg class="a-clock" viewBox="0 0 48 48"><circle cx="24" cy="24" r="19"/><path class="h" d="M24 24h9"/><path class="m" d="M24 24V9"/></svg>`,
  file: `<div class="a-file"><s></s><s></s><s></s></div>`,
  check: `<div class="a-links"><u></u><i></i><u></u><i></i><u></u></div>`,
  inbox: `<p class="a-in"></p><p class="a-out"></p>`,
  cap: `<div class="a-ppl"><u>SK</u><u>NR</u></div>`,
  lock: `<svg class="a-lock" viewBox="0 0 48 48"><path class="top" d="M15 23v-6a9 9 0 0 1 18 0v6"/><rect x="10" y="22" width="28" height="19" rx="5"/></svg>`,
  home: `<div class="a-pc"><b></b><u>${icon("check")}</u></div>`,
};
export const roles = () => `<div class="mi-pick"><span>What</span><select aria-label="Role">${Object.keys(CAN).map((r) => `<option${r === "a manager" ? " selected" : ""}>${r}</option>`).join("")}</select><span>can do</span></div><ul class="mi-skills"></ul>`;

const STEPS = [["spark", "Writes the reply", "Type it rough. AI turns it into a clear message, and nothing is sent until a person presses Send."], ["search", "Spots the worry", "Fees, hostel, a visit. It reads the chat and shows what still has no answer."], ["pipeline", "Picks the next move", "It says who is most likely to join and what to do for them now."], ["shield", "Never sees a number", "Names are swapped and numbers are taken out before the AI reads a word."]];
const SCENES = [
  `<div class="sc"><b>Reply to Meera</b><p class="sc-in">yes sat visit ok, can show hostel also</p><p class="sc-ai"><i>${icon("spark")}Written by AI</i>Yes, Saturday works for a visit. We can show you the hostel too.</p><span class="sc-btn">Send</span></div>`,
  `<div class="sc"><b>On Rahul’s mind</b><p class="sc-in">Can I pay the first semester in two parts?</p><ul class="sc-list"><li class="open">${icon("clock")}Fees<em>Not answered</em></li><li>${icon("check")}Dates<em>Answered</em></li><li>${icon("check")}Hostel<em>Answered</em></li></ul></div>`,
  `<div class="sc"><b>Best next move</b><p class="sc-ai"><i>${icon("spark")}Reply to Simran</i>Waiting for an answer. Chance of joining 81 out of 100.</p><ul class="sc-list"><li>${icon("call")}Call Zoya<em>50</em></li><li>${icon("calendar")}Remind Kabir<em>43</em></li></ul></div>`,
  `<div class="sc"><b>What the AI reads</b><p class="sc-in">Student A asked about BBA fees. Phone: removed. Email: removed.</p><ul class="sc-list"><li>${icon("lock")}Phone number<em>Never sent</em></li><li>${icon("lock")}Email address<em>Never sent</em></li><li>${icon("lock")}Real name<em>Swapped</em></li></ul></div>`,
];
// Four panels that stack up as the page scrolls. Nothing to press.
export const helper = () => `<div class="mi-stack">${STEPS.map(([k, h, p], i) => `<article style="--i:${i}"><div><i>${icon(k)}</i><h3>${h}</h3><p>${p}</p><span class="mi-dash" aria-hidden="true">${STEPS.map((_, n) => `<u class="${n === i ? "on" : ""}"></u>`).join("")}</span></div><div class="mi-paint"><div aria-hidden="true">${SCENES[i]}</div>${caution()}</div></article>`).join("")}</div>`;

// A row of cards that drifts sideways for ever and waits while a pointer or the keyboard is on it. Only the first set is read aloud.
export const loop = (items) => `<div class="mi-belt">${[0, 1, 2, 3].map((n) => `<ul${n ? ' aria-hidden="true"' : ""}>${items}</ul>`).join("")}</div>`;
const who = (a, on = "") => `<span class="p-av ${on}">${a}</span>`;
export const PICS = [
  `<div class="p-trap"><s></s><s></s><s></s><span class="p-btn">Export</span><b>${icon("lock")}Locked</b></div>`,
  `<div class="p-share"><span class="p-chip">Kannada, BBA</span><div>${who("AR", "on")}${who("FK")}${who("RM")}</div><em>Goes to Ananya</em></div>`,
  `<div class="p-wait"><p class="on">Simran<em>2 days</em></p><p>Nikhil<em>23 h</em></p><p>Riya<em>12 min</em></p></div>`,
  `<div class="p-bait"><p>${icon("file")}Student numbers backup</p><b>${icon("shield")}Manager told, 10:45</b></div>`,
  `<div class="p-cal">${["M", "T", "W", "T", "F", "S", "S"].map((d) => `<i>${d}</i>`).join("")}${Array.from({ length: 14 }, (_, n) => `<span class="${n === 9 ? "on" : ""}">${n + 1}</span>`).join("")}</div>`,
];


export function show(root) {
  // Pictures follow the theme.
  const pics = $$("img[data-src]", root), paint = () => pics.forEach((m) => { const s = themed(m.dataset.src); if (m.getAttribute("src") !== s) m.src = s; });
  paint(); addEventListener("themed", paint);

  reel($(".mi-demo", root));

  skills($(".mi-skills", root), $(".mi-pick select", root));

  if (calm) return;
  addEventListener("pointermove", (e) => { for (const l of $$(".lk", root)) { const b = l.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) continue; const x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height * 0.6, d = Math.hypot(x, y) || 1, r = Math.min(7, d / 22); l.style.setProperty("--ex", (x / d) * r + "px"); l.style.setProperty("--ey", (y / d) * r + "px"); } }, { passive: true });
  // Things sharpen as they come into view, once.
  const eye = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); eye.unobserve(e.target); } }), { threshold: 0.12 });
  glide($(".mi-stack", root));
  root.classList.add("moves"); $$(".rise,.mi-stack article", root).forEach((e) => eye.observe(e));
}

// What each role can do. One card after another comes alive, and after the last one the next role has its turn. A pointer or the
// keyboard on a card takes over, and whoever picks a role keeps it. It rests while it is out of sight.
function skills(list, role) {
  const SHOW = 1900; let at = -1, timer = 0, seen = false, held = false, chosen = false;
  const draw = () => { list.innerHTML = CAN[role.value].map(([k, h, p]) => `<li tabindex="-1"><div class="mi-art" aria-hidden="true">${ART[k]}</div>${icon(k)}<b>${h}</b><span>${p}</span></li>`).join(""); at = -1; };
  const on = (i) => { at = i; [...list.children].forEach((li, n) => li.classList.toggle("on", n === i)); };
  const next = () => {
    clearTimeout(timer); if (!seen || held) return;
    if (at + 1 < list.children.length) on(at + 1);
    else if (chosen) on(0);
    else { role.selectedIndex = (role.selectedIndex + 1) % role.options.length; role.classList.remove("turn"); void role.offsetWidth; role.classList.add("turn"); draw(); timer = setTimeout(next, 650); return; }
    timer = setTimeout(next, SHOW);
  };
  draw(); role.onchange = () => { chosen = true; draw(); if (!calm) next(); };
  if (calm) return;
  const over = (e) => { const li = e.target.closest("li"); if (!li) return; held = true; clearTimeout(timer); const i = [...list.children].indexOf(li); if (i !== at) on(i); };
  const out = () => { held = false; clearTimeout(timer); timer = setTimeout(next, 700); };
  list.addEventListener("pointerover", (e) => e.pointerType === "mouse" && over(e)); list.addEventListener("pointerleave", out); list.addEventListener("click", over);
  role.addEventListener("focus", () => { clearTimeout(timer); held = true; }); role.addEventListener("blur", out);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) next(); else clearTimeout(timer); }, { threshold: 0.25 }).observe(list);
}

// Plays while it is on the screen and waits while it is not. With animations off it starts only when somebody presses play.
function reel(box) {
  const v = $("video", box), steps = $$("[data-step]", box), stop = $(".mi-stop", box), who = $(".mi-who", box); let now = -1, halted = calm, seen = false;
  // Fetched whole, so that a step can jump anywhere at once even where a host does not send films in parts.
  let from = "", ready = Promise.resolve();
  const load = () => {
    const s = themed("/film/demo.mp4"); if (from === s) return ready; from = s; v.poster = themed("/film/demo.jpg");
    return (ready = fetch(s).then((r) => r.blob()).then((b) => { if (from !== s) return; const at = v.currentTime; URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(b); if (at) v.currentTime = at; }).catch(() => (from = "")));
  };
  const light = () => {
    const t = v.currentTime, i = Math.max(0, DEMO.findLastIndex(([at]) => t >= at - 0.05)), start = DEMO[i][0], end = DEMO[i + 1]?.[0] ?? (v.duration || END);
    if (i !== now) {
      now = i; steps.forEach((b, k) => (k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
      const [, , , , name, role] = DEMO[i]; who.innerHTML = `<i>${name.split(" ").map((w) => w[0]).join("")}</i><b>${name}</b><span>${role}</span>`;
      const row = steps[i].closest("ol"); if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: steps[i].offsetLeft - 20, behavior: calm ? "auto" : "smooth" });
    }
    steps[i].style.setProperty("--p", Math.min(1, (t - start) / (end - start)));
  };
  const tick = () => { light(); if (!v.paused) requestAnimationFrame(tick); };
  const play = () => v.play().catch(() => {}), face = () => { stop.innerHTML = icon(v.paused ? "play" : "pause"); stop.setAttribute("aria-label", v.paused ? "Play the film" : "Pause the film"); };
  v.onplay = () => { face(); tick(); }; v.onpause = face; v.onseeked = light; light();
  stop.onclick = v.onclick = async () => { halted = !v.paused; if (halted) return v.pause(); await load(); play(); };
  steps.forEach((b, i) => (b.onclick = async () => { halted = false; await load(); v.currentTime = DEMO[i][0]; play(); }));
  addEventListener("themed", async () => { if (from) { await load(); if (!halted && seen) play(); } });
  new IntersectionObserver(([e]) => e.isIntersecting && load(), { rootMargin: "500px" }).observe(box);
  new IntersectionObserver(async ([e]) => { seen = e.isIntersecting; if (!seen) return v.pause(); await load(); if (seen && !halted) play(); }, { threshold: 0.3 }).observe(v);
}

// Through the stacked panels the wheel sets the direction and the page sets the pace: one panel a second at most, and it always
// comes to rest on a whole panel. Before the first and after the last the wheel is the visitor's own again. Keys, the scroll bar and
// fingers are left alone.
function glide(stack) {
  const PACE = 560, PULL = 1900; let goal = null, v = 0, last = 0, rest = 0;
  const stops = () => { const cards = [...stack.children], step = cards[0].offsetHeight + parseFloat(getComputedStyle(stack).rowGap), top = stack.getBoundingClientRect().top + scrollY; return cards.map((c, i) => Math.round(top + i * step - parseFloat(getComputedStyle(c).top))); };
  const run = (t) => {
    if (goal === null) return; const dt = Math.min(0.034, (t - last) / 1000 || 0.016), y = scrollY, far = goal - y, to = Math.sign(far) * Math.min(PACE, Math.sqrt(2 * PULL * Math.abs(far))); last = t;
    v += Math.max(-PULL * dt, Math.min(PULL * dt, to - v)); if (Math.sign(far) === Math.sign(v) && Math.abs(v) > Math.abs(to)) v = to;
    if (Math.abs(far) < 1.5) { scrollTo({ top: goal, behavior: "instant" }); goal = null; v = 0; rest = t + 220; return; }
    const move = v * dt; scrollTo({ top: y + (Math.abs(move) < 1 ? Math.sign(far) : move), behavior: "instant" }); requestAnimationFrame(run);
  };
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || !e.deltaY || innerWidth <= 760 || document.querySelector("dialog[open]")) return;
    const y = scrollY, at = stops(), down = e.deltaY > 0, by = e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    if (goal === null && !(down ? y + by > at[0] && y < at.at(-1) - 2 : y + by < at.at(-1) && y > at[0] + 2)) { if (performance.now() < rest) e.preventDefault(); return; }
    e.preventDefault(); if (goal === null && performance.now() < rest) return;
    const next = (from) => (down ? at.find((p) => p > from + 40) ?? at.at(-1) : at.findLast((p) => p < from - 40) ?? at[0]);
    if (goal === null) { goal = next(y); last = performance.now(); requestAnimationFrame(run); }
    else if (goal > y !== down) goal = next(y);
    else if (Math.abs(goal - y) < (at[1] - at[0]) * 0.3) goal = next(goal);
  }, { passive: false });
}
