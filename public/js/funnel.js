// The admissions funnel as something you can turn: one glass ring for each stage, as wide as the number of students who got that far,
// and one light for every student, on the ring where they are now. Drawn on a small canvas by hand, so no library is loaded for it.
import { $, $$, esc, icon } from "./ui.js";
import { still, clamp } from "./lively.js";
import { isLate } from "./insights.js";

const HUE = ["167,139,250", "56,189,248", "251,146,60", "244,114,182", "74,222,128"], TAU = Math.PI * 2;
let spin = 0.5, chosen = -1, grown = 0; // kept while the page is redrawn with new numbers
export const again = () => { grown = 0; };

export function funnelHtml(S) {
  const n = S.leads.length, reach = S.stages.map((s, i) => (i ? S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length : n)), on = reach.map((v, i) => (i < 4 && v ? Math.round((reach[i + 1] / v) * 100) : null));
  const worst = on.reduce((w, v, i) => (v !== null && reach[i] > 3 && (w < 0 || v < on[w]) ? i : w), -1), at = chosen < 0 ? Math.max(0, worst) : chosen, here = S.leads.filter((l) => l.stage === S.stages[at]), wait = here.filter((l) => l.wait).length, late = here.filter((l) => isLate(l)).length;
  const next = S.stages[at + 1], gone = on[at] === null ? 0 : reach[at] - reach[at + 1], much = (k, one, many) => `<li><b>${k}</b>${k === 1 ? one : many}</li>`;
  return `<section class="f3 wide" aria-label="Admissions funnel"><div class="f3-see"><canvas aria-hidden="true"></canvas><header><h2>Admissions funnel</h2><span>Drag to turn it. Each light is a student.</span></header></div>
    <div class="f3-list" role="group" aria-label="Stages">${S.stages.map((s, i) => `<button type="button" data-ring="${i}" aria-pressed="${i === at}" style="--c:rgb(${HUE[i]})"><b>${reach[i]}</b><span>${i ? esc(s) : "Enquired"}<em>${on[i] === null ? "joined" : `${on[i]}% go on`}${i === worst ? `<i>weak spot</i>` : ""}</em></span></button>`).join("")}</div>
    <div class="f3-card" style="--c:rgb(${HUE[at]})" aria-live="polite"><h3>${at ? esc(S.stages[at]) : "Enquired"}</h3><p>${at === 4 ? `<b>${n ? Math.round((reach[4] / n) * 100) : 0}%</b> of everyone who asked has joined.` : `${gone ? `<b>${gone}</b> of ${reach[at]} ${gone === 1 ? "has" : "have"} not reached ${esc(next)} yet.` : `Everyone here has reached ${esc(next)}.`}`}</p>
      <ul>${much(here.length, "is at this stage now", "are at this stage now")}${at < 4 ? much(wait, "is waiting for a reply", "are waiting for a reply") + (late ? much(late, "follow-up is overdue", "follow-ups are overdue") : "") : ""}</ul>${here.length ? `<button type="button" class="btn" data-see="${at}">See ${here.length === 1 ? "this student" : `these ${here.length}`}${icon("arrow")}</button>` : ""}</div></section>`;
}

