import { $, $$, esc, icon, modal, toast, calm } from "./ui.js";
import { createOffice as makeOffice } from "./api.js";
import { pass, applied, invitation, typeCode } from "./apply.js";

const createOffice = (name) => makeOffice(name, pass() || undefined);
import { halftone } from "./halftone.js";
import { evening } from "./blossom.js";
import { show, screens, roles, helper, lock, shot, loop, PICS } from "./show.js";
import { laptop, phone, gaze } from "./iso.js";
import { hire } from "./hire.js";
import { thousand } from "./boss.js";
import { caution } from "./caution.js";
import { pins } from "./pins.js";
import { welcome } from "./learn.js";
const JUMPS = [["how", "Product"], ["who", "Roles"], ["lock", "Security"], ["cost", "Cost"], ["faq", "Questions"]];
const jumps = () => JUMPS.map(([k, n]) => `<button type="button" data-jump="${k}">${n}</button>`).join("");
const WAYS = [["whatsapp", "WhatsApp"], ["call", "Calls"], ["email", "Email"], ["sms", "SMS"], ["chat", "Web chat"], ["video", "Video"], ["form", "Website form"], ["walkin", "Front desk"]];
const ways = (list) => list.map(([k, n]) => `<li data-ch="${k}">${icon(k)}${n}</li>`).join("");
const AUTO = [["lock", "h-green", "Export trap", "The moment it is pressed", "The screen locks, the manager’s lights up, and nothing leaves."], ["people", "h-violet", "Fair sharing", "On every new enquiry", "Goes to the counsellor who speaks the language and knows the course."], ["clock", "h-red", "Long waits", "All day", "Whoever has waited longest is always at the top."], ["file", "h-cyan", "Bait file", "Any time", "A fake numbers backup that tells on whoever opens it."], ["calendar", "h-blue", "Follow-ups", "On the day you promised", "Nobody has to remember. It comes back by itself."]];
const HOLD = [["home", "The office’s device", "Only a registered computer opens the sign-in page."], ["lock", "The office’s network", "The same computer stops working at home."], ["people", "The person", "A username and a PIN. Too many wrong tries and it locks."], ["shield", "Every view logged", "Who opened what, and when, in a log that shows any change."]];
const APPS = [["inbox", "Inbox", "Every message a student ever sent, in one list, whoever answered it.", ["whatsapp", "WhatsApp and SMS"], ["call", "Calls and video"], ["spark", "AI replies"], ["lock", "Numbers hidden"], "timeline", "One student’s conversation, with calls, WhatsApp and email in one list"], ["pipeline", "Pipeline", "See who is close to joining, where students drop out, and the best thing to do next.", ["people", "Drag and drop"], ["chart", "Chance of joining"], ["clock", "Overdue first"], ["spark", "Next move"], "pipeline", "The pipeline, from new enquiry to enrolled"], ["chart", "Map", "Every town your students come from, on one map of India. Counts only, never a name.", ["home", "Every town"], ["file", "Course by course"], ["people", "Who looks after them"], ["lock", "No names shown"], "towns", "A map of India with the towns students come from"]];
const DARE = ["Sign in as a counsellor, open Students and press Export.", "Look for a box where staff can type a phone number.", "Type a phone number into a reply and send it.", "Open the file called “Student numbers backup”.", "Press “Pretend I’m at home” on the sign-in page.", "As the manager, change the log and press Check for tampering."];
const FAQ = [["How does a counsellor call without the number?", "They press Call. The system connects them through the college’s channel, or straight to the student’s web page for free."], ["What if the internet goes down?", "The whole app can also run on one PC inside the college, with no cloud at all."], ["What happens when a counsellor leaves?", "One button closes their account and shares their students out. They take nothing with them."], ["What is simulated in this demo?", "SMS and ordinary phone lines. WhatsApp and Gmail work once the college connects its own accounts."]];
// Sample students for the live map: town, how many, how many enrolled.
const TOWNS = [["Bengaluru", 9, 4], ["Mysuru", 6, 2], ["Hyderabad", 5, 2], ["Chennai", 5, 1], ["Kochi", 4, 2], ["Pune", 4, 1], ["Hubballi", 3, 1], ["Jaipur", 3, 1], ["Lucknow", 2, 0], ["Coimbatore", 2, 1]].flatMap(([city, n, won]) => Array.from({ length: n }, (_, i) => ({ city, course: "BBA", stage: i < won ? "Enrolled" : "New" })));
const head = (h, p, sign = "") => `<header class="mi-head rise"><h2>${lock("sm")}<em>${h}</em>${sign}</h2><p>${p}</p></header>`;

