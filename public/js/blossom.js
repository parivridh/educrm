// Cherry blossom, drawn by hand on a canvas: one bough with its flowers, and petals that drift past. The bough is painted once and
// then only sways, so the page stays quick. Scrolling makes wind. Used behind the Inbox, and as the picture of the Blossom look.
const TAU = Math.PI * 2, rnd = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 47453.5453; return x - Math.floor(x); };
const PINK = [["#fff3f8", "#ffc4dc", "#f58ab6"], ["#fff0f6", "#ffb3d2", "#ee74a8"], ["#fffafc", "#ffd6e6", "#f7a3c5"]];

function petal(g, s) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-0.62 * s, -0.3 * s, -0.56 * s, -0.95 * s, -0.17 * s, -1.02 * s); g.lineTo(0, -0.88 * s); g.lineTo(0.17 * s, -1.02 * s); g.bezierCurveTo(0.56 * s, -0.95 * s, 0.62 * s, -0.3 * s, 0, 0); g.closePath(); }
function flower(g, x, y, s, k, tilt = 1) {
  const c = PINK[k % 3]; g.save(); g.translate(x, y); g.rotate(rnd(k) * TAU); g.scale(1, tilt);
  for (let i = 0; i < 5; i++) { const f = g.createLinearGradient(0, 0, 0, -s); f.addColorStop(0, c[2]); f.addColorStop(0.42, c[1]); f.addColorStop(1, c[0]); g.fillStyle = f; petal(g, s); g.fill(); g.strokeStyle = "rgba(205,80,135,.16)"; g.lineWidth = 0.6; g.stroke(); g.rotate(TAU / 5); }
  g.strokeStyle = "rgba(190,40,100,.6)"; g.fillStyle = "#ffe2a0"; g.lineWidth = Math.max(0.5, s * 0.035);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, r = s * (0.24 + 0.14 * rnd(k + i)); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(0.7, s * 0.05), 0, TAU); g.fill(); } g.restore();
}
function bud(g, x, y, s, a) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = "#e0669c"; g.beginPath(); g.ellipse(0, -s * 0.5, s * 0.34, s * 0.55, 0, 0, TAU); g.fill(); g.fillStyle = "#7a2b45"; g.beginPath(); g.ellipse(0, 0, s * 0.22, s * 0.24, 0, 0, TAU); g.fill(); g.restore(); }

// One bough, from the top right corner towards the left. Everything on it is placed by a fixed seed, so it looks the same each time.
function bough(w, h, sharp, wood, size) {
  const c = document.createElement("canvas"); c.width = w * sharp; c.height = h * sharp; const g = c.getContext("2d"); g.scale(sharp, sharp); g.lineCap = "round"; const tips = []; let n = 0;
  const grow = (x, y, a, len, wide, deep) => {
    const id = ++n, bend = (rnd(id) - 0.5) * 0.5, steps = 9; let px = x, py = y, at = a;
    for (let i = 1; i <= steps; i++) {
      at += bend / steps + (rnd(id * 9 + i) - 0.5) * 0.09; const nx = px + Math.cos(at) * (len / steps), ny = py + Math.sin(at) * (len / steps), k = wide * (1 - (i / steps) * 0.48);
      g.strokeStyle = wood[0]; g.lineWidth = k; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); if (k > 2.4) { g.strokeStyle = wood[1]; g.lineWidth = k * 0.26; g.beginPath(); g.moveTo(px, py - k * 0.24); g.lineTo(nx, ny - k * 0.24); g.stroke(); }
      px = nx; py = ny; if (deep < 3 && rnd(id * 31 + i) > (deep ? 0.52 : 0.8)) tips.push([px, py, id * 40 + i, deep]);
      if (deep && i > 1 && i % (deep > 2 ? 2 : 3) === 0) grow(px, py, at + (i % 2 ? 1 : -1) * (rnd(id * 17 + i) > 0.5 ? 1 : -1) * (0.45 + rnd(id * 13 + i) * 0.5), len * (0.36 + rnd(id * 7 + i) * 0.2), k * 0.56, deep - 1);
    }
    if (deep < 3) tips.push([px, py, id * 40 + 11, deep]);
  };
  const L = Math.min(w * 0.62, 760) * size; grow(w + 14, h * 0.02 + 26, Math.PI * 0.955, L, 17 * size, 3);
  for (const [x, y, id, deep] of tips) { const many = 1 + Math.floor(rnd(id) * 3.2); for (let i = 0; i < many; i++) { const s = (8 + rnd(id * 3 + i) * 9) * size, dx = (rnd(id * 5 + i) - 0.5) * 30 * size, dy = (rnd(id * 11 + i) - 0.4) * 26 * size; rnd(id * 23 + i) > 0.86 ? bud(g, x + dx * 0.6, y + dy * 0.6, s * 0.8, rnd(id + i) * TAU) : flower(g, x + dx, y + dy, s, id + i, 0.72 + rnd(id * 29 + i) * 0.28); } }
  return c;
}

