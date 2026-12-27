// The moving parts of the front page: the padlock that watches the pointer, the tabs over the big screen, the list that plays by
// itself, and the picker that says what each role can do. Everything here also works with animations off.
import { $, $$, icon, calm } from "./ui.js";
import { themed } from "./halftone.js";
export const lock = (cls = "") => `<svg class="lk ${cls}" viewBox="0 0 120 140" aria-hidden="true"><path class="lk-top" d="M34 66V42a26 26 0 0 1 52 0v24"/><rect class="lk-body" x="8" y="56" width="104" height="80" rx="24"/><g class="lk-eyes"><ellipse cx="43" cy="84" rx="16" ry="19"/><ellipse cx="77" cy="84" rx="16" ry="19"/><g class="lk-look"><circle cx="43" cy="84" r="8"/><circle cx="77" cy="84" r="8"/></g></g><path class="lk-smile" d="M50 116q10 8 20 0"/></svg>`;
export const shot = (k, alt, cls = "") => `<img class="${cls}" data-src="/shots/${k}.jpg" alt="${alt}">`;

// A real college would never put its manager's screens on a public page. This one can, because it holds sample data only.
export const trial = (hide = "") => `<p class="mi-trial" ${hide}>${icon("lock")}<span><b>For illustrative purposes only.</b> This manager view uses sample data. In the final product, access is restricted to authorised managers on registered office devices.</span></p>`;

const VIEWS = [["Home", "hero", "The counsellor’s Home page: who is waiting, and what is due today"], ["Inbox", "timeline", "One student’s conversation, with calls, WhatsApp and email in one list"], ["Pipeline", "pipeline", "The pipeline, from new enquiry to enrolled"], ["Map", "towns", "A map of India with the towns students come from"], ["Sign in", "signin", "The sign-in page"], ["Alarm", "alert", "The manager’s screen after a counsellor tried to export the list"]];
export const screens = () => `<div class="mi-win"><div class="mi-perch">${lock("big")}<div class="mi-tabs" role="tablist" aria-label="Screens">${VIEWS.map(([n], i) => `<button type="button" role="tab" aria-selected="${!i}">${n}</button>`).join("")}</div></div><div class="mi-frame">${VIEWS.map(([, k, alt], i) => shot(k, alt, i ? "" : "on")).join("")}</div>${trial("hidden")}</div>`;

const CAN = {
  "a counsellor": [["call", "Call", "Ring a student without seeing the number"], ["whatsapp", "Reply", "WhatsApp, SMS, email and web chat from one box"], ["spark", "Fix my words", "Type it rough and AI tidies it"], ["shield", "Read the worry", "See what is holding a student back"], ["calendar", "Follow up", "Pick a day and it reminds you"], ["walkin", "Add a walk-in", "They scan a code and type their own number"], ["pipeline", "Move a student", "Drag the card and every screen keeps up"], ["search", "Ask anything", "Ctrl K, then type it in plain words"]],
  "a team lead": [["people", "See every student", "Not only your own"], ["system", "Move students", "Hand one to another counsellor"], ["chart", "Open Reports", "How admissions are going this week"], ["clock", "Spot long waits", "Who has been left without an answer"], ["file", "Read why they left", "The reasons, counted"], ["spark", "Try a what if", "See what one better step would bring"], ["check", "Fix this first", "The one change that matters most"], ["inbox", "Step in", "Open any conversation and help"]],
  "a manager": [["lock", "Lock a person out", "One press, on every screen they have open"], ["shield", "Read the log", "Every view, every try, in order"], ["check", "Check for tampering", "Proves nobody edited the log"], ["home", "Approve a device", "New computers wait for your yes"], ["clock", "Set office hours", "Nobody signs in at midnight"], ["people", "Add or remove staff", "Leavers take nothing with them"], ["file", "Bring in the old list", "Numbers are scrambled on the way in"], ["system", "Share students out", "By language and by course"]],
};
export const roles = () => `<div class="mi-pick"><span>What</span><select aria-label="Role">${Object.keys(CAN).map((r) => `<option>${r}</option>`).join("")}</select><span>can do</span></div><ul class="mi-skills"></ul>${trial("hidden")}`;