export function start() {
  $("#app").innerHTML = `<main class="home mi">
    <a class="skip" href="#ways">Skip to the demo</a>
    <div class="mi-first"><header class="home-top"><a class="nav-brand" href="/"><img src="/icon.svg" alt="" width="28" height="28"><span>EduCRM</span></a><nav class="jumps" aria-label="On this page">${jumps()}</nav></header>
    <div class="mi-bar" inert><img src="/icon.svg" alt="" width="24" height="24"><i></i><nav class="jumps" aria-label="On this page">${jumps()}</nav><button type="button" class="btn main" data-again hidden></button></div>
    <section class="mi-top mi-thief">
      <div class="mi-hello"><h1><b>Reach every student.</b> <em>Never see a number.</em></h1>
        <p>EduCRM is the admissions CRM that brings calls, WhatsApp, email and walk-ins to one screen, and keeps the student list locked inside the office.</p>
        <div class="home-main"><div class="row" id="ways"></div><p class="fine" id="note"></p></div>
        <p class="mi-tip"><i aria-hidden="true"></i><span>The dots are all a thief gets. <span class="by-mouse">Move your mouse</span><span class="by-touch">Touch them</span> to see what staff see.</span></p></div>
      ${laptop(true)}
      <div class="mi-eyes"><div class="ht" id="ht"><span class="sr">The counsellor’s screen printed as dots. The real screen shows only under the pointer.</span></div>${caution()}</div>
    </section></div>
    <section class="mi-dots mi-see"><h2 class="rise"><b>Watch it work</b><em>the real app, one step for every line of the brief</em></h2></section>
    ${screens()}
    <p class="mi-for rise">Built for the people in an admission office:<br><span>counsellors,</span> <span>team leads</span> and <span>managers.</span></p>
    <section class="mi-meet rise"><h2><b>Meet your</b><em>most watchful &amp; loyal</em><b>${lock("mid")}gatekeeper</b></h2><p>Eight ways in, one timeline</p><ul class="mi-ways">${ways(WAYS)}</ul></section>
    <section class="mi-sec" id="how">${head("EduCRM does the boring parts", "Sharing students out, chasing follow-ups and watching the door all happen without anyone being asked.", caution())}
      <div class="mi-run" tabindex="0" role="group" aria-label="What EduCRM does by itself">${loop(AUTO.map(([k, hue, h, w, p], n) => `<li class="${hue}"><div class="mi-pic" aria-hidden="true">${PICS[n]}</div><h3>${h}</h3><small>${w}</small><p>${p}</p></li>`).join(""))}</div>
      <h3 class="mi-sub rise">Always on</h3><p class="mi-subp rise">Four checks that nobody can switch off by accident</p>
      <div class="mi-run back" tabindex="0" role="group" aria-label="Checks that are always on">${loop(HOLD.map(([k, h, p]) => `<li><i>${icon(k)}</i><h4>${h}</h4><p>${p}</p></li>`).join(""))}</div></section>
    <section class="mi-sec">${head("AI helps, a person decides", "It writes, reads and suggests. It never sends a message by itself.")}${helper()}</section>
    <section class="mi-sec" id="who">${head("Everyone sees only their part", "Pick a role. Anything outside it is refused by the server, not only hidden on the screen.")}<div class="rise">${roles()}</div></section>
    <section class="mi-big rise"><h2><b>One admission desk</b><em>for the whole college</em></h2></section>
    ${APPS.map(([k, h, p, a, b, c, d, pic, alt]) => `<section class="mi-app rise"><div>${icon(k)}<h2><em>${h}</em></h2><p>${p}</p><ul>${[a, b, c, d].map(([i, t]) => `<li>${icon(i)}${t}</li>`).join("")}</ul></div><div class="mi-paint">${pic === "towns" ? `<div class="mi-map" id="towns"></div>` : shot(pic, alt)}${caution()}</div></section>`).join("")}
    <section class="mi-say"><blockquote class="rise"><p>“Can the manager see the numbers?”</p><p>No. Nobody can. They are scrambled where they are stored, and no screen ever receives them.</p></blockquote></section>
    <section class="mi-guard" id="lock">
      <article class="g-lock rise"><div class="g-say"><h2><b>Reach for the list</b><em>and the screen locks</em></h2><p>Export is a trap. Nothing is downloaded, and the manager knows before the hand leaves the mouse.</p>
        <ol><li><b>0 s</b>Ananya presses Export</li><li><b>0.12 s</b>The manager’s alarm goes off</li><li><b>After</b>Her screen stays shut until the manager opens it</li></ol></div>${laptop()}${caution("manager")}</article>
      <article class="g-door rise">${phone()}<div class="g-say"><h2><b>A stolen password</b><em>opens nothing</em></h2><p>Every sign-in is checked in five places. Miss one and the door stays shut.</p>
        <ul><li>A registered office computer</li><li>The office network</li><li>A PIN only that person knows</li><li>The manager’s yes</li><li>A fresh code on the phone</li></ul></div></article>
      <div id="break" hidden><h3>Try to break it</h3><ol>${DARE.map((t) => `<li>${t}</li>`).join("")}</ol></div><button type="button" class="btn main big" data-again hidden></button></section>
    <section class="mi-sec"><header class="mi-head rise"><h2><em>Built for a real office</em></h2><p>Not only a website. It keeps working the way a college does.</p></header>
      <div class="mi-bento rise">
        <article class="w7"><h3>One PC is enough</h3><p>The whole app can run on a computer inside the college, with no cloud at all.</p><div class="b-pc" aria-hidden="true"><span>${icon("people")}Counsellor</span><span>${icon("people")}Team lead</span><span>${icon("shield")}Manager</span><b>${icon("home")}Office PC</b></div></article>
        <article class="w5"><h3>Every view is written down ${caution()}</h3><p>Change one line and the seal breaks.</p><ul class="b-log" aria-hidden="true"><li><b>Ananya</b>opened 26EDU-0006<i>10:42</i></li><li><b>Farah</b>called 26EDU-0027<i>10:44</i></li><li class="bad"><b>Ananya</b>tried to export<i>10:45</i></li></ul></article>
        <article class="w3"><h3>Fast hands</h3><p>Find any student without the mouse.</p><div class="b-keys" aria-hidden="true"><kbd>Ctrl</kbd><kbd>K</kbd></div></article>
        <article class="w3"><h3>Leavers leave nothing</h3><p>One button closes the account and shares out the students.</p><div class="b-lock">${lock("mid")}</div></article>
        <article class="w5"><h3>Students need no app</h3><p>They write from their own phone, in their own language.</p><div class="b-lang" aria-hidden="true"><span>English</span><span>हिन्दी</span><span>ಕನ್ನಡ</span></div></article>
      </div></section>
    <section id="cost"></section><section class="mi-in mi-thou"><h3>What 1,000 applicants cost</h3><div id="thou"></div></section>
    <section class="mi-sec mi-year" id="year"><div class="rise"><h2><b>Once a year, ask</b><em>if you’d hire us again</em></h2>
        <p>Good managers do this with people. Do it with your software too. Forget the promises, look at the year, and ask one question: knowing what I know now, would I hire them again?</p>
        <p>If the answer is not a quick yes, you have some thinking to do.</p>
        <p class="yr-us"><b>So EduCRM marks itself.</b> Every year it hands you its own report card, counted from your own office, bad marks included. We have not seen another CRM do that.</p></div>
      <div class="yr-card rise"><header><h3>Would you hire EduCRM again?</h3><span>Sample report</span></header>
        <ul>${[["chat", "Students answered", "98 in 100", 1], ["clock", "First reply", "9 min", 1], ["shield", "Exports that got out", "0", 1], ["lock", "Log", "Untouched", 1], ["calendar", "Overdue follow-ups", "12 in 100", 0]].map(([i, t, v, ok], n) => `<li class="${ok ? "ok" : "think"}" style="--n:${n}">${icon(i)}<span>${t}</span><b>${v}</b><em>${icon(ok ? "check" : "alert")}${ok ? "Passed" : "Think"}</em></li>`).join("")}</ul>
        <footer><div class="row"><button type="button" class="btn main" data-hire="yes">Yes, again</button><button type="button" class="btn line" data-hire="no">No</button></div><p role="status">Go on, answer it.</p></footer></div></section>
    <section class="mi-sec mi-faq" id="faq"><header class="mi-head rise"><h2><em>Questions</em></h2></header>${FAQ.map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join("")}</section>
    <section class="mi-end rise"><h2><b>Enrolled</b><em>and nothing leaked.</em></h2><button type="button" class="btn main big" data-again hidden></button></section>
    <footer class="mi-foot"><div><span class="nav-brand"><img src="/icon.svg" alt="" width="26" height="26"><span>EduCRM</span></span><p>One admission desk, with every number locked in the office.</p></div><nav aria-label="Sections">${jumps()}<a href="/privacy">Privacy policy</a><a href="/privacy#cookies">Cookies</a></nav><p>Built for TAWG Creatology, NOVA ’26</p></footer></main>`;
  $$("[data-jump]").forEach((b) => (b.onclick = () => window.scrollTo({ top: $("#" + b.dataset.jump).getBoundingClientRect().top + scrollY - 70, behavior: calm ? "instant" : "smooth" })));
  // The small bar takes over once the top one has scrolled away.
  const bar = $(".mi-bar"); new IntersectionObserver(([e]) => { bar.classList.toggle("on", !e.isIntersecting); bar.inert = e.isIntersecting; }).observe($(".home-top"));
  $$("[data-hire]").forEach((b) => (b.onclick = () => { $$("[data-hire]").forEach((x) => x.setAttribute("aria-pressed", x === b)); $(".yr-card [role=status]").textContent = b.dataset.hire === "yes" ? "See you next year. Your answer goes in the log." : "Then you have some thinking to do. EduCRM asks what must get better, and puts it on record."; }));
  gaze($(".iz-top")); hire($("#cost")); thousand($("#thou")); halftone($("#ht"), "/shots/hero.jpg", $(".mi-first")); evening($(".mi-first")); show($(".mi"));
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); pins($("#towns"), TOWNS, []); } }, { threshold: 0.2 }).observe($("#towns")); // drawn on arrival, so its lines are seen being drawn
  // The buttons are there at once, from what this browser knows, and are put right when the server has answered.
  let open, drawn, checking = /^#invite=[\w-]{10,40}$/.test(location.hash), last = { gate: true, demo: true, days: 14 };
  try { last = JSON.parse(localStorage.getItem("educrm:about")) || last; } catch { /* private window */ }
  const face = (a) => { const k = a.gate && !pass() && !checking ? "stranger" : a.demo ? "inside" : "real"; if (k !== drawn) { drawn = k; k === "stranger" ? stranger() : k === "real" ? real() : inside(a); } return k; };
  const ready = invitation().then(() => (checking = false));
  // With an invitation, or on a college's own PC: a demo office opens at once.
  const inside = (a) => {
    $("#break").hidden = false;
    $("#ways").innerHTML = `<button class="btn main big" id="tour">${icon("play")}Watch it stop a data thief</button><button class="btn line big" id="go">Open a demo office</button>`;
    $("#note").textContent = `Your own private office, with sample data. ${a.box ? "Everything stays on one PC in this building." : a.days ? `It deletes itself after ${a.days} days.` : ""}`;
    again(); open("#go", (id) => (location.href = "/w/" + id));
    // Stays on the same page, so the browser still allows sound.
    open("#tour", async (id) => { const m = await import("./stage.js"); history.pushState(null, "", `/stage/${id}?tour`); addEventListener("popstate", () => location.reload()); m.start(id, true); });
  };
  open = (id, then) => ($(id).onclick = async (e) => {
    const b = e.currentTarget, was = b.innerHTML; b.disabled = true; b.textContent = "Preparing your office…";
    try { await ready; await then((await createOffice()).id); } catch (err) { toast(err.message, "bad"); b.disabled = false; b.innerHTML = was; }
  });
  const startTour = async () => { location.href = `/w/${(await createOffice()).id}?as=ananya&learn=1`; };
  face(last);
  ready.then(() => fetch("/api/about")).then((r) => r.json()).then((a) => {
    try { localStorage.setItem("educrm:about", JSON.stringify(a)); } catch { /* private window */ }
    if (face(a) === "inside") welcome(startTour);
  }).catch(() => face(last));
}
// Everyone else asks first. Nobody is let in, and nobody is told how to break in, before a person has checked who they are.
function stranger() {
  $("#ways").innerHTML = `<a class="btn main big" href="/apply">${applied() ? "See my application" : "Request access"}</a><button class="btn line big" id="film">${icon("play")}See how it works</button>`;
  $("#note").innerHTML = `Every request is checked by a person, usually within a few hours. Have an invitation? <button type="button" class="link" id="code">Enter the code</button>`;
  again(); $("#code").onclick = typeCode;
  $("#film").onclick = () => modal(`<h2>EduCRM in half a minute</h2><video src="/film/how${document.documentElement.dataset.theme === "quartz" ? "" : "-night"}.mp4" muted playsinline controls autoplay></video>`, (d) => d.classList.add("welbox"));
}
// The other big buttons on the page do what the first one does.
function again() { const first = $("#ways .btn"); $$("[data-again]").forEach((b) => { b.hidden = false; b.innerHTML = first.innerHTML; b.onclick = () => first.click(); }); }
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
