import { $, $$, esc, icon, modal, toast } from "./ui.js";
import { createOffice as makeOffice } from "./api.js";
import { pass, applied, invitation, typeCode } from "./apply.js";

const createOffice = (name) => makeOffice(name, pass() || undefined);
import { halftone } from "./halftone.js";
import { story } from "./story.js";
import { hire } from "./hire.js";
import { welcome } from "./learn.js";
export function start() {
  $("#app").innerHTML = `<main class="home">
    <a class="skip" href="#ways">Skip to the demo</a><header class="home-top"><a class="nav-brand" href="/"><img src="/icon.svg" alt="" width="26" height="26"><span>EduCRM</span></a><span class="for">Built for TAWG Creatology, NOVA ’26</span><nav class="jumps" aria-label="On this page">${[["how", "How it works"], ["cost", "Cost"], ["break", "Try to break it"], ["faq", "Questions"]].map(([k, n]) => `<button type="button" data-jump="${k}" ${k === "break" ? "hidden" : ""}>${n}</button>`).join("")}<button type="button" id="learn">Tutorial</button></nav></header>
    <div class="hero-grid"><section class="home-main">
      <h1><span><i>Student data</i></span><span><i>stays in the office.</i></span></h1>
      <div class="ticket" aria-hidden="true"><b>26EDU-0042</b></div>
      <p>An admissions CRM where counsellors can call, message and enrol a student without ever seeing the phone number.</p>
      <div class="row" id="ways"></div><p class="fine" id="note"></p>
    </section><div class="ht" id="ht"><span class="sr">A picture of the counsellor’s screen, with every phone number hidden</span><p class="tip1" aria-hidden="true">Move over it</p></div></div>
    <ul class="bignums">${[["0", "phone numbers shown to staff", "lock", "h-blue"], ["8", "ways in, on one timeline", "inbox", "h-cyan"], ["100%", "of views written to the log", "shield", "h-violet"], ["₹0", "a counsellor to start", "people", "h-green"]].map(([b, t, pic, hue]) => `<li><b>${b}</b><i class="ico ${hue}">${icon(pic)}</i><span>${t}</span></li>`).join("")}</ul>
    <section id="story"></section>
    <section class="band" id="how"><h2>How it works</h2><ol class="three">${[["A student writes", "From WhatsApp, a call, the website or the front desk. It lands on one timeline."], ["The right counsellor answers", "Chosen by language and course. They see a name and a roll number, never the phone number."], ["The manager sees everything", "Who opened what, who tried what, and a screen that locks itself when someone reaches for the list."]].map(([h, p], i) => `<li><i class="ico ${["h-blue", "h-cyan", "h-violet"][i]}">${icon(["chat", "people", "shield"][i])}</i><h3>${h}</h3><p>${p}</p></li>`).join("")}</ol></section>
    <section class="band"><h2>Three checks to get in</h2><div class="gates" role="img" aria-label="A registered device, then the office network, then the person"><span>1. The office’s device</span><span>2. The office’s network</span><span>3. The person</span><i></i></div></section>
    <section class="band"><h2>What it replaces</h2><ul class="swap">${[["WhatsApp on personal phones", "One college number that keeps the history when someone leaves."], ["Excel sheets of phone numbers", "Records nobody can copy, export or read."], ["Call registers and sticky notes", "Follow-ups that remind you by themselves."]].map(([a, b]) => `<li><s>${a}</s><b>${b}</b></li>`).join("")}</ul></section>
    <section id="cost"></section>
    <section class="band" id="break" hidden><h2>Try to break it</h2><ol class="dare">${["Sign in as a counsellor and press Export.", "Add a student, and look for a box where staff can type a phone number.", "Type a phone number into a reply and send it.", "Open the file called “Student numbers backup”.", "Press “Pretend I’m at home” on the sign-in page.", "As the manager, change the log and press Check for tampering."].map((t) => `<li>${t}</li>`).join("")}</ol></section>
    <section class="band" id="faq"><h2>Questions</h2>${[["Can the manager see the numbers?", "No. Nobody can. They are scrambled where they are stored, and no screen ever receives them."], ["How does a counsellor call without the number?", "They press Call. The system connects them through the college’s channel, or straight to the student’s web page for free."], ["What if the internet goes down?", "The whole app can also run on one PC inside the college, with no cloud at all."], ["What happens when a counsellor leaves?", "One button closes their account and shares their students out. They take nothing with them."], ["What is simulated in this demo?", "SMS and ordinary phone lines. WhatsApp and Gmail work once the college connects its own accounts."]].map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join("")}</section></main>`;
  document.querySelectorAll("[data-jump]").forEach((b) => (b.onclick = () => window.scrollTo({ top: $("#" + b.dataset.jump).getBoundingClientRect().top + scrollY - 20, behavior: "smooth" })));
  hire($("#cost"));
  halftone($("#ht"), "/shots/hero.jpg"); story($("#story"));
  let open;
  invitation().then(() => fetch("/api/about")).then((r) => r.json()).then((a) => {
    if (a.gate && !pass()) return stranger();
    if (!a.demo) return real();
    inside(a); welcome(startTour);
  }).catch(() => stranger());
  // With an invitation, or on a college's own PC: a demo office opens at once.
  const inside = (a) => {
    $$("[data-jump=break],#break").forEach((e) => (e.hidden = false));
    $("#ways").innerHTML = `<button class="btn main big" id="tour">${icon("play")}Watch it stop a data thief</button><button class="btn line big" id="go">Open a demo office</button>`;
    $("#note").innerHTML = `${a.gate ? "<b>Your invitation works, so there is no waiting.</b> " : ""}You get your own private office with made-up students. This browser becomes its first registered device and your current network becomes the office network. ${a.box ? "Everything stays on one PC in this building." : a.days ? `It deletes itself after ${a.days} days.` : ""}`;
    open("#go", (id) => (location.href = "/w/" + id));
    // Stays on the same page, so the browser still allows sound.
    open("#tour", async (id) => { const m = await import("./stage.js"); history.pushState(null, "", `/stage/${id}?tour`); addEventListener("popstate", () => location.reload()); m.start(id, true); });
  };
  open = (id, then) => ($(id).onclick = async (e) => {
    const b = e.currentTarget, was = b.innerHTML; b.disabled = true; b.textContent = "Preparing your office…";
    try { await then((await createOffice()).id); } catch (err) { toast(err.message, "bad"); b.disabled = false; b.innerHTML = was; }
  });
  const startTour = async () => { location.href = `/w/${(await createOffice()).id}?as=ananya&learn=1`; };
  $("#learn").onclick = () => welcome(startTour, true);
}
// Everyone else asks first. Nobody is let in, and nobody is told how to break in, before a person has checked who they are.
function stranger() {
  $("#ways").innerHTML = `<a class="btn main big" href="/apply">${applied() ? "See my application" : "Request access"}</a><button class="btn line big" id="film">${icon("play")}See how it works</button>`;
  $("#note").innerHTML = `Every request is checked by a person, usually within a few hours. Have an invitation? <button type="button" class="link" id="code">Enter the code</button>`;
  $("#code").onclick = typeCode; $("#learn").hidden = true;
  $("#film").onclick = () => modal(`<h2>EduCRM in half a minute</h2><video src="/film/how${document.documentElement.dataset.theme === "quartz" ? "" : "-night"}.mp4" muted playsinline controls autoplay></video>`, (d) => d.classList.add("welbox"));
}
// With DEMO=off this opens a real office: empty, with one manager, whose PIN is shown this one time.
function real() {
  $(".home-main .row").outerHTML = `<form class="row" id="real"><input name="name" required maxlength="40" placeholder="Your name" aria-label="Your name" autocomplete="name"><button class="btn main big">Open the office</button></form>`;
  $(".home-main .fine").textContent = "You become its first manager. This browser becomes its first registered device.";
  $("#real").onsubmit = async (e) => {
    e.preventDefault(); const b = $("#real .btn"), name = e.target.name.value; b.disabled = true;
    try {
      const o = await createOffice(name);
      modal(`<h2>Your PIN is <b class="pin1">${esc(o.pin)}</b></h2><p>Your username is <b>${esc(o.username)}</b>. Write both down now. The PIN is shown only this once.</p><a class="btn dark wide" href="/w/${o.id}">I have written it down</a>`, (d) => d.addEventListener("cancel", (x) => x.preventDefault()));
    } catch (x) { toast(x.message, "bad"); b.disabled = false; }
  };
}
