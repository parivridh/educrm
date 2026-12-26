// The pipeline as a road: one stop for each stage, one dot for each student, and confetti when one enrols.
import { esc, calm } from "./ui.js";
const seen = new Map(); // where each dot was last, so only real moves are animated
const up = (t) => 62 + 18 * Math.sin(t * Math.PI * 5); // kept below the stage names
const at = (t, row) => ({ left: t * 100 + "%", top: `calc(${up(t)}% + ${row * 7}px)` });

export function drawRoad(el, S, shown, open) {
  if (!el) return;
  const n = S.stages.length, path = Array.from({ length: 101 }, (_, i) => `${i ? "L" : "M"}${i * 10} ${up(i / 100)}`).join("");
  el.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path class="tar" d="${path}"/><path class="lane" d="${path}"/></svg>`
    + S.stages.map((s, i) => `<div class="stop s${i % 5}" data-col="${esc(s)}" style="left:${((i + 0.5) / n) * 100}%"><b>${S.leads.filter((l) => l.stage === s && shown(l)).length}</b><span>${esc(s)}</span></div>`).join("");
  S.stages.forEach((s, i) => S.leads.filter((l) => l.stage === s && shown(l)).slice(0, 30).forEach((l, j) => {
    const t = (i + 0.5) / n + ((j % 10) - 4.5) * (0.55 / n / 10), row = Math.floor(j / 10) - 1;
    const d = document.createElement("button");
    d.className = `walker s${i % 5}`; d.title = `${l.name}, ${s}`; d.setAttribute("aria-label", d.title);
    Object.assign(d.style, at(t, row));
    d.onclick = () => open(l.id);
    el.append(d);
    const from = seen.get(l.id) ?? 0;
    if (!calm && Math.abs(from - t) > 0.005) d.animate(Array.from({ length: 24 }, (_, k) => at(from + ((t - from) * k) / 23, row)), { duration: 1100, delay: seen.has(l.id) ? 0 : j * 40, easing: "cubic-bezier(.3,.7,.2,1)", fill: "backwards" });
    seen.set(l.id, t);
  }));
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
