// Teaching the app: a welcome box on the front page, a short tour, and a "?" on each section for later.
import { caution } from "./caution.js";
import { $, $$, esc, icon, modal, calm } from "./ui.js";
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v, where = "localStorage") => { try { window[where].setItem(k, v); } catch { /* private window */ } };

// Keyed by the words of the heading they sit beside.
const HELP = {
  "Do these next": "Everyone who needs you, the longest wait first. Start at the top and work down.",
  "Needs you": "Only what a manager has to decide. When this is empty, you are done.",
  "Your team": "Each counsellor’s students. Press a name to see only theirs.",
  "Inbox": "Calls, WhatsApp, email and chat in one place. Pick a student, press a ready reply, check it, then press Send.",
  "Students": "Everyone in one list. Use the tabs or the filters, or tick several students and act on them together.",
  "Calendar": "Every follow-up you promised. Press a day to see who is due.",
  "People": "Everyone who can sign in. Manage lets you unlock someone or close their account.",
  "Devices": "Only computers on this list can open student data.",
  "Safety check": "A tick means that protection is on right now.",
  "Activity log": "Every view and action. Press Check for tampering to prove nobody has changed it.",
  "Waiting longest": "Students who need an answer. Tick several to move them together.",
  "From enquiry to enrolment": "How many students reach each step.",
  "Where students come from": "Press a town to see what its students want to study.",
  "What this costs a year": "Slide to your number of counsellors.",
  "What to fix first": "The biggest leaks, counted from what students wrote and when they were answered. Press See them to act.",
  "Why students left": "Pick someone to see what happened, step by step. Red marks the time they waited.",
  "What if one step": "Slide a step to see how many more students would enrol.",
  "Pipeline": "Every student by stage. Drag a card, or press the arrow on it.",
};
function explain(title) {
  modal(`<h2>${esc(title)}</h2><p>${esc(HELP[title])}</p><button class="btn dark wide" data-x>Got it</button>`);
}
const button = (title) => {
  const b = document.createElement("button"); b.type = "button"; b.className = "tip"; b.textContent = "?"; b.setAttribute("aria-label", "Help with " + title);
  b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); explain(title); };
  return b;
};
function sprinkle(root) {
  for (const h of root.querySelectorAll("h1, h2, h3")) {
    if (h.querySelector(".tip")) continue;
    const words = [...h.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    const title = Object.keys(HELP).find((k) => words.startsWith(k));
    if (title) h.append(button(title));
  }
}
// Screens are redrawn often, so the buttons are put back whenever that happens.
export function helpers(view) {
  const page = view.parentElement, sign = () => { const h = page.querySelector("#ttl"); if (h?.textContent && !h.querySelector(".cau")) h.insertAdjacentHTML("beforeend", caution()); };
  const all = () => { if (window.top === window) sprinkle(page); sign(); }; all();
  new MutationObserver(all).observe(view, { childList: true, subtree: true });
}

// The tour: one bright box at a time, with two lines about it.
const STEPS = [
  [".hm-do", "Do these next", "Everyone who needs you, the longest wait first. Press Reply and you are in the chat."],
  [".hm .tl", "Today in four numbers", "Press one to see those students."],
  [".hm-fix", "What to fix first", "Problems found in your own numbers, with the students behind each one."],
  [".hm-need", "Needs you", "Only what a manager has to decide."],
  ["[data-tab=inbox]", "Inbox", "Calls, WhatsApp, email and chat, all in one place."],
  ["[data-tab=students]", "Students", "Everyone in one list. Filter it, or tick several and act on them together."],
  ["[data-tab=pipeline]", "Pipeline", "How close each student is to joining. Drag a card to move it."],
  ["[data-tab=security]", "Security", "Who can get in, and everything anyone has done."],
  ["#who2", "You", "Light or dark, bigger text, shortcuts and sign out."],
  ["#who", "You", "Light or dark, bigger text, shortcuts and sign out."],
];
export function tour() {
  if (window.top !== window) return;
  const seen = (sel) => { const e = $(sel); return e && e.getClientRects().length ? e : null; };
  const d = document.createElement("dialog"); d.className = "coach"; d.innerHTML = `<div class="spot"></div><div class="say"></div>`; document.body.append(d);
  let n = 0, list = [];
  const end = () => { removeEventListener("resize", draw); d.close(); d.remove(); };
  function draw() {
    const [sel, title, text] = list[n], el = seen(sel); if (!el) return;
    const r = el.getBoundingClientRect(), say = $(".say", d);
    Object.assign($(".spot", d).style, { left: r.left - 4 + "px", top: r.top - 4 + "px", width: r.width + 8 + "px", height: r.height + 8 + "px" });
    say.innerHTML = `<b>${title}</b><p>${text}</p><div><button type="button" class="link" data-skip>Skip</button><span>${n + 1} of ${list.length}</span><button type="button" class="btn dark" data-next>${n + 1 < list.length ? "Next" : "Done"}</button></div>`;
    $("[data-skip]", d).onclick = end; $("[data-next]", d).onclick = () => (++n < list.length ? draw() : end());
    // Beside the box where there is room, otherwise over its lower edge.
    const w = say.offsetWidth, h = say.offsetHeight, x = r.right + w + 16 < innerWidth ? r.right + 14 : r.left - w - 14 > 0 ? r.left - w - 14 : Math.max(12, Math.min(innerWidth - w - 12, r.left));
    const y = r.height > innerHeight / 2 ? r.top + 40 : r.bottom + h + 16 < innerHeight ? r.bottom + 14 : Math.max(12, r.top - h - 14);
    Object.assign(say.style, { left: x + "px", top: Math.max(12, Math.min(innerHeight - h - 12, y)) + "px" });
    $("[data-next]", d).focus();
  }
  d.addEventListener("cancel", (e) => { e.preventDefault(); end(); });
  setTimeout(() => { list = STEPS.filter(([sel]) => seen(sel)); if (!list.length) return d.remove(); d.showModal(); draw(); addEventListener("resize", draw); }, 500);
}

// First visit: the look, a short film, and how they want to learn.
export function welcome(startTour, force) {
  if (window.top !== window) return;
  if (!force) { try { if (get("welcome") === "off" || sessionStorage.getItem("welcome") === "seen") return; } catch { return; } }
  const film = () => `/film/how${document.documentElement.dataset.theme === "quartz" ? "" : "-night"}.mp4`;
  modal(`<div class="wel"></div><label class="never"><input type="checkbox" id="never"${get("welcome") === "off" ? " checked" : ""}> Don’t show this again</label>`, (d, close) => {
    const box = $(".wel", d);
    $("#never", d).onchange = (e) => put("welcome", e.target.checked ? "off" : "on");
    put("welcome", "seen", "sessionStorage");
    const look = () => {
      box.innerHTML = `<p class="step">1 of 3</p><h2>Pick your look</h2><div class="pick">${[["quartz", "Light"], ["night", "Dark"], ["blossom", "Blossom"]].map(([k, name]) => `<button type="button" data-look="${k}"><i class="sw ${k}"></i><b>${name}</b></button>`).join("")}</div>`;
      $$("[data-look]", box).forEach((b) => (b.onclick = () => { dispatchEvent(new CustomEvent("theme:pick", { detail: b.dataset.look })); watch(); }));
    };
    const watch = () => {
      box.innerHTML = `<p class="step">2 of 3</p><h2>How to use it, in half a minute</h2><video src="${film()}" muted playsinline controls ${calm ? "" : "autoplay"} preload="metadata"></video><button type="button" class="btn dark wide" id="next">Next</button>`;
      $("#next", box).onclick = learn;
    };
    const learn = () => {
      box.innerHTML = `<p class="step">3 of 3</p><h2>How do you want to learn it?</h2><button type="button" class="btn dark wide" id="now">${icon("play")}Show me around now</button><button type="button" class="btn line wide" id="later">${matchMedia("(max-width:760px)").matches ? "I’ll look around myself" : "I’ll press ? on a section when I need it"}</button>`;
      $("#now", box).onclick = (e) => { e.target.disabled = true; e.target.textContent = "Opening a demo office…"; startTour().catch(() => close()); };
      $("#later", box).onclick = close;
    };
    look();
  });
  $("dialog.modal[open]")?.classList.add("welbox");
  $("[data-look]")?.focus();
}