const STEPS = [["spark", "Writes the reply", "Type it rough. AI turns it into a clear message, and nothing is sent until a person presses Send."], ["search", "Spots the worry", "Fees, hostel, a visit. It reads the chat and shows what still has no answer."], ["pipeline", "Picks the next move", "It says who is most likely to join and what to do for them now."], ["shield", "Never sees a number", "Names are swapped and numbers are taken out before the AI reads a word."]];
const SCENES = [
  `<div class="sc"><b>Reply to Meera</b><p class="sc-in">yes sat visit ok, can show hostel also</p><p class="sc-ai"><i>${icon("spark")}Written by AI</i>Yes, Saturday works for a visit. We can show you the hostel too.</p><span class="sc-btn">Send</span></div>`,
  `<div class="sc"><b>On Rahul’s mind</b><p class="sc-in">Can I pay the first semester in two parts?</p><ul class="sc-list"><li class="open">${icon("clock")}Fees<em>Not answered</em></li><li>${icon("check")}Dates<em>Answered</em></li><li>${icon("check")}Hostel<em>Answered</em></li></ul></div>`,
  `<div class="sc"><b>Best next move</b><p class="sc-ai"><i>${icon("spark")}Reply to Simran</i>Waiting for an answer. Chance of joining 81 out of 100.</p><ul class="sc-list"><li>${icon("call")}Call Zoya<em>50</em></li><li>${icon("calendar")}Remind Kabir<em>43</em></li></ul></div>`,
  `<div class="sc"><b>What the AI reads</b><p class="sc-in">Student A asked about BBA fees. Phone: removed. Email: removed.</p><ul class="sc-list"><li>${icon("lock")}Phone number<em>Never sent</em></li><li>${icon("lock")}Email address<em>Never sent</em></li><li>${icon("lock")}Real name<em>Swapped</em></li></ul></div>`,
];
export const helper = () => `<div class="mi-play"><div class="mi-steps">${STEPS.map(([k, h, p], i) => `<div class="${i ? "" : "on"}"><button type="button" aria-expanded="${!i}">${icon(k)}${h}</button><div><p>${p}</p><i></i></div></div>`).join("")}</div><div class="mi-paint">${SCENES.map((s, i) => `<div class="${i ? "" : "on"}" aria-hidden="true">${s}</div>`).join("")}</div></div>`;

export function show(root) {
  // Pictures follow the theme.
  const pics = $$("img[data-src]", root), paint = () => pics.forEach((m) => { const s = themed(m.dataset.src); if (m.getAttribute("src") !== s) m.src = s; });
  paint(); addEventListener("themed", paint);

  const tabs = $$(".mi-tabs button", root), views = $$(".mi-frame img", root), note = $(".mi-win .mi-trial", root);
  const pick = (i) => { tabs.forEach((t, k) => t.setAttribute("aria-selected", k === i)); views.forEach((v, k) => v.classList.toggle("on", k === i)); note.hidden = VIEWS[i][1] !== "alert"; };
  tabs.forEach((t, i) => { t.onclick = () => pick(i); t.onkeydown = (e) => { const to = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (to) { const n = (i + to + tabs.length) % tabs.length; pick(n); tabs[n].focus(); } }; });

  const list = $(".mi-skills", root), role = $(".mi-pick select", root);
  (role.onchange = () => { list.innerHTML = CAN[role.value].map(([k, h, p]) => `<li>${icon(k)}<b>${h}</b><span>${p}</span></li>`).join(""); list.nextElementSibling.hidden = role.value !== "a manager"; })();

  const steps = $$(".mi-steps>div", root), scenes = $$(".mi-paint>div", root), box = $(".mi-play", root); let at = 0, timer = 0;
  const go = (i) => { at = i; steps.forEach((s, k) => { s.classList.toggle("on", k === i); $("button", s).setAttribute("aria-expanded", k === i); }); scenes.forEach((s, k) => s.classList.toggle("on", k === i)); };
  const play = () => { clearInterval(timer); timer = setInterval(() => box.isConnected ? go((at + 1) % steps.length) : clearInterval(timer), 5000); box.classList.add("runs"); };
  const rest = () => { clearInterval(timer); box.classList.remove("runs"); };
  steps.forEach((s, i) => ($("button", s).onclick = () => { rest(); seen.disconnect(); go(i); }));
  const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? play() : rest()), { threshold: 0.3 });
  if (calm) return;
  seen.observe(box);
  addEventListener("pointermove", (e) => { for (const l of $$(".lk", root)) { const b = l.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) continue; const x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height * 0.6, d = Math.hypot(x, y) || 1, r = Math.min(7, d / 22); l.style.setProperty("--ex", (x / d) * r + "px"); l.style.setProperty("--ey", (y / d) * r + "px"); } }, { passive: true });
  // Things sharpen as they come into view, once.
  const eye = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); eye.unobserve(e.target); } }), { threshold: 0.12 });
  root.classList.add("moves"); $$(".rise", root).forEach((e) => eye.observe(e));
}
