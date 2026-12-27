// The moving parts of the front page: the padlock that watches the pointer, the tabs over the big screen, the list that plays by
// itself, and the picker that says what each role can do. Everything here also works with animations off.
import { $, $$, icon, calm } from "./ui.js";
import { themed } from "./halftone.js";
import { caution } from "./caution.js";
export const lock = (cls = "") => `<svg class="lk ${cls}" viewBox="0 0 120 140" aria-hidden="true"><path class="lk-top" d="M34 66V42a26 26 0 0 1 52 0v24"/><rect class="lk-body" x="8" y="56" width="104" height="80" rx="24"/><g class="lk-eyes"><ellipse cx="43" cy="84" rx="16" ry="19"/><ellipse cx="77" cy="84" rx="16" ry="19"/><g class="lk-look"><circle cx="43" cy="84" r="8"/><circle cx="77" cy="84" r="8"/></g></g><path class="lk-smile" d="M50 116q10 8 20 0"/></svg>`;
export const shot = (k, alt, cls = "") => `<img class="${cls}" data-src="/shots/${k}.jpg" alt="${alt}">`;

const VIEWS = [["Home", "hero", "The counsellor’s Home page: who is waiting, and what is due today"], ["Inbox", "timeline", "One student’s conversation, with calls, WhatsApp and email in one list"], ["Pipeline", "pipeline", "The pipeline, from new enquiry to enrolled"], ["Map", "towns", "A map of India with the towns students come from"], ["Sign in", "signin", "The sign-in page"], ["Alarm", "alert", "The manager’s screen after a counsellor tried to export the list"]];
export const screens = () => `<div class="mi-win"><div class="mi-perch">${lock("big")}<div class="mi-tabs" role="tablist" aria-label="Screens">${VIEWS.map(([n], i) => `<button type="button" role="tab" aria-selected="${!i}">${n}</button>`).join("")}</div>${caution()}</div><div class="mi-frame">${VIEWS.map(([, k, alt], i) => shot(k, alt, i ? "" : "on")).join("")}</div></div>`;

const CAN = {
  "a counsellor": [["call", "Call", "Ring a student without seeing the number"], ["whatsapp", "Reply", "WhatsApp, SMS, email and web chat from one box"], ["spark", "Fix my words", "Type it rough and AI tidies it"], ["shield", "Read the worry", "See what is holding a student back"], ["calendar", "Follow up", "Pick a day and it reminds you"], ["walkin", "Add a walk-in", "They scan a code and type their own number"], ["pipeline", "Move a student", "Drag the card and every screen keeps up"], ["search", "Ask anything", "Ctrl K, then type it in plain words"]],
  "a team lead": [["people", "See every student", "Not only your own"], ["system", "Move students", "Hand one to another counsellor"], ["chart", "Open Reports", "How admissions are going this week"], ["clock", "Spot long waits", "Who has been left without an answer"], ["file", "Read why they left", "The reasons, counted"], ["spark", "Try a what if", "See what one better step would bring"], ["check", "Fix this first", "The one change that matters most"], ["inbox", "Step in", "Open any conversation and help"]],
  "the accounts office": [["file", "Record fees", "Mark a fee as received, and every screen knows"], ["cap", "See fee-stage students", "Only those who have applied or joined"], ["lock", "Nothing else", "No chats, notes, numbers or towns are sent to them"], ["shield", "Leave a trail", "Any other try is refused and logged"]],
  "a manager": [["lock", "Lock a person out", "One press, on every screen they have open"], ["shield", "Read the log", "Every view, every try, in order"], ["check", "Check for tampering", "Proves nobody edited the log"], ["home", "Approve a device", "New computers wait for your yes"], ["clock", "Set office hours", "Nobody signs in at midnight"], ["people", "Add or remove staff", "Leavers take nothing with them"], ["file", "Bring in the old list", "Numbers are scrambled on the way in"], ["system", "Share students out", "By language and by course"]],
};
export const roles = () => `<div class="mi-pick"><span>What</span><select aria-label="Role">${Object.keys(CAN).map((r) => `<option>${r}</option>`).join("")}</select><span>can do</span></div><ul class="mi-skills"></ul>`;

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

  const tabs = $$(".mi-tabs button", root), views = $$(".mi-frame img", root), sign = $(".mi-perch .cau", root);
  const pick = (i) => { tabs.forEach((t, k) => t.setAttribute("aria-selected", k === i)); views.forEach((v, k) => v.classList.toggle("on", k === i)); sign.dataset.say = VIEWS[i][1] === "alert" ? "manager" : "data"; sign.hidden = VIEWS[i][1] === "signin"; };
  tabs.forEach((t, i) => { t.onclick = () => pick(i); t.onkeydown = (e) => { const to = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (to) { const n = (i + to + tabs.length) % tabs.length; pick(n); tabs[n].focus(); } }; });

  const list = $(".mi-skills", root), role = $(".mi-pick select", root);
  (role.onchange = () => { list.innerHTML = CAN[role.value].map(([k, h, p]) => `<li>${icon(k)}<b>${h}</b><span>${p}</span></li>`).join(""); })();

  if (calm) return;
  addEventListener("pointermove", (e) => { for (const l of $$(".lk", root)) { const b = l.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) continue; const x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height * 0.6, d = Math.hypot(x, y) || 1, r = Math.min(7, d / 22); l.style.setProperty("--ex", (x / d) * r + "px"); l.style.setProperty("--ey", (y / d) * r + "px"); } }, { passive: true });
  // Things sharpen as they come into view, once.
  const eye = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); eye.unobserve(e.target); } }), { threshold: 0.12 });
  root.classList.add("moves"); $$(".rise,.mi-stack article", root).forEach((e) => eye.observe(e));
}
