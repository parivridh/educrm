// The live map on the Channels page: every channel has a line into the gateway, and every message is a light that travels along it.
// The quiet lights stand for the month so far. A bright one is a message arriving this second. A forged one breaks on the shield.
import { $, $$ } from "./ui.js";
import { still } from "./lively.js";

const TAU = Math.PI * 2, RED = "#f4506a"; let live = null;
export const pulse = (ch, dir, bad) => live?.(ch, dir, bad);

export function hub(root, counts) {
  const cv = $("canvas", root); if (!cv) return; const g = cv.getContext("2d"), orb = $(".hub-orb", root); let w, h, lines = [], c = { x: 0, y: 0, r: 60 }, id = 0, seen = true, last = 0, flash = 0, hit = 0, hot = "";
  function measure() {
    const d = Math.min(2, devicePixelRatio || 1), box = cv.getBoundingClientRect(), z = cv.offsetWidth / box.width || 1; w = cv.offsetWidth; h = cv.offsetHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    const o = orb.getBoundingClientRect(); c = { x: (o.left + o.width / 2 - box.left) * z, y: (o.top + o.height / 2 - box.top) * z, r: (o.width / 2) * z };
    const max = Math.max(1, ...Object.values(counts()).map((x) => x.in));
    const cards = $$(".hub-c", root), first = cards[0].getBoundingClientRect(); if (first.top > o.bottom || first.right > o.left) return (lines = []); // on a phone the cards stand below the ball
    lines = cards.map((el, i) => { const r = el.getBoundingClientRect(), left = r.left < o.left, x = ((left ? r.right : r.left) - box.left) * z, y = (r.top + r.height / 2 - box.top) * z, dy = ((i % 4) - 1.5) * c.r * 0.42, dx = Math.sqrt((c.r + 6) ** 2 - dy * dy), way = left ? 1 : -1, n = counts()[el.dataset.ch] || { in: 0, out: 0 };
      return { ch: el.dataset.ch, el, x, y, ex: c.x - way * dx, ey: c.y + dy, mx: x + way * (44 - (i % 4) * 7), col: getComputedStyle(el).getPropertyValue("--hue").trim() || "#38bdf8", ins: Math.round((n.in / max) * 4) + (n.in ? 1 : 0), outs: Math.round((n.out / max) * 3) + (n.out ? 1 : 0), now: [], glow: 0 }; });
  }
  const on = (l, t) => { const q = 1 - t; return [q * q * q * l.x + 3 * q * q * t * l.mx + 3 * q * t * t * l.mx + t * t * t * l.ex, q * q * q * l.y + 3 * q * q * t * l.y + 3 * q * t * t * l.ey + t * t * t * l.ey]; };
  const dot = (x, y, r, col, a) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1; };
  function frame(t) {
    if (!cv.isConnected) return; const dt = Math.min(0.05, (t - last) / 1000 || 0), calm = still(); last = t; g.clearRect(0, 0, w, h); flash = Math.max(0, flash - dt * 1.3); hit = Math.max(0, hit - dt * 1.1);
    for (const l of lines) {
      const lit = hot === l.ch; l.glow = Math.max(0, l.glow - dt * 0.9); g.strokeStyle = l.col; g.globalAlpha = 0.26 + (lit ? 0.45 : 0) + l.glow * 0.6; g.lineWidth = 1.4 + l.glow * 1.6 + (lit ? 0.8 : 0); g.beginPath(); g.moveTo(l.x, l.y); g.bezierCurveTo(l.mx, l.y, l.mx, l.ey, l.ex, l.ey); g.stroke(); g.globalAlpha = 1; dot(l.x, l.y, 3, l.col, 0.9);
      if (!calm) { const v = lit ? 1500 : 3600; for (let k = 0; k < l.ins; k++) { const f = (t / v + k / l.ins + l.y * 0.013) % 1, [x, y] = on(l, f); dot(x, y, 4.5, l.col, 0.16); dot(x, y, 2, l.col, 0.85 * Math.min(1, f * 8, (1 - f) * 8)); } for (let k = 0; k < l.outs; k++) { const f = 1 - ((t / (v * 1.25) + k / l.outs + l.y * 0.007) % 1), [x, y] = on(l, f); dot(x, y, 1.4, l.col, 0.5); } }
      l.now = l.now.filter((m) => {
        m.t += dt / (m.back ? 0.5 : 0.95); const f = m.dir === "out" ? 1 - m.t : m.back ? 1 - m.t * 0.5 : m.t, col = m.bad ? RED : l.col; if (m.t >= 1) { if (m.back) return false; if (m.bad) { hit = 1; Object.assign(m, { back: true, t: 0 }); return true; } if (m.dir === "in") flash = 1; return false; }
        for (let k = 0; k < 14; k++) { const [x, y] = on(l, Math.min(1, Math.max(0, f + (m.dir === "out" || m.back ? 1 : -1) * k * 0.016))); dot(x, y, 6 - k * 0.36, col, (m.back ? 1 - m.t : 1) * (0.85 - k * 0.058)); } const [x, y] = on(l, f); dot(x, y, 2.6, "#fff", m.back ? 1 - m.t : 1); return true;
      });
    }
    // the gateway: a glass ball with three rings turning round it
    const col = hit ? RED : "#2dd4bf", big = c.r * (1 + flash * 0.05), f = g.createRadialGradient(c.x, c.y, c.r * 0.2, c.x, c.y, c.r * 1.75); f.addColorStop(0, col); f.addColorStop(1, "transparent"); g.globalAlpha = 0.24 + flash * 0.3 + hit * 0.45; g.fillStyle = f; g.beginPath(); g.arc(c.x, c.y, c.r * 1.75, 0, TAU); g.fill(); g.globalAlpha = 1;
    for (let k = 0; k < 3; k++) { const a = (calm ? 0.6 : t / (5200 + k * 1700)) * (k % 2 ? -1 : 1) + k * 1.05; g.save(); g.translate(c.x, c.y); g.rotate(a); g.scale(1, 0.34 + k * 0.17); g.strokeStyle = [col, hit ? RED : "#60a5fa", hit ? RED : "#a78bfa"][k]; g.globalAlpha = 0.75; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, big + 8, 0, TAU); g.stroke(); g.restore(); const b = calm ? 1 : t / (900 + k * 260), px = Math.cos(b) * (big + 8), py = Math.sin(b) * (big + 8) * (0.34 + k * 0.17); dot(c.x + px * Math.cos(a) - py * Math.sin(a), c.y + px * Math.sin(a) + py * Math.cos(a), 2.6, "#fff", 0.95); }
    if (flash > 0) { g.strokeStyle = "#2dd4bf"; g.globalAlpha = flash * 0.7; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, c.r + 8 + (1 - flash) * 46, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    id = !calm && seen ? requestAnimationFrame(frame) : 0;
  }
  const wake = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(frame); } };
  root.onpointerover = (e) => { const k = e.target.closest?.(".hub-c")?.dataset.ch || ""; if (k !== hot) { hot = k; wake(); } };
  root.onpointerleave = () => { hot = ""; };
  live = (ch, dir, bad) => { const l = lines.find((x) => x.ch === ch); if (!l || !cv.isConnected || still()) return; l.now.push({ t: 0, dir, bad }); l.glow = 1; l.el.classList.remove("ping"); void l.el.offsetWidth; l.el.classList.add("ping"); wake(); };
  const again = () => { if (cv.isConnected) { measure(); wake(); } }; new ResizeObserver(again).observe(root); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(cv); again();
  return again;
}