export function blossom({ size = 1, count = 38 } = {}) {
  let tree = null, key = "", wind = 0;
  const fall = Array.from({ length: count }, (_, i) => ({ x: rnd(i + 5), y: rnd(i + 55), z: 0.45 + rnd(i + 105) * 0.95, p: rnd(i + 155) * TAU, s: 0.5 + rnd(i + 205), k: i }));
  const draw = ({ g, w, h, t, dt, m = { x: 0, y: 0, on: 0 }, dark, q = 1, sharp = 1.5, fade = 1 }) => {
    const wood = dark ? ["#2a1328", "#5b3350"] : ["#5d3a47", "#a67d8b"], at = `${w}:${h}:${dark}`; if (at !== key) { key = at; tree = bough(w, h, Math.min(2, sharp * 1.2), wood, size * Math.min(1, 0.55 + w / 2600)); }
    wind *= Math.max(0, 1 - dt * 1.7); g.save(); g.globalAlpha = fade; g.translate(w, 0); g.rotate(Math.sin(t * 0.5) * 0.0065 + wind * 0.012); g.translate(-w, 0); g.drawImage(tree, 0, 0, w, h); g.restore();
    for (const o of fall.slice(0, Math.ceil(count * q))) {
      const push = Math.exp(-((o.x * w - m.x) ** 2 + (o.y * h - m.y) ** 2) / 12000) * m.on;
      o.x -= dt * ((0.018 + 0.02 * o.z) * (1 + 0.5 * Math.sin(t * 0.5 + o.p)) + wind * 0.16 * o.z + push * 0.12); o.y += dt * ((26 + 30 * o.z) / h) * (1 + 0.35 * Math.sin(t * 1.1 + o.p) + Math.abs(wind) * 0.5) - dt * push * 0.1;
      if (o.y > 1.06 || o.x < -0.06) { o.y = o.y > 1.06 ? -0.05 - rnd(o.k + t) * 0.2 : rnd(o.k + t) * 0.7; o.x = 0.12 + rnd(o.k * 3 + t) * 0.98; } if (o.x > 1.1) o.x = 1.05;
      const s = 9.5 * o.z * size, turn = Math.sin(t * o.s * 1.3 + o.p); g.save(); g.globalAlpha = fade * (0.5 + 0.42 * Math.min(1, o.z)); g.translate(o.x * w + Math.sin(t * 0.9 + o.p) * 16 * o.z, o.y * h); g.rotate(o.p + t * 0.4 * o.s + turn * 0.5); g.scale(1, 0.3 + 0.7 * Math.abs(turn));
      const f = g.createLinearGradient(0, 0, 0, -s); f.addColorStop(0, "#f285b3"); f.addColorStop(1, dark ? "#ffe3ee" : "#ffc2da"); g.fillStyle = f; petal(g, s); g.fill(); g.restore();
    }
  };
  draw.gust = (by) => { wind = Math.max(-3, Math.min(3, wind + by)); };
  return draw;
}
// The evening behind it: violet above, rose at the skyline, a moon and a few stars. `down` is how far the page is scrolled, 0 to 1.
export function dusk(g, w, h, t, { down = 0, moon = true } = {}) {
  const f = g.createLinearGradient(0, 0, 0, h); [[0, "#1c0b3d"], [0.42, "#47207a"], [0.74, "#9a4a97"], [1, "#ef9fb8"]].forEach(([at, c]) => f.addColorStop(at, c)); g.fillStyle = f; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,240,250,${(0.2 + 0.6 * Math.abs(Math.sin(t * 0.6 + i))) * (1 - rnd(i + 9) * 0.5)})`; g.fillRect(rnd(i) * w, rnd(i + 40) * h * 0.5 - down * 30, 1.3, 1.3); }
  if (moon) { const x = w * 0.3, y = h * 0.34 + down * h * 0.3, r = Math.min(74, h * 0.19), a = g.createRadialGradient(x, y, r * 0.5, x, y, r * 3.4); a.addColorStop(0, "rgba(255,226,238,.5)"); a.addColorStop(1, "rgba(255,200,226,0)"); g.fillStyle = a; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); g.fillStyle = "#ffeef2"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  [[0.8, 26, "rgba(92,38,118,.55)", 0.0052], [0.88, 20, "rgba(62,24,92,.8)", 0.0081], [0.95, 12, "rgba(38,14,64,.95)", 0.012]].forEach(([at, up, c, k], i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 14; x += 14) g.lineTo(x, h * at + Math.sin(x * k + i * 2.1) * up + Math.sin(x * k * 2.7 + i) * up * 0.4 - down * (i + 1) * 22); g.lineTo(w, h); g.fill(); });
}
// The front page in the Blossom look: the evening behind the first screen. Scrolling sinks the moon, lifts the hills and sends a gust through
// the petals. It draws only while it can be seen, and holds still for people who asked for less motion.
export function evening(host) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), tree = blossom({ size: 1.25, count: innerWidth < 700 ? 26 : 60 }), m = { x: 0, y: 0, on: 0 }, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0, h = 0, q = 1, frame = 0, last = 0, seen = true, down = 0, y = scrollY; c.className = "mi-dusk"; c.setAttribute("aria-hidden", "true"); host.prepend(c);
  const on = () => document.documentElement.dataset.theme === "blossom";
  const size = () => { q = Math.min(1.5, devicePixelRatio || 1); w = host.clientWidth; h = host.clientHeight; c.width = w * q; c.height = h * q; };
  const paint = (t, dt) => { g.setTransform(q, 0, 0, q, 0, 0); dusk(g, w, h, t, { down }); tree({ g, w, h, t, dt, m, dark: true, sharp: q }); };
  const tick = (now) => { frame = 0; if (!c.isConnected) return; const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; down += (Math.min(1, Math.max(0, scrollY / h)) - down) * Math.min(1, dt * 7); paint(now / 1000, dt); wake(); };
  const wake = () => { if (on() && seen && !still && !document.hidden) frame ||= requestAnimationFrame(tick); };
  const set = () => { if (!on()) return; size(); paint(3, 0); wake(); };
  addEventListener("scroll", () => { tree.gust((scrollY - y) * 0.012); y = scrollY; }, { passive: true }); addEventListener("resize", set); document.addEventListener("visibilitychange", wake);
  host.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; m.on = 1; }, { passive: true }); host.addEventListener("pointerleave", () => (m.on = 0));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(host); new MutationObserver(set).observe(document.documentElement, { attributeFilter: ["data-theme"] }); set();
}
