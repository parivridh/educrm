// The big moving picture behind each page. One canvas lies under the page, every page has a scene of its own, and all of them are
// drawn by hand here, so nothing is loaded for them. They stand still for anybody who asked for less motion, and they rest while a
// student card is open or the picture is out of sight.
//   Home       ribbons of silk that bend to the pointer        Pipeline   a river that gets narrower where students are lost
//   Students   a galaxy, and every star is a real student      Channels   a globe with messages landing on it
//   Inbox      letters, chats and planes on their way in       Reports    a flight over a city of bars
//   Security   a shield, and what it stops                     (the Calendar has its own sky)
import { $ } from "./ui.js";
import { still, clamp } from "./lively.js";

const TAU = Math.PI * 2, HUE = ["167,139,250", "56,189,248", "255,163,82", "248,132,191", "74,222,128"], WAYS = ["63,207,127", "179,155,255", "255,143,163", "71,213,230", "127,176,255"];
const seeded = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const fill = (g, w, h, stops, x1 = 0, y1 = h) => { const f = g.createLinearGradient(0, 0, x1, y1); stops.forEach(([at, c]) => f.addColorStop(at, c)); g.fillStyle = f; g.fillRect(0, 0, w, h); };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const glow = (g, x, y, r, c, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };

// ---------- Students: who has a star, and how far from the middle ----------
export const orbits = (leads, stages) => leads.map((l, i) => ({ id: l.id, name: l.name, stage: l.stage, s: stages.indexOf(l.stage), i })).filter((x) => x.s >= 0).map((x) => ({ ...x, r: 1 - (x.s / (stages.length - 1)) * 0.78 + (seeded(x.i) - 0.5) * 0.09, a: (x.i * 2.399963) % TAU }));
export const near = (list, x, y, far = 16) => list.reduce((best, p) => { const d = Math.hypot(p.x - x, p.y - y); return d < far && (!best || d < best.d) ? { ...p, d } : best; }, null);

