// The front page story, played by scrolling: a message flies to the counsellor and back, then the
// screens stack up one on another. With animations off it is simply five cards, one under another.
import { $, $$, calm } from "./ui.js";
// The export alarm is emerald and black in both themes, so it has one picture.
export const themed = (src) => (document.documentElement.dataset.theme === "quartz" || src.includes("alert") ? src : src.replace(".jpg", "-night.jpg"));

const CARDS = [
  ["timeline", "Every channel, one timeline", "WhatsApp, calls, email, video, web chat and walk-ins, in order."],
  ["towns", "See where students come from", "Planes fly in from every town. Counts only, never a name."],
  ["pipeline", "From enquiry to enrolled", "Drag a student along, and every screen keeps up."],
  ["signin", "Three checks to get in", "The office’s device, the office’s network, then the person."],
  ["alert", "The manager knows at once", "Someone reaches for the list: their screen locks and yours lights up."],
];
const STEPS = ["A student writes", "The counsellor answers", ...CARDS.map((c) => c[1])];
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => cl((t - a) / (b - a)), ease = (k) => 1 - (1 - k) ** 3, mix = (a, b, k) => a + (b - a) * k;
const FLY = 0.3, DEAL = CARDS.length + 0.5; // the part of the scroll given to the message, then the cards

export function story(host) {
  host.classList.add("story"); host.classList.toggle("flat", calm);
  host.innerHTML = `<div class="st-pin"><header><h2>One calm place for every student</h2><p class="st-now"></p></header>
    <div class="st-stage">
      <div class="st-fly" aria-hidden="true">
        <div class="st-phone"><b>Meera’s phone</b><i></i><i></i><span class="st-got">✓✓ Read</span></div>
        <div class="st-desk"><b>Counsellor</b><div class="st-row"><em>MN</em><span>Meera<small>Waiting for a message</small></span></div><i></i><i></i><i></i></div>
        ${Array.from({ length: 6 }, () => `<i class="st-trail"></i>`).join("")}
        <div class="st-msg">What are the fees for BBA?</div><div class="st-msg st-reply">Sent! Want to visit on Saturday?</div>
      </div>
      <div class="st-deck">${CARDS.map(([k, t, p], i) => `<figure class="st-card c${i}"><figcaption><em>${i + 1}</em><b>${t}</b><span>${p}</span></figcaption><img data-src="/shots/${k}.jpg" alt="${t}" loading="lazy"></figure>`).join("")}</div>
    </div>
    <div class="st-foot"><div class="st-dots">${STEPS.map((s, i) => `<button type="button" data-step="${i}" aria-label="${s}"></button>`).join("")}</div><span class="st-hint">Keep scrolling ↓</span></div></div>`;
  const imgs = $$("img", host), paint = () => imgs.forEach((m) => { const s = themed(m.dataset.src); if (m.getAttribute("src") !== s) m.src = s; });
  paint(); new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (calm) return;

  const fly = $(".st-fly", host), cards = $$(".st-card", host), deck = $(".st-deck", host), now = $(".st-now", host), dots = $$("[data-step]", host);
  const ask = $(".st-msg", host), back = $(".st-reply", host), trail = $$(".st-trail", host), row = $(".st-row", host), note = $("small", row);
  const phone = $(".st-phone", host), desk = $(".st-desk", host), got = $(".st-got", host);
  // Where each step sits on the scroll, from 0 to 1.
  const at = (i) => (i === 0 ? 0.06 : i === 1 ? FLY * 0.82 : FLY - 0.01 + ((i - 2 + 0.65) / DEAL) * (1 - FLY));
  dots.forEach((d) => (d.onclick = () => window.scrollTo({ top: host.offsetTop + at(+d.dataset.step) * (host.offsetHeight - innerHeight), behavior: "smooth" })));

  function draw() {
    const r = host.getBoundingClientRect(), p = cl(-r.top / Math.max(1, r.height - innerHeight));
    const q = p / FLY, out = seg(q, 0.08, 0.45), ret = seg(q, 0.58, 0.9), gone = ease(seg(p, FLY - 0.02, FLY + 0.05));
    fly.style.opacity = 1 - gone; fly.style.transform = `scale(${1 - gone * 0.12})`; fly.style.visibility = gone === 1 ? "hidden" : "";
    // The path runs between the middle of the phone and the student's row, in an arc.
    const a = [phone.offsetLeft + phone.offsetWidth / 2, phone.offsetTop + phone.offsetHeight * 0.42];
    const b = [desk.offsetLeft + desk.offsetWidth / 2, desk.offsetTop + row.offsetTop + row.offsetHeight / 2];
    const spot = (k, from, to) => [mix(from[0], to[0], k), mix(from[1], to[1], k) - Math.sin(k * Math.PI) * fly.offsetHeight * 0.34];
    const put = (el, [x, y], k) => (el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${Math.sin(k * Math.PI * 2) * 10}deg) scale(${1 + Math.sin(k * Math.PI) * 0.3})`);
    put(ask, spot(ease(out), a, b), out); ask.style.opacity = out < 1 ? 1 : 0;
    put(back, spot(ease(ret), b, [a[0], a[1] + 64]), ret); back.style.opacity = ret > 0 ? 1 : 0;
    const moving = out > 0 && out < 1 ? [out, a, b] : ret > 0 && ret < 1 ? [ret, b, [a[0], a[1] + 64]] : null;
    trail.forEach((t, i) => { if (!moving) return (t.style.opacity = 0); const [x, y] = spot(cl(ease(moving[0]) - (i + 1) * 0.04), moving[1], moving[2]); t.style.opacity = 0.55 - i * 0.08; t.style.transform = `translate(${x}px,${y}px) scale(${1 - i * 0.13})`; });
    const landed = out === 1; row.classList.toggle("on", landed); note.textContent = ret === 1 ? "Answered" : landed ? "What are the fees for BBA?" : "Waiting for a message"; got.style.opacity = ret === 1 ? 1 : 0;

    const k = ((p - FLY + 0.01) / (1 - FLY)) * DEAL; // how many cards have been dealt
    deck.style.visibility = k <= 0 ? "hidden" : "";
    cards.forEach((c, i) => {
      const come = ease(cl((k - i) * 1.9)), under = cl(k - i - 1, 0, 4);
      c.style.opacity = come ? 1 - cl(under - 2.6) : 0;
      c.style.transform = `translateY(${(1 - come) * 105}vh) translateY(${-under * 20}px) scale(${1 - under * 0.055}) rotate(${(1 - come) * (i % 2 ? -9 : 9)}deg)`;
    });
    const step = p < FLY * 0.6 ? 0 : p < FLY ? 1 : 2 + cl(Math.floor(k), 0, CARDS.length - 1);
    if (now.dataset.n !== String(step)) { now.dataset.n = step; now.textContent = STEPS[step]; dots.forEach((d, i) => d.classList.toggle("on", i === step)); }
    host.classList.toggle("done", p > 0.96);
  }
  let queued = false;
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (host.isConnected) draw(); }); } };
  addEventListener("scroll", later, { passive: true }); addEventListener("resize", later); draw();
}
