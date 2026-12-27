// The top of the pipeline: a ribbon that gets narrower where students stop, with a light for each student, and confetti when one enrols.
import { esc, calm } from "./ui.js";
import { flow } from "./insights.js";
const seen = new Map(); // where each light was last, so only real moves are animated

export function drawFlow(el, S, leads, open) {
  if (!el) return;
  const f = flow(leads, S.stages), n = f.length, w = 1000 / n, top = Math.max(1, f[0].reached), h = f.map((x) => 9 + 34 * (x.reached / top)), mid = 54;
  const edge = (sign, from, to, step) => { let d = ""; for (let i = from; i !== to; i += step) { const x = (i + 0.5) * w, next = x + step * w; d += ` C${x + step * w * 0.5} ${mid + sign * h[i]} ${next - step * w * 0.5} ${mid + sign * h[i + step]} ${next} ${mid + sign * h[i + step]}`; } return d; };
  const upper = `M0 ${mid - h[0]} L${w / 2} ${mid - h[0]}${edge(-1, 0, n - 1, 1)} L1000 ${mid - h[n - 1]}`, body = `${upper} L1000 ${mid + h[n - 1]} L${1000 - w / 2} ${mid + h[n - 1]}${edge(1, n - 1, 0, -1)} L0 ${mid + h[0]} Z`;
  const drops = f.filter((x) => x.on !== null && x.reached > 2 && x.on < 100), worst = drops.length > 1 ? drops.reduce((p, x) => (x.on < p.on ? x : p)) : null;
  el.innerHTML = `<svg viewBox="0 0 1000 108" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="flw">${f.map((x, i) => `<stop class="s${i}" offset="${(i + 0.5) / n}" style="stop-color:var(--c)"/>`).join("")}</linearGradient></defs><path class="fl-body" fill="url(#flw)" d="${body}"/><path class="fl-edge" stroke="url(#flw)" d="${upper}"/><path class="fl-edge" stroke="url(#flw)" d="M0 ${mid + h[0]} L${w / 2} ${mid + h[0]}${edge(1, 0, n - 1, 1)} L1000 ${mid + h[n - 1]}"/></svg>
    ${f.map((x, i) => `<div class="fl-stage s${i}" data-col="${esc(x.stage)}" style="left:${(i / n) * 100}%;width:${100 / n}%"><span>${esc(x.stage)}</span><b>${x.here}</b></div>`).join("")}
    ${f.map((x, i) => (x.on === null ? "" : `<p class="fl-on${x === worst ? " worst" : ""}" style="left:${((i + 1) / n) * 100}%" title="Of the ${x.reached} who reached ${esc(x.stage)}, ${x.on}% have gone further. Students who are not joining are left out.${x === worst ? " This is where most students stop." : ""}">${x.on}%<span>${x === worst ? "weak spot" : "move on"}</span></p>`)).join("")}`;
  f.forEach((x, i) => leads.filter((l) => l.stage === x.stage).slice(0, 14).forEach((l, j, all) => {
    const d = document.createElement("button"), left = ((i + 0.5) / n) * 100 + (j - (all.length - 1) / 2) * 0.95;
    d.className = `fl-dot s${i}${l.wait ? " wait" : ""}`; d.title = `${l.name}, ${x.stage}${l.wait ? ", needs a reply" : ""}`; d.setAttribute("aria-label", d.title); d.style.left = left + "%";
    d.onclick = () => open(l.id); el.append(d);
    const from = seen.get(l.id) ?? 0;
    if (!calm && Math.abs(from - left) > 5) d.animate([{ left: from + "%" }, { left: left + "%" }], { duration: 900, delay: seen.has(l.id) ? 0 : j * 25, easing: "cubic-bezier(.3,.7,.2,1)", fill: "backwards" });
    seen.set(l.id, left);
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
