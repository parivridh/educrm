// The front page cost section. Move the slider to hire counsellors: the office fills with people, the other bills climb and ours
// stays at nothing. It moves once by itself when it comes into view. With animations off it is the plain slider.
import { $, $$, calm } from "./ui.js";
import { money, rupees, RIVALS } from "./boss.js";
import { FREE_SEATS } from "./insights.js";
const MAX = FREE_SEATS, NOTE = `A year at each product’s published monthly price for each user, checked 26 December 2026. EduCRM runs on the host’s free plan up to about ${MAX} counsellors, then about $5 a month for the whole office.`;
const INK = ["#54509f", "#1f7a74", "#b0612f", "#9c3b68", "#4a6fb5", "#3f7d55"];
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function hire(host) {
  if (calm) { host.innerHTML = `<h2>What it costs</h2><div class="corners panel" id="money"></div>`; return money($("#money", host), 20); }
  host.className = "hire";
  host.innerHTML = `<div class="hr-pin"><h2>What it costs</h2>
    <p class="hr-count"><b>1</b> <span>counsellor</span></p>
    <div class="hr-crowd"><canvas aria-hidden="true"></canvas><p class="hr-stamp">You save<b></b>every year</p>${Array.from({ length: 28 }, (_, i) => `<i class="hr-bit" style="--x:${((i * 37) % 100) - 50};--y:${((i * 53) % 90) - 45};--r:${i * 47}deg;background:${INK[i % 6]}"></i>`).join("")}</div>
    <input class="hr-slide" type="range" min="1" max="${MAX}" value="1" aria-label="Number of counsellors">
    <ul class="hr-bills">${RIVALS.map(([k], i) => `<li class="b${i}">${i ? Array.from({ length: 5 }, (_, j) => `<i style="--d:${j * 0.37}s;--l:${12 + ((j * 29 + i * 11) % 76)}%">₹</i>`).join("") : ""}<span>${k}</span><b>₹0</b><small>a year</small></li>`).join("")}</ul>
    <p class="hr-note">${NOTE}</p></div>`;
  const slide = $(".hr-slide", host), canvas = $("canvas", host), g = canvas.getContext("2d"), crowd = $(".hr-crowd", host);
  const count = $(".hr-count b", host), word = $(".hr-count span", host), bills = $$(".hr-bills li", host), save = $(".hr-stamp b", host);
  let W = 0, H = 0, cols = 1, cell = 1, shown = -1, now = 1, touched = false;
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2); W = crowd.clientWidth; H = crowd.clientHeight;
    canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    // The widest grid of people, each a little taller than wide, that still fits.
    for (cols = 10; cols < 120; cols++) { cell = W / cols; if (Math.ceil(MAX / cols) * cell * 1.3 <= H) break; }
    shown = -1; draw(now);
  }
  function people(f) {
    g.clearRect(0, 0, W, H);
    const rows = Math.ceil(MAX / cols), top = (H - rows * cell * 1.3) / 2;
    for (let i = 0; i < MAX; i++) {
      const k = cl((f - i) / 6), x = (i % cols) * cell + cell / 2, y = top + Math.floor(i / cols) * cell * 1.3 + cell * 0.65;
      if (!k) { g.fillStyle = "rgba(128,128,170,.22)"; g.beginPath(); g.arc(x, y, cell * 0.1, 0, 7); g.fill(); continue; }
      const s = cell * (k < 1 ? k * (2.2 - 1.2 * k) : 1); // a small bounce on arrival
      g.fillStyle = INK[(i * 7) % 6];
      g.beginPath(); g.arc(x, y - s * 0.3, s * 0.22, 0, 7); g.fill();
      g.beginPath(); g.ellipse(x, y + s * 0.42, s * 0.36, s * 0.46, 0, Math.PI, 0); g.fill();
    }
  }
  function draw(f) {
    now = f; const n = Math.round(f);
    people(f + (f >= MAX ? 6 : 0.999));
    if (n === shown) return; shown = n;
    slide.value = n; slide.style.setProperty("--at", ((n - 1) / (MAX - 1)) * 100 + "%");
    count.textContent = n; word.textContent = n === 1 ? "counsellor" : "counsellors";
    const heat = (n - 1) / (MAX - 1);
    bills.forEach((b, i) => { $("b", b).textContent = rupees(n * RIVALS[i][1] * 12); b.style.setProperty("--heat", i ? heat.toFixed(3) : 0); });
    save.textContent = rupees(n * RIVALS[1][1] * 12);
    host.classList.toggle("hot", heat > 0.12 && n < MAX); host.classList.toggle("full", n === MAX);
  }
  slide.oninput = () => { touched = true; draw(+slide.value); };
  // Forty counsellors walk in as you arrive, so it is clear that the slider moves.
  const eye = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return; eye.disconnect(); const from = performance.now();
    (function step(t) { if (touched || !host.isConnected) return; const k = cl((t - from) / 2200); draw(1 + (1 - (1 - k) ** 3) * 39); if (k < 1) requestAnimationFrame(step); })(from);
  }, { threshold: 0.45 });
  eye.observe(host);
  new ResizeObserver(size).observe(crowd);
  new MutationObserver(() => (shown = -1, draw(now))).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