export function funnelLive(root, S, app) {
  const box = $(".f3", root), cv = box && $("canvas", box); if (!cv) return; const g = cv.getContext("2d"), n = S.leads.length;
  const reach = S.stages.map((s, i) => (i ? S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length : n)), top = Math.max(1, reach[0]), dots = S.leads.map((l) => S.stages.indexOf(l.stage)).map((s, i) => ({ s, a: (i * 2.399963) % TAU, r: 0.3 + 0.62 * ((i * 0.618) % 1), h: (i * 0.37) % 1 })).filter((d) => d.s >= 0);
  const apart = [0, 0, 0, 0, 0]; let w, h, last = 0, drag = null, push = 0, tilt = 0.4, want = 0.4, hover = -1;
  const pressed = () => +($("[aria-pressed=true]", box)?.dataset.ring ?? -1);
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); w = cv.offsetWidth; h = cv.offsetHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); };
  // Where each ring floats: evenly down the panel, with room for the widest at the top and the last one at the foot.
  function place() { const cx = w * (w < 300 ? 0.5 : 0.55), wide = Math.min(w * 0.4, 188), small = wide * 0.2, rad = (v) => small + (wide - small) * Math.sqrt(v / top), flat = Math.sin(tilt) * 1.25, y0 = 16 + rad(reach[0]) * flat * 0.8, y1 = h - 16 - rad(reach[4]) * flat, step = (y1 - y0) / 4; return reach.map((v, i) => ({ y: y0 + step * i + apart[i] * Math.min(8, step * 0.12), r: rad(v) * clamp(grown * 1.7 - i * 0.16, 0, 1), cx })); }
  const at = (p, a, r = 1, up = 0) => { const x = Math.cos(a) * p.r * r, z = Math.sin(a) * p.r * r, k = 620 / (620 - z); return [p.cx + x * k, p.y - up + z * Math.sin(tilt) * k, z, k]; };
  const loop = (p, a0, a1, r = 1) => { for (let i = 0; i <= 40; i++) { const [x, y] = at(p, a0 + ((a1 - a0) * i) / 40, r); g.lineTo(x, y); } };
  function frame(t = 0) {
    if (!cv.isConnected) return; const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; const sel = hover >= 0 ? hover : pressed(), calm1 = still();
    if (calm1) grown = 1; else grown = Math.min(1, grown + dt * 0.85); if (!drag) { spin += (calm1 ? 0 : dt * 0.22) + push; push *= 0.94; } tilt += (want - tilt) * 0.08;
    for (let i = 0; i < 5; i++) apart[i] += ((i === sel ? 0 : i < sel ? -1 : 1) * (sel < 0 ? 0 : 1) - apart[i]) * (calm1 ? 1 : 0.12);
    const P = place(); g.clearRect(0, 0, w, h);
    const wall = (i, a0, a1, alpha) => { const p = P[i], q = P[i + 1]; if (q.r < 1) return; const f = g.createLinearGradient(0, p.y, 0, q.y), on = sel === i ? 2.1 : sel >= 0 ? 0.75 : 1; f.addColorStop(0, `rgba(${HUE[i]},${alpha * on})`); f.addColorStop(1, `rgba(${HUE[i + 1]},${alpha * 0.45 * on})`); g.beginPath(); loop(p, a0, a1); loop(q, a1, a0); g.closePath(); g.fillStyle = f; g.fill(); };
    const light = (d, front) => { const p = P[d.s], a = d.a + spin * (1.25 - d.r * 0.45), [x, y, z, k] = at(p, a, d.r, 3 + d.h * 9 + (calm1 ? 0 : Math.sin(t / 900 + d.h * 9) * 1.6)); if (z >= 0 !== front || p.r < 4) return; const dim = sel >= 0 && sel !== d.s ? 0.42 : 1, big = (sel === d.s ? 3.5 : 2.6) * k; g.fillStyle = `rgba(${HUE[d.s]},${0.2 * dim})`; g.beginPath(); g.arc(x, y, big * 2.5, 0, TAU); g.fill(); g.fillStyle = `rgba(${HUE[d.s]},${dim})`; g.beginPath(); g.arc(x, y, big, 0, TAU); g.fill(); g.fillStyle = `rgba(255,255,255,${0.75 * dim})`; g.beginPath(); g.arc(x - big * 0.25, y - big * 0.25, big * 0.4, 0, TAU); g.fill(); };
    for (let i = 4; i >= 0; i--) {
      if (i < 4) wall(i, Math.PI, TAU, 0.2); const p = P[i]; if (p.r < 1) continue;
      const lit = sel === i; g.beginPath(); loop(p, 0, TAU); g.fillStyle = `rgba(${HUE[i]},${lit ? 0.24 : 0.1})`; g.fill();
      g.strokeStyle = `rgba(${HUE[i]},${lit ? 1 : 0.62})`; g.lineWidth = lit ? 2.6 : 1.5; g.shadowColor = `rgb(${HUE[i]})`; g.shadowBlur = lit ? 18 : 7; g.stroke(); g.shadowBlur = 0;
      for (let k = 0; k < 24; k++) { const a = spin + (k / 24) * TAU, [x, y, z] = at(p, a, 1), [x2, y2] = at(p, a, 0.94); g.strokeStyle = `rgba(${HUE[i]},${z > 0 ? 0.6 : 0.25})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
      for (const d of dots) if (d.s === i) light(d, false); for (const d of dots) if (d.s === i) light(d, true);
      // the line that leads from the ring to its name
      const [ex] = at(p, 0), row = (h / 5) * (i + 0.5); g.strokeStyle = `rgba(${HUE[i]},${lit ? 0.9 : 0.3})`; g.lineWidth = 1; g.setLineDash(lit ? [] : [2, 5]); g.beginPath(); g.moveTo(ex + 6, p.y); g.lineTo(w - 26, p.y); g.lineTo(w, row); g.stroke(); g.setLineDash([]);
    }
    for (let i = 0; i < 4; i++) wall(i, 0, Math.PI, 0.09);
    // Lights run down the glass: more of them where more students go on.
    if (!calm1 && grown >= 1) for (let i = 0; i < 4; i++) { const m = Math.round((reach[i + 1] / Math.max(1, reach[i])) * 9); for (let k = 0; k < m; k++) { const f = (t / 2600 + k / m + i * 0.21) % 1, a = k * 2.4 + i + spin, p = P[i], q = P[i + 1], [x, y, z] = at({ cx: p.cx, y: p.y + (q.y - p.y) * f, r: p.r + (q.r - p.r) * f }, a); g.fillStyle = `rgba(${HUE[f < 0.5 ? i : i + 1]},${(z > 0 ? 0.95 : 0.3) * Math.sin(f * Math.PI)})`; g.beginPath(); g.arc(x, y, z > 0 ? 1.8 : 1.2, 0, TAU); g.fill(); } }
    if (!calm1 && seen) id = requestAnimationFrame(frame); else id = 0;
  }
  let seen = true, id = 0; const wake = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(frame); } };
  size(); new ResizeObserver(() => { if (cv.isConnected && (cv.offsetWidth !== w || cv.offsetHeight !== h)) { size(); wake(); } }).observe(cv); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(cv); wake();
  const ringAt = (e) => { const r = cv.getBoundingClientRect(); return clamp(Math.floor(((e.clientY - r.top) / r.height) * 5), 0, 4); }, pick = (i) => { if (i === pressed() && chosen === i) return; chosen = i; const a = document.activeElement?.dataset?.ring; app.redraw(); if (a !== undefined) $(`[data-ring="${a}"]`, root.isConnected ? root : document)?.focus({ preventScroll: true }); };
  cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, a: spin, far: 0 }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (drag) { const was = spin; spin = drag.a - (e.clientX - drag.x) * 0.009; push = clamp((spin - was) * 0.6, -0.06, 0.06); drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); if (e.pointerType === "mouse") want = clamp(0.4 + (e.clientY - drag.y) * 0.002, 0.24, 0.62); wake(); } else if (e.pointerType === "mouse") { hover = ringAt(e); wake(); } };
  cv.onpointerup = (e) => { const d = drag; drag = null; if (d && d.far < 5) pick(ringAt(e)); }; cv.onpointercancel = () => (drag = null); cv.onpointerleave = () => { hover = -1; wake(); };
  $$("[data-ring]", box).forEach((b) => { b.onclick = () => pick(+b.dataset.ring); b.onpointerenter = () => { hover = +b.dataset.ring; wake(); }; b.onpointerleave = () => { hover = -1; wake(); }; });
  const see = $("[data-see]", box); if (see) see.onclick = () => app.go("students", { stage: S.stages[+see.dataset.see] });
}