const SCENES = {
  home: { to: ".hi1", over: 130, make() {
    const inks = [["84,214,255", "124,104,255", "255,112,190"], ["122,92,255", "255,96,176", "255,150,120"], ["70,240,214", "92,140,255", "196,110,255"]];
    return ({ g, w, h, t, m, q }) => {
      fill(g, w, h, [[0, "#150b3f"], [0.5, "#35187f"], [0.82, "#7a2a8c"], [1, "#c0507f"]], w); g.globalCompositeOperation = "lighter";
      for (let r = 0; r < 3; r++) {
        const f = g.createLinearGradient(0, 0, w, 0), [a, b, c] = inks[r]; f.addColorStop(0, `rgba(${a},0)`); f.addColorStop(0.22, `rgba(${a},.34)`); f.addColorStop(0.58, `rgba(${b},.42)`); f.addColorStop(0.86, `rgba(${c},.44)`); f.addColorStop(1, `rgba(${c},.08)`); g.strokeStyle = f; g.lineWidth = 1.1;
        const n = Math.round(26 * q); for (let i = 0; i < n; i++) {
          const k = i / n; g.beginPath();
          for (let s = 0; s <= 34; s++) {
            const u = s / 34, x = u * w, open = Math.sin(u * 3.4 + t * 0.21 + r * 1.9); let y = h * (0.5 + 0.13 * (r - 1)) + Math.sin(u * (4.6 + r) + t * (0.32 + r * 0.05) + r * 2.1 + k * 1.5) * h * 0.27 + Math.sin(u * 9 - t * 0.24 + k * 2.4) * h * 0.07 + (k - 0.5) * h * 0.62 * open;
            y += (m.y - y) * Math.exp(-(((x - m.x) / 150) ** 2)) * 0.42 * m.on; s ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.stroke();
        }
      }
      for (let i = 0; i < 34; i++) { const u = (seeded(i) + t * (0.008 + seeded(i + 50) * 0.016)) % 1; g.fillStyle = `rgba(255,255,255,${0.12 + 0.6 * Math.abs(Math.sin(t * 0.8 + i * 1.7))})`; dot(g, u * w, h * (0.1 + 0.8 * seeded(i + 90)) + Math.sin(t * 0.4 + i) * 7, 0.7 + seeded(i + 7) * 1.1); }
      g.globalCompositeOperation = "source-over"; const f = g.createLinearGradient(0, 0, w * 0.62, 0); f.addColorStop(0, "rgba(17,8,52,.9)"); f.addColorStop(0.7, "rgba(17,8,52,.72)"); f.addColorStop(1, "rgba(17,8,52,0)"); g.fillStyle = f; g.fillRect(0, 0, w * 0.62, h);
    };
  } },
  students: { to: ".tb-h", over: 0, make(app) {
    const dust = Array.from({ length: 620 }, (_, i) => ({ r: seeded(i) ** 0.7, arm: ((i % 3) / 3) * TAU, off: (seeded(i + 900) - 0.5) * 1.1, up: (seeded(i + 400) - 0.5), z: 0.5 + seeded(i + 200) * 1.1, c: i % 5 })), sky = Array.from({ length: 150 }, (_, i) => [seeded(i + 31), seeded(i + 77), seeded(i + 13)]);
    let hits = [], hot = null, spin = 0.6;
    const draw = ({ g, w, h, t, dt, m, q }) => {
      const { stages } = app.S, cx = w * (w < 700 ? 0.7 : 0.63), cy = h * 0.52, R = w * (w < 700 ? 0.36 : 0.31), flat = Math.min(0.42, (h * 0.42) / R), at = (r, a) => [cx + Math.cos(a) * r * R, cy + Math.sin(a) * r * R * flat + Math.cos(a) * r * R * 0.035];
      if (!hot) spin += dt; fill(g, w, h, [[0, "#0b0720"], [0.6, "#170d3e"], [1, "#241150"]], w);
      for (const [x, y, z] of sky) { g.fillStyle = `rgba(214,206,255,${0.12 + 0.34 * z * (0.6 + 0.4 * Math.sin(t * (0.5 + z) + x * 40))})`; g.fillRect(x * w, y * h, 1 + z * 0.7, 1 + z * 0.7); }
      g.globalCompositeOperation = "lighter"; g.save(); g.translate(cx, cy); g.scale(1, flat * 1.25); glow(g, 0, 0, R * 0.95, "116,72,235", 0.5); glow(g, 0, 0, R * 0.34, "255,214,240", 0.75); g.restore();
      for (let i = 0; i < dust.length * q; i++) { const d = dust[i], a = d.arm + d.r * 4.6 + d.off * (0.35 + d.r * 0.4) + spin * 0.1 / (0.35 + d.r), [x, y] = at(d.r * 1.12, a); g.fillStyle = `rgba(${HUE[4 - Math.min(4, Math.floor(d.r * 5))]},${0.5 - d.r * 0.22})`; g.fillRect(x, y + d.up * 14 * (1 - d.r * 0.6), d.z, d.z); }
      g.globalCompositeOperation = "source-over"; g.lineWidth = 1;
      for (let s = 0; s < stages.length; s++) { const r = 1 - (s / (stages.length - 1)) * 0.78; g.strokeStyle = `rgba(${HUE[s]},.26)`; g.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = at(r, (i / 60) * TAU); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      hits = orbits(app.S.leads, stages).map((p) => { const [x, y] = at(p.r, p.a + spin * 0.075 / (0.3 + p.r)); return { ...p, x, y }; });
      hot = m.on > 0.1 && m.sky ? near(hits, m.x, m.y) : null;
      for (const p of hits) { const big = hot?.id === p.id ? 6 : 3.1; glow(g, p.x, p.y, big * 4.4, HUE[p.s], 0.62); g.fillStyle = `rgb(${HUE[p.s]})`; dot(g, p.x, p.y, big); g.fillStyle = "#fff"; dot(g, p.x, p.y, big * 0.48); }
      if (hot) { const say = `${hot.name}, ${hot.stage}`; g.font = "600 12.5px UI,system-ui,sans-serif"; const wide = g.measureText(say).width + 20, x = clamp(hot.x - wide / 2, 6, w - wide - 6), y = hot.y > 42 ? hot.y - 38 : hot.y + 14; g.fillStyle = "#fff"; g.beginPath(); g.roundRect(x, y, wide, 25, 7); g.fill(); g.fillStyle = "#1f2430"; g.fillText(say, x + 10, y + 17); }
      return hot ? "pointer" : "";
    };
    draw.press = (x, y) => { const it = near(hits, x, y, 22); if (it) app.pick(it.id); }; return draw;
  } },
  inbox: { full: true, make() {
    const list = Array.from({ length: 22 }, (_, i) => ({ k: i % 4, c: WAYS[i % 5], y: seeded(i + 3), v: 0.028 + seeded(i + 60) * 0.034, z: 0.62 + seeded(i + 21) * 0.95, p: seeded(i + 44), bend: (seeded(i + 80) - 0.5) * 2 })).sort((a, b) => a.z - b.z);
    const DRAW = [
      (g) => { g.beginPath(); g.moveTo(15, 0); g.lineTo(-13, -11); g.lineTo(-6, 0); g.closePath(); g.fill(); g.globalAlpha *= 0.62; g.beginPath(); g.moveTo(15, 0); g.lineTo(-6, 0); g.lineTo(-13, 11); g.closePath(); g.fill(); },
      (g) => { g.beginPath(); g.roundRect(-14, -10, 28, 18, 7); g.fill(); g.beginPath(); g.moveTo(-8, 6); g.lineTo(-10, 14); g.lineTo(0, 7); g.fill(); g.fillStyle = "#fffd"; for (const x of [-6, 0, 6]) dot(g, x, -1, 1.7); },
      (g) => { g.beginPath(); g.roundRect(-14, -9, 28, 19, 3); g.fill(); g.strokeStyle = "#fffd"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-13, -7); g.lineTo(0, 3); g.lineTo(13, -7); g.stroke(); },
      (g) => { g.lineWidth = 6; g.lineCap = "round"; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(0, -4, 11, 0.45, Math.PI - 0.45); g.stroke(); dot(g, -10, 0, 4.4); dot(g, 10, 0, 4.4); },
    ];
    return ({ g, w, h, t, m, dark, base }) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h); const a = dark ? 0.34 : 0.3;
      [[0.3, 0.2, "124,92,255"], [0.85, 0.3, "255,112,170"], [0.55, 0.9, "56,189,248"], [0.12, 0.85, "63,207,127"]].forEach(([x, y, c], i) => glow(g, w * (x + 0.07 * Math.sin(t * 0.17 + i * 2)), h * (y + 0.12 * Math.cos(t * 0.13 + i)), h * 0.72, c, a));
      for (const o of list) {
        const path = (f) => [(-0.08 + f * 1.16) * w, h * (0.08 + 0.84 * o.y) + Math.sin(f * 5.2 + o.p * 9) * h * 0.15 * o.bend + Math.sin(f * 13 + o.p * 4) * 12], f = (o.p + t * o.v) % 1, [x, y] = path(f), [x0, y0] = path(f - 0.01), way = Math.atan2(y - y0, x - x0), push = Math.exp(-((x - m.x) ** 2 + (y - m.y) ** 2) / 14000) * 34 * m.on;
        g.strokeStyle = `rgba(${o.c},${(dark ? 0.55 : 0.8) * Math.min(1, o.z)})`; g.lineWidth = 1.5 * o.z; g.setLineDash([2, 7]); g.lineDashOffset = -t * 6; g.beginPath(); for (let k = 0; k <= 16; k++) { const [px, py] = path(f - k * 0.0085 - 0.012); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.setLineDash([]);
        g.save(); g.translate(x, y + (y > m.y ? push : -push)); g.rotate(o.k ? Math.sin(t * 0.7 + o.p * 9) * 0.16 : way); g.scale(o.z, o.z); g.globalAlpha = 0.5 + 0.42 * Math.min(1, o.z - 0.4); g.fillStyle = `rgb(${dark ? o.c : o.c.split(",").map((v) => Math.round(v * 0.86)).join(",")})`; DRAW[o.k](g); g.restore();
      }
    };
  } },
  pipeline: { full: true, make(app) {
    const drops = Array.from({ length: 210 }, (_, i) => ({ u: seeded(i), p: seeded(i + 300), v: 0.035 + seeded(i + 100) * 0.05, w: 1 + seeded(i + 500) * 2.2, luck: seeded(i + 700) }));
    return ({ g, w, h, t, m, dark, base, q }) => {
      const { S } = app, n = S.leads.length || 1, reach = S.stages.map((s, i) => (i ? S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length / n : 1)), ink = dark ? HUE : HUE.map((c) => c.split(",").map((v) => Math.round(v * 0.82)).join(","));
      const mix = (a) => { const f = g.createLinearGradient(0, 0, w, 0); ink.forEach((c, i) => f.addColorStop((i + 0.5) / 5, `rgba(${c},${a})`)); return f; };
      // How wide the river is here: all of the page at the start, and as much of it as the students who got this far.
      const wide = (x) => { const f = clamp((x / w) * 5 - 0.5, 0, 4), i = Math.min(3, Math.floor(f)), v = reach[i] + (reach[i + 1] - reach[i]) * (f - i); return 0.3 + 0.62 * Math.sqrt(v); }, y = (x, u) => h * (0.52 + (u - 0.5) * wide(x)) + Math.sin(x * 0.0052 - t * 0.55 + u * 3.4) * h * 0.05 + Math.sin(x * 0.011 - t * 0.8 + u * 8) * h * 0.017;
      g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = mix(dark ? 0.1 : 0.12); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 4; k++) { const e = k * 0.11; g.fillStyle = mix(dark ? 0.15 : 0.17); g.beginPath(); for (let i = 0; i <= 40; i++) { const x = (i / 40) * w; i ? g.lineTo(x, y(x, e)) : g.moveTo(x, y(x, e)); } for (let i = 40; i >= 0; i--) { const x = (i / 40) * w; g.lineTo(x, y(x, 1 - e)); } g.fill(); }
      g.lineCap = "round"; g.strokeStyle = mix(dark ? 0.85 : 0.8);
      for (const size of [1.2, 2, 3]) { g.lineWidth = size; g.beginPath(); for (let i = 0; i < drops.length * q; i++) { const d = drops[i]; if (Math.round(d.w) !== Math.round(size)) continue; const x = (((d.p + t * d.v) % 1) * 1.1 - 0.05) * w, stop = reach.findIndex((r) => r < d.luck); if (stop > 0 && x > ((stop + 0.2) / 5) * w) continue; for (let k = 0; k <= 7; k++) { const px = x - k * 9 * d.w; let py = y(px, d.u); py += (py > m.y ? 1 : -1) * 30 * m.on * Math.exp(-((px - m.x) ** 2 + (py - m.y) ** 2) / 9000); k ? g.lineTo(px, py) : g.moveTo(px, py); } } g.stroke(); }
    };
  } },
  channels: { full: true, make() {
    const N = 1500, ball = Array.from({ length: N }, (_, i) => { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, y, z, Math.sin(x * 4.1 + 1) + Math.sin(y * 5.3 + z * 3.1) + Math.sin(z * 4.7 - x * 2.2) > 0.35]; });
    const point = (k) => { const y = seeded(k) * 1.5 - 0.75, r = Math.sqrt(1 - y * y), a = seeded(k + 9) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, trips = Array.from({ length: 13 }, (_, i) => ({ a: point(i * 3), b: point(i * 3 + 100), c: WAYS[i % 5], p: seeded(i + 40), v: 0.16 + seeded(i + 60) * 0.12 }));
    return ({ g, w, h, t, m, dark, base, q }) => {
      const R = Math.min(h * 0.66, w * 0.36), cx = w / 2, cy = h * 0.55, s = t * 0.13 + (m.x / w - 0.5) * 0.5 * m.on, lean = 0.36, ink = dark ? "74,232,208" : "10,140,125";
      const at = ([x, y, z], k = 1) => { const X = x * Math.cos(s) - z * Math.sin(s), Z0 = x * Math.sin(s) + z * Math.cos(s), Y = y * Math.cos(lean) - Z0 * Math.sin(lean), Z = y * Math.sin(lean) + Z0 * Math.cos(lean), f = 3.2 / (3.2 - Z * k); return [cx + X * R * k * f, cy + Y * R * k * f, Z]; };
      g.fillStyle = base; g.fillRect(0, 0, w, h); glow(g, cx, cy, R * 1.65, dark ? "18,140,122" : "45,212,191", dark ? 0.42 : 0.36);
      for (const back of [true, false]) { for (const [size, land] of [[1.1, false], [2.3, true]]) { g.fillStyle = `rgba(${ink},${back ? 0.16 : land ? 0.72 : 0.36})`; for (let i = 0; i < N; i += q < 1 ? 2 : 1) { const p = ball[i]; if (p[3] !== land) continue; const [x, y, z] = at(p); if (z < 0 === back) g.fillRect(x - size / 2, y - size / 2, size, size); } } }
      g.strokeStyle = `rgba(${ink},.5)`; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, R * 1.055, 0, TAU); g.stroke();
      for (const o of trips) {
        const f = (o.p + t * o.v) % 1.35, mid = (u) => { const v = o.a.map((x, i) => x * (1 - u) + o.b[i] * u), l = Math.hypot(...v) || 1; return at(v.map((x) => x / l), 1 + Math.sin(u * Math.PI) * 0.34); }; g.lineCap = "round";
        for (let k = 0; k < 18; k++) { const u = Math.min(1, f) - k * 0.017; if (u < 0) break; const [x, y] = mid(u), [x2, y2] = mid(Math.max(0, u - 0.018)); g.strokeStyle = `rgba(${o.c},${(1 - k / 18) * (f > 1 ? 1 - (f - 1) / 0.35 : 1)})`; g.lineWidth = 2.6 - k * 0.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
        if (f > 1) { const [x, y] = at(o.b), k = (f - 1) / 0.35; g.strokeStyle = `rgba(${o.c},${1 - k})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 4 + k * 24, 2.5 + k * 14, 0, 0, TAU); g.stroke(); }
      }
    };
  } },
  reports: { to: ".rp-h", over: 96, make(app) {
    const INK = ["124,96,255", "240,98,150", "255,150,84", "52,200,180", "84,156,255", "120,205,100"], seen = {}, DAYS = 14, ACROSS = 23;
    for (const l of app.S.leads) { const d = Math.floor((Date.now() - l.created) / 864e5) % DAYS, c = [...(l.course || "")].reduce((a, x) => a + x.charCodeAt(0), 0) % 9; seen[`${d}:${c}`] = (seen[`${d}:${c}`] || 0) + 1; }
    return ({ g, w, h, t, m, q }) => {
      fill(g, w, h, [[0, "#0d0a2b"], [0.42, "#2a1670"], [0.62, "#6a3ab8"], [0.66, "#3a2286"], [1, "#130c38"]]); const cx = w * 0.56 + (m.x / w - 0.5) * -60 * m.on, hz = h * 0.4, F = h * 0.95; glow(g, cx, hz + h * 0.12, w * 0.3, "255,140,190", 0.5);
      const move = t * 0.5, first = Math.floor(move), rows = q < 1 ? 11 : 16;
      for (let r = rows; r >= 1; r--) {
        const z0 = r - (move - first) + 0.35, z1 = z0 + 0.52, k0 = F / z0, k1 = F / z1; if (z0 < 0.55) continue; const fog = clamp(1.12 - z0 / rows, 0, 1) * clamp((z0 - 0.5) * 1.6, 0, 1); g.globalAlpha = fog;
        const cols = Array.from({ length: ACROSS }, (_, i) => i - (ACROSS - 1) / 2).sort((a, b) => Math.abs(b) - Math.abs(a));
        for (const c of cols) {
          const day = (r + first) % DAYS, id = c + 40, real = c >= -4 && c <= 4 ? seen[`${day}:${c + 4}`] || 0 : 0, tall = 0.05 + seeded(day * 31 + id * 7) * 0.16 + real * 0.2 + (Math.abs(c) > 6 ? 0.12 : 0), up = tall * (1 + 0.05 * Math.sin(t * 1.3 + id + day)), x = c * 0.62, y0 = hz + 0.44 * k0, y1 = hz + 0.44 * k1;
          const l0 = cx + (x - 0.2) * k0, r0 = cx + (x + 0.2) * k0, l1 = cx + (x - 0.2) * k1, r1 = cx + (x + 0.2) * k1, t0 = y0 - up * k0 * 1.5, t1 = y1 - up * k1 * 1.5; if (r0 < -20 || l0 > w + 20) continue; const ink = INK[(id + day) % 6];
          g.fillStyle = `rgba(${ink},.34)`; if (x > 0) { g.beginPath(); g.moveTo(l0, y0); g.lineTo(l0, t0); g.lineTo(l1, t1); g.lineTo(l1, y1); g.fill(); } else { g.beginPath(); g.moveTo(r0, y0); g.lineTo(r0, t0); g.lineTo(r1, t1); g.lineTo(r1, y1); g.fill(); }
          const f = g.createLinearGradient(0, t0, 0, y0); f.addColorStop(0, `rgb(${ink})`); f.addColorStop(1, `rgba(${ink},.32)`); g.fillStyle = "#150d3d"; g.fillRect(l0, t0, r0 - l0, y0 - t0); g.fillStyle = f; g.fillRect(l0, t0, r0 - l0, y0 - t0);
          g.fillStyle = `rgba(255,255,255,.72)`; g.beginPath(); g.moveTo(l0, t0); g.lineTo(r0, t0); g.lineTo(r1, t1); g.lineTo(l1, t1); g.fill(); g.fillStyle = `rgba(${ink},.55)`; g.fill();
        }
      }
      g.globalAlpha = 1; const f = g.createLinearGradient(0, 0, w * 0.5, 0); f.addColorStop(0, "rgba(13,8,42,.96)"); f.addColorStop(0.6, "rgba(13,8,42,.84)"); f.addColorStop(1, "rgba(13,8,42,0)"); g.fillStyle = f; g.fillRect(0, 0, w * 0.5, h);
    };
  } },
  security: { to: ".cr1", over: 16, make() {
    let shots = [], hits = [], sparks = [], next = 0; const A = 15;
    const draw = ({ g, w, h, t, dt, page, z, m }) => {
      const dial = $(".cr1-dial", page), pr = draw.at?.(dial), cx = pr ? pr.x : w * 0.13, cy = pr ? pr.y : h * 0.45, R = 158, bad = !!$(".cr1.bad", page), G = bad ? "255,107,107" : "46,230,176";
      fill(g, w, h, [[0, bad ? "#1c070c" : "#03110e"], [0.55, bad ? "#3a0d17" : "#06302a"], [1, bad ? "#16060a" : "#020c0a"]], w); glow(g, cx, cy, R * 2.1, G, 0.3);
      g.strokeStyle = `rgba(${G},.1)`; g.lineWidth = 1; const y0 = h * 0.62; g.beginPath(); for (let i = -14; i <= 14; i++) { g.moveTo(w * 0.62 + i * 26, y0); g.lineTo(w * 0.62 + i * 150, h); } for (let i = 0; i < 7; i++) { const f = ((i + t * 0.35) % 7) / 7, y = y0 + (h - y0) * f * f; g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
      if (dt && t > next) { next = t + 0.42; const a = -0.95 + seeded(t * 91) * 1.9, far = Math.max(w * 0.62, 500); shots.push({ a, d: far, v: 330 * (0.75 + seeded(t * 37) * 0.6), c: seeded(t * 53) > 0.35 ? "255,96,112" : "255,170,96" }); }
      // The shield: a honeycomb that is quiet until something touches it.
      for (let gy = -9; gy <= 9; gy++) for (let gx = -9; gx <= 9; gx++) {
        const x = (gx + (gy & 1 ? 0.5 : 0)) * A * 1.76, y = gy * A * 1.52, d = Math.hypot(x, y); if (d > R || d < R * 0.52) continue; let lit = 0.07 + 0.1 * (d / R) ** 3 + 0.07 * Math.max(0, Math.sin(d * 0.045 - t * 1.6)); for (const k of hits) lit += Math.max(0, 1 - Math.hypot(x - k.x, y - k.y) / (34 + k.t * 95)) * (1 - k.t) * 1.05;
        const s = A * (0.86 + 0.1 * Math.min(1, lit)); g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12; g.lineTo(cx + x + Math.cos(a) * s, cy + y + Math.sin(a) * s); } g.closePath(); g.fillStyle = `rgba(${G},${Math.min(0.75, lit * 0.6)})`; g.fill(); g.strokeStyle = `rgba(${G},${Math.min(1, 0.12 + lit)})`; g.stroke();
      }
      g.lineWidth = 1.6; g.strokeStyle = `rgba(${G},.75)`; g.shadowColor = `rgb(${G})`; g.shadowBlur = 14; g.beginPath(); g.arc(cx, cy, R + 7, 0, TAU); g.stroke(); g.shadowBlur = 0; g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      shots = shots.filter((o) => { o.d -= o.v * dt; const x = cx + Math.cos(o.a) * o.d, y = cy + Math.sin(o.a) * o.d; if (o.d <= R + 8) { hits.push({ x: Math.cos(o.a) * R, y: Math.sin(o.a) * R, t: 0 }); for (let i = 0; i < 9; i++) { const a = o.a + (seeded(t * 19 + i) - 0.5) * 2.3, v = 60 + seeded(t * 29 + i) * 170; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, c: o.c }); } return false; }
        const far = 44 + o.v * 0.07, f = g.createLinearGradient(x, y, x + Math.cos(o.a) * far, y + Math.sin(o.a) * far); f.addColorStop(0, `rgba(${o.c},.95)`); f.addColorStop(1, `rgba(${o.c},0)`); g.strokeStyle = f; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(o.a) * far, y + Math.sin(o.a) * far); g.stroke(); g.fillStyle = "#fff"; dot(g, x, y, 1.8); return true; });
      hits = hits.filter((k) => (k.t += dt * 1.25) < 1); sparks = sparks.filter((k) => { k.t += dt * 1.7; k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 130 * dt; g.fillStyle = `rgba(${k.c},${1 - k.t})`; dot(g, k.x, k.y, 1.7 * (1 - k.t) + 0.3); return k.t < 1; }); g.globalCompositeOperation = "source-over";
    };
    return draw;
  } },
};
SCENES.fees = { ...SCENES.home, to: "#none" };

// ---------- the one canvas ----------
let live = null;
// Puts the scene of this page behind it. Called every time a page is opened.
export function scene(app, name, page = $(".page")) {
  if (live) live.stop(); live = null; const view = $("#view"), kind = SCENES[name]; if (!page || !view) return; if (!kind) { $("#scene", page)?.remove(); delete page.dataset.scene; return; } let cv = $("#scene", page);
  if (!cv) { cv = document.createElement("canvas"); cv.id = "scene"; cv.setAttribute("aria-hidden", "true"); page.prepend(cv); }
  const g = cv.getContext("2d", { alpha: false }), draw = kind.make(app), m = { x: 0, y: 0, on: 0, want: 0, sky: false }, stop = new AbortController(), on = (el, k, f) => el.addEventListener(k, f, { signal: stop.signal, passive: true });
  let w = 0, h = 0, z = 1, top = 0, id = 0, last = 0, clock = 8, q = 1, sharp = Math.min(1.5, devicePixelRatio || 1), slow = 0, seen = 0, was = "", tone = "", base = "#000", dark = true, dead = false;
  const rect = (el) => el.getBoundingClientRect();
  // Where the picture belongs: behind the whole page, or behind the top of it down to a part of the page.
  function place() {
    const p = rect(page), v = rect(view); z = page.offsetWidth / p.width || 1; const tabs = $(".rp>.lt,.sc>.lt,.cn>.lt", view), t0 = (v.top - p.top) * z + (tabs ? tabs.offsetHeight : 0); let tall;
    if (kind.full) tall = p.height * z - t0; else { const el = $(kind.to, view); if (!el) return false; tall = (rect(el).bottom - p.top) * z - t0 + view.scrollTop + kind.over; }
    if (tall < 8 || p.width < 8) return false; const W = Math.round(p.width * z), H = Math.round(tall), up = kind.full ? 0 : view.scrollTop, key = `${W} ${H} ${sharp}`;
    if (key !== was) { was = key; w = W; h = H; cv.width = W * sharp; cv.height = H * sharp; cv.style.width = W + "px"; cv.style.height = H + "px"; g.setTransform(sharp, 0, 0, sharp, 0, 0); }
    if (top !== t0 - up) { top = t0 - up; cv.style.transform = `translateY(${top}px)`; } return top + h > 0;
  }
  draw.at = (el) => { if (!el) return null; const r = rect(el), c = rect(cv); return { x: (r.left + r.width / 2 - c.left) * z, y: (r.top + r.height / 2 - c.top) * z }; };
  function frame(now) {
    if (dead) return; id = 0; if (!cv.isConnected) return end(); const rest = still() || app.embedded, dt = rest ? 0 : Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!$(".dw:not(.bye)") && place()) {
      const look = document.documentElement.dataset.theme; if (look !== tone) { tone = look; dark = look !== "quartz"; base = getComputedStyle(page).getPropertyValue("--bg").trim() || "#14131f"; }
      clock += dt; m.on += (m.want - m.on) * Math.min(1, dt * 5); const a = performance.now(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; const hand = draw({ g, w, h, t: clock, dt, m, dark, base, q, page, z }) || ""; if (view.style.cursor !== hand) view.style.cursor = hand; cv.style.opacity = 1;
      // On a slow computer the picture gets simpler, so that the page itself never has to wait for it.
      slow += performance.now() - a; if (++seen === 40) { if (slow / seen > 9) { if (sharp > 1) sharp = 1; else q = 0.55; } slow = seen = 0; }
    } else if (!$(".dw")) cv.style.opacity = kind.full ? 1 : 0;
    if (!rest) id = requestAnimationFrame(frame);
  }
  const wake = () => { if (!id && !dead) { last = performance.now(); id = requestAnimationFrame(frame); } }, end = () => { dead = true; cancelAnimationFrame(id); stop.abort(); watch.disconnect(); view.style.cursor = ""; if (live?.stop === end) live = null; };
  on(page, "pointermove", (e) => { if (e.pointerType !== "mouse") return; const r = rect(cv); m.x = (e.clientX - r.left) * z; m.y = (e.clientY - r.top) * z; m.want = m.y < h ? 1 : 0; m.sky = !!e.target.closest?.(kind.to || "#view") && !e.target.closest("button,a,input,select"); }); on(page, "pointerleave", () => (m.want = 0));
  on(view, "click", (e) => { if (!draw.press || !e.target.closest(kind.to) || e.target.closest("button,a,input,select")) return; const r = rect(cv); draw.press((e.clientX - r.left) * z, (e.clientY - r.top) * z); }); on(view, "scroll", wake);
  // The table needs the room once somebody reads down it: the band folds up, and it opens again at the top of the list.
  delete view.dataset.low; view.addEventListener("scroll", (e) => { const b = e.target; if (!b.matches?.(".tbl .scroll")) return; if (!b.scrollTop) delete view.dataset.low; else if (b.scrollTop > 30 && b.scrollHeight - b.clientHeight > 260) view.dataset.low = ""; }, { signal: stop.signal, capture: true, passive: true }); on(window, "theme:pick", () => setTimeout(wake, 60));
  const watch = new ResizeObserver(wake); watch.observe(view); cv.style.opacity = 0; page.dataset.scene = name; live = { stop: end }; wake(); if (still() || app.embedded) setTimeout(wake, 500);
}
