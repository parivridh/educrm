import { $, esc, icon, modal, toast } from "./ui.js";
import { createOffice } from "./api.js";
import { halftone } from "./halftone.js";
import { liquid } from "./liquid.js";
import { welcome } from "./learn.js";
const SHOTS = [
  ["/shots/timeline.jpg", "Every channel, one timeline", "WhatsApp, calls, email, video, web chat and walk-ins, in order."],
  ["/shots/alert.jpg", "The manager knows at once", "Someone reaches for the list: their screen locks and yours lights up."],
  ["/shots/towns.jpg", "See where students come from", "Planes fly in from every town. Counts only, never a name."],
  ["/shots/signin.jpg", "Three checks to get in", "The office’s device, the office’s network, then the person."],
  ["/shots/pipeline.jpg", "From enquiry to enrolled", "Drag a student along, and every screen keeps up."],
];
export function start() {
  $("#app").innerHTML = `<main class="home">
    <a class="skip" href="#go">Skip to the demo</a><header class="home-top"><b class="mark">EduCRM</b><span>Built for TAWG Creatology, NOVA ’26</span><nav class="jumps" aria-label="On this page">${[["how", "How it works"], ["cost", "Cost"], ["break", "Try to break it"], ["faq", "Questions"]].map(([k, n]) => `<button type="button" data-jump="${k}">${n}</button>`).join("")}<button type="button" id="learn">Tutorial</button></nav></header>
    <div class="hero-grid"><section class="home-main">
      <h1><span><i>Student data</i></span><span><i>stays in the office.</i></span></h1>
      <div class="ticket" aria-hidden="true"><b>26EDU-0042</b></div>
      <p>An admissions CRM where counsellors can call, message and enrol a student without ever seeing the phone number.</p>
      <div class="row"><button class="btn main big" id="tour">${icon("play")}Watch it stop a data thief</button><button class="btn line big" id="go">Open a demo office</button></div>
      <p class="fine">You get your own private office with made-up students. This browser becomes its first registered device and your current network becomes the office network. <span id="life">It deletes itself after 14 days.</span></p>
    </section><figure class="ht" id="ht" role="img" aria-label="The counsellor’s screen, with every phone number hidden"><figcaption>Move over it</figcaption></figure></div>
    <ul class="bignums">${[["0", "phone numbers shown to staff"], ["8", "ways in, on one timeline"], ["100%", "of views written to the log"], ["₹0", "a counsellor to start"]].map(([b, t]) => `<li><b>${b}</b><span>${t}</span></li>`).join("")}</ul>
    <section class="showcase"><h2>One calm place for every student</h2><p>Drag to look around.</p><div class="lq" id="lq"></div></section>
    <section class="band" id="how"><h2>How it works</h2><ol class="three">${[["A student writes", "From WhatsApp, a call, the website or the front desk. It lands on one timeline."], ["The right counsellor answers", "Chosen by language and course. They see a name and a roll number, never the phone number."], ["The manager sees everything", "Who opened what, who tried what, and a screen that locks itself when someone reaches for the list."]].map(([h, p], i) => `<li><i>${i + 1}</i><h3>${h}</h3><p>${p}</p></li>`).join("")}</ol></section>
    <section class="band"><h2>Three checks to get in</h2><div class="gates" role="img" aria-label="A registered device, then the office network, then the person"><span>The office’s device</span><span>The office’s network</span><span>The person</span><i></i></div></section>
    <section class="band"><h2>What it replaces</h2><ul class="swap">${[["WhatsApp on personal phones", "One college number that keeps the history when someone leaves."], ["Excel sheets of phone numbers", "Records nobody can copy, export or read."], ["Call registers and sticky notes", "Follow-ups that remind you by themselves."]].map(([a, b]) => `<li><s>${a}</s><b>${b}</b></li>`).join("")}</ul></section>
    <section class="band" id="cost"><h2>What it costs</h2><div class="corners panel" id="money"></div></section>
    <section class="band" id="break"><h2>Try to break it</h2><ol class="dare">${["Sign in as a counsellor and press Export.", "Type a phone number into a reply and send it.", "Open the file called “Student numbers backup”.", "Press “Try from home instead” on the sign-in page.", "As the manager, change the log and press Check for tampering."].map((t) => `<li>${t}</li>`).join("")}</ol></section>
    <section class="band" id="faq"><h2>Questions</h2>${[["Can the manager see the numbers?", "No. Nobody can. They are scrambled where they are stored, and no screen ever receives them."], ["How does a counsellor call without the number?", "They press Call. The system connects them through the college’s channel, or straight to the student’s web page for free."], ["What if the internet goes down?", "The whole app can also run on one PC inside the college, with no cloud at all."], ["What happens when a counsellor leaves?", "One button closes their account and shares their students out. They take nothing with them."], ["What is simulated in this demo?", "SMS and ordinary phone lines. WhatsApp and Gmail work once the college connects its own accounts."]].map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join("")}</section></main>`;
  document.querySelectorAll("[data-jump]").forEach((b) => (b.onclick = () => window.scrollTo({ top: $("#" + b.dataset.jump).getBoundingClientRect().top + scrollY - 20, behavior: "smooth" })));
  import("./boss.js").then((m) => m.money($("#money"), 20));
  halftone($("#ht"), "/shots/hero.jpg"); liquid($("#lq"), SHOTS);
  fetch("/api/about").then((r) => r.json()).then((a) => { if (!a.demo) return real(); $("#life").textContent = a.box ? "Everything stays on one PC in this building." : a.days ? `It deletes itself after ${a.days} days.` : ""; welcome(startTour); }).catch(() => {});
  const open = (id, then) => ($(id).onclick = async (e) => {
    const b = e.currentTarget, was = b.innerHTML; b.disabled = true; b.textContent = "Preparing your office…";
    try { await then((await createOffice()).id); } catch (err) { toast(err.message, "bad"); b.disabled = false; b.innerHTML = was; }
  });
  open("#go", (id) => (location.href = "/w/" + id));
  const startTour = async () => { location.href = `/w/${(await createOffice()).id}?as=ananya&learn=1`; };
  $("#learn").onclick = () => welcome(startTour, true);
  // Stays on the same page, so the browser still allows sound.
  open("#tour", async (id) => { const m = await import("./stage.js"); history.pushState(null, "", `/stage/${id}?tour`); addEventListener("popstate", () => location.reload()); m.start(id, true); });
}
// With DEMO=off this opens a real office: empty, with one manager, whose PIN is shown this one time.
function real() {
  $(".home-main .row").outerHTML = `<form class="row" id="real"><input name="name" required maxlength="40" placeholder="Your name" aria-label="Your name" autocomplete="name"><button class="btn main big">Open the office</button></form>`;
  $(".home-main .fine").textContent = "You become its first manager. This browser becomes its first registered device.";
  $("#real").onsubmit = async (e) => {
    e.preventDefault(); const b = $("#real .btn"), name = e.target.name.value; b.disabled = true;
    try {
      const o = await createOffice(name);
      modal(`<h2>Your PIN is <b class="pin1">${esc(o.pin)}</b></h2><p>Write it down now. It is shown only this once.</p><a class="btn dark wide" href="/w/${o.id}">I have written it down</a>`, (d) => d.addEventListener("cancel", (x) => x.preventDefault()));
    } catch (x) { toast(x.message, "bad"); b.disabled = false; }
  };
}
