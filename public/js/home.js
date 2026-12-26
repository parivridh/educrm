import { mask } from "./anim.js";
import { $, esc, icon, modal, toast } from "./ui.js";
import { createOffice } from "./api.js";
import { halftone } from "./halftone.js";
import { liquid } from "./liquid.js";
const SHOTS = [
  ["/shots/timeline.jpg", "Every channel, one timeline", "WhatsApp, calls, email, video, web chat and walk-ins, in order."],
  ["/shots/alert.jpg", "The manager knows at once", "Someone reaches for the list: their screen locks and yours lights up."],
  ["/shots/towns.jpg", "See where students come from", "Counts by town, with no names and no numbers."],
  ["/shots/signin.jpg", "Three checks to get in", "The office’s device, the office’s network, then the person."],
  ["/shots/pipeline.jpg", "From enquiry to enrolled", "Drag a student along, and every screen keeps up."],
];
export function start() {
  $("#app").innerHTML = `<main class="home">
    <header class="home-top"><b class="mark">EduCRM</b><span>Built for TAWG Creatology, NOVA ’26</span></header>
    <div class="hero-grid"><section class="home-main">
      <h1><span><i>Student data</i></span><span><i>stays in the office.</i></span></h1>
      <div class="ticket" aria-hidden="true"><b id="num">+91 1•••• •••42</b></div>
      <p>An admissions CRM where counsellors can call, message and enrol a student without ever seeing the phone number.</p>
      <div class="row"><button class="btn main big" id="tour">${icon("play")}Watch it stop a data thief</button><button class="btn line big" id="go">Open a demo office</button></div>
      <p class="fine">You get your own private office with made-up students. This browser becomes its first registered device and your current network becomes the office network. <span id="life">It deletes itself after 14 days.</span></p>
    </section><figure class="ht" id="ht" role="img" aria-label="The counsellor’s screen, with every phone number masked"><figcaption>Move over it</figcaption></figure></div>
    <section class="showcase"><h2>One calm place for every student</h2><p>Drag to look around.</p><div class="lq" id="lq"></div></section></main>`;
  halftone($("#ht"), "/shots/hero.jpg"); liquid($("#lq"), SHOTS);
  fetch("/api/about").then((r) => r.json()).then((a) => { a.demo ? ($("#life").textContent = a.box ? "Everything stays on one PC in this building." : a.days ? `It deletes itself after ${a.days} days.` : "") : real(); }).catch(() => {});
  mask($("#num"), 900);
  const open = (id, then) => ($(id).onclick = async (e) => {
    const b = e.currentTarget, was = b.innerHTML; b.disabled = true; b.textContent = "Preparing your office…";
    try { await then((await createOffice()).id); } catch (err) { toast(err.message, "bad"); b.disabled = false; b.innerHTML = was; }
  });
  open("#go", (id) => (location.href = "/w/" + id));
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
