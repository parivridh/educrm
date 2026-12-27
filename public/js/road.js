// Each column wears its own piece of one ribbon, which gets narrower where students stop. Also the confetti when one enrols.
import { esc, calm } from "./ui.js";
import { flow } from "./insights.js";

export function heads(leads, stages) {
  const f = flow(leads, stages), top = Math.max(1, f[0].reached), h = f.map((x) => 2 + 11 * (x.reached / top));
  const drops = f.filter((x) => x.on !== null && x.reached > 2 && x.on < 100), worst = drops.length > 1 ? drops.reduce((p, x) => (x.on < p.on ? x : p)) : null;
  return f.map((x, i) => {
    const a = h[i], b = h[i + 1] ?? a, weak = x === worst;
    return `<svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${14 - a} C55 ${14 - a} 60 ${14 - b} 100 ${14 - b} L100 ${14 + b} C60 ${14 + b} 55 ${14 + a} 0 ${14 + a} Z"/></svg><p class="${weak ? "weak" : ""}"${x.on === null ? "" : ` title="Of the ${x.reached} who reached ${esc(x.stage)}, ${x.on}% have gone further. Students who are not joining are left out."`}>${x.on === null ? `${x.here} joined` : `${x.on}% move on${weak ? ", weak spot" : ""}`}</p>`;
  });
}

export function confetti() {
  if (calm) return;
  const colours = ["#4f46e5", "#0d9488", "#ea580c", "#db2777", "#16a34a", "#facc15"];
  const box = document.createElement("div");
  box.className = "confetti"; box.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 160; i++) {
    const p = document.createElement("i"), x = (Math.random() - 0.5) * innerWidth, y = -Math.random() * innerHeight * 0.6 - 60;
    p.style.background = colours[i % colours.length];
    box.append(p);
    p.animate([{ transform: "translate(0,0)" }, { transform: `translate(${x * 0.7}px,${y}px) rotate(${Math.random() * 540}deg)`, offset: 0.35 }, { transform: `translate(${x}px,${innerHeight * 0.45}px) rotate(${Math.random() * 1440}deg)`, opacity: 0 }], { duration: 1600 + Math.random() * 900, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" });
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 2600);
}
