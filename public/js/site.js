// A sample college website, to show what a college puts on its own: the enquiry form, the chat button (added with the same one line
// of code any website would use), an email link and a call-back. And the poster with a code. Neither belongs to a real college.
import { $, $$, esc, icon } from "./ui.js";
import { PLACES, AGREE } from "./templates.js";
import * as A from "./api.js";
import qrcode from "./qrcode.mjs";

const NOTE = "For illustrative purposes only", ME = "educrm:me:" + A.office;
const code = (text) => { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };
const crest = `<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M3 3h34v22c0 9-7 15-17 18C10 40 3 34 3 25z" fill="currentColor"/><path d="M11 15l9-4 9 4-9 4zM14.500 18.500V24c3 2.600 8 2.600 11 0v-5.500" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const ABOUT = { BBA: ["3 years", "Business, from accounts to running a team"], "B.Com": ["3 years", "Accounts, tax and finance"], "B.Tech": ["4 years", "Engineering, with a project every year"], BCA: ["3 years", "Computer applications and programming"], MBA: ["2 years", "Management, with a summer internship"], "B.Sc": ["3 years", "Science, with laboratory work each week"] };

async function open(cls) {
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/site.css"; document.head.append(css); await new Promise((ok) => { css.onload = css.onerror = ok; });
  document.documentElement.classList.add("plain-page"); document.body.className = cls;
  try { return await A.open("GET", "/public"); } catch (e) { $("#app").innerHTML = `<main class="ws-gone"><h1>This page is not open</h1><p>${esc(e.message)}</p></main>`; return null; }
}

export async function start() {
  document.title = "Your College, admissions"; const p = await open("ws-body"); if (!p) return;
  $("#app").innerHTML = `<div class="ws"><p class="ws-note">${NOTE}. A sample college website, so you can try every channel from the student’s side.</p>
    <header class="ws-top"><a href="#top" class="ws-name">${crest}<b>Your College</b></a><nav aria-label="Website"><a href="#courses">Courses</a><a href="#contact">Contact</a></nav><button type="button" class="ws-btn line" data-educrm-chat>Chat with us</button></header>
    <main id="top"><section class="ws-hero"><div><h1>Admissions for 2027 are open</h1><p>Six courses, one admissions team. Ask us anything, and a counsellor answers you here, on WhatsApp or on the phone.</p>
        <ul>${["Answers from a person, in your language", "Your number stays with the admissions office", "One word, STOP, and we never write again"].map((t) => `<li>${icon("check")}${t}</li>`).join("")}</ul></div>
      <form class="ws-form" id="enq"><h2>Ask about admission</h2><label>Your name<input name="name" required maxlength="60" autocomplete="name"></label><label>Mobile number<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="10 digits"></label>
        <label>Course<select name="course">${p.courses.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label><label>Your question<textarea name="question" rows="2" maxlength="400"></textarea></label>
        <label class="t"><input type="checkbox" name="call">Please call me back</label><label class="t"><input type="checkbox" name="consent" required><span>${AGREE.site} <a href="/privacy" target="_blank" rel="noopener">Privacy policy</a></span></label>
        <button class="ws-btn">Send</button><p class="err" role="alert"></p></form></section>
      <section id="courses" class="ws-courses"><h2>Courses</h2><ul>${p.courses.map((c) => `<li><h3>${esc(c)}</h3><p>${esc(ABOUT[c]?.[1] || "")}</p><span>${esc(ABOUT[c]?.[0] || "")}</span><button type="button" data-about="${esc(c)}">Ask about ${esc(c)}</button></li>`).join("")}</ul></section>
      <section id="contact" class="ws-ways"><h2>Reach us your way</h2><div><button type="button" data-educrm-chat>${icon("chat")}<b>Chat</b><span>Usually the fastest</span></button>${p.mail ? `<a href="mailto:${esc(p.mail)}?subject=${encodeURIComponent("A question about admission")}">${icon("email")}<b>Email</b><span>We answer in the same thread</span></a>` : ""}<button type="button" data-callback>${icon("call")}<b>Call me back</b><span>Leave your number above</span></button><a href="/e/${A.office}?from=site">${icon("form")}<b>Enquiry page</b><span>English, Hindi or Kannada</span></a></div></section></main>
    <footer class="ws-foot">${crest}<p>Your College. ${NOTE}.</p></footer></div>`;
  const f = $("#enq"), ask = (set) => { set(); f.scrollIntoView({ block: "center" }); f.elements.name.focus({ preventScroll: true }); };
  $$("[data-about]").forEach((b) => (b.onclick = () => ask(() => { f.course.value = b.dataset.about; })));
  $("[data-callback]").onclick = () => ask(() => { f.elements.call.checked = true; });
  f.onsubmit = async (e) => {
    e.preventDefault(); const b = $(".ws-btn", f), d = Object.fromEntries(new FormData(f)); b.disabled = true; $(".err", f).textContent = "";
    const question = [d.call && "Please call me back.", d.question].filter(Boolean).join(" ");
    try {
      const r = await A.open("POST", "/enquire", { name: d.name, phone: d.phone, course: d.course, question, consent: d.consent === "on", words: "site", from: "site" });
      try { localStorage.setItem(ME, r.portal); } catch { /* a private window */ }
      f.innerHTML = `<div class="ws-done">${icon("check")}<h2>Thank you, ${esc(d.name.split(" ")[0])}</h2><p>A counsellor has your question now. The answer comes in the chat on this page.</p><button type="button" class="ws-btn" data-educrm-chat>Open the chat</button></div>`;
    } catch (x) { b.disabled = false; $(".err", f).textContent = x.message; }
  };
  // The very line a college pastes on its own website.
  const chat = document.createElement("script"); chat.src = "/chat.js"; chat.async = true; chat.dataset.office = A.office; chat.dataset.color = "#8c1d33"; document.body.append(chat);
}

// ---------- the poster ----------
export async function poster() {
  const from = Object.hasOwn(PLACES, new URLSearchParams(location.search).get("from")) ? new URLSearchParams(location.search).get("from") : "poster";
  document.title = `Poster, ${PLACES[from]}`; if (!(await open("po-body"))) return;
  $("#app").innerHTML = `<div class="po-bar"><p>${NOTE}. Print it on A4. Its code counts under “${PLACES[from]}”.</p><button type="button" class="ws-btn">Print</button></div>
    <main class="po"><header>${crest}<b>Your College</b></header><h1>Questions about admission?</h1><p class="po-sub">Scan the code. A counsellor answers you in a chat.</p><div class="po-qr">${code(`${location.origin}/e/${A.office}?from=${from}`)}</div>
      <ul><li lang="en">Scan with your phone’s camera</li><li lang="hi">अपने फ़ोन के कैमरे से स्कैन करें</li><li lang="kn">ನಿಮ್ಮ ಫೋನ್ ಕ್ಯಾಮೆರಾದಿಂದ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ</li></ul><footer><span>Nothing to install</span><span>Your number stays private</span><span>${PLACES[from]}</span></footer></main>`;
  $(".po-bar button").onclick = () => print();
}
