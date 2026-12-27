// The front page picture: the counsellor's screen printed as dots. Under the pointer the dots swell into the real screen.
import { calm } from "./ui.js";
// The export alarm is emerald and black in both themes, so it has one picture.
export const themed = (src) => (document.documentElement.dataset.theme === "quartz" || src.includes("alert") ? src : src.replace(/(\.\w+)$/, "-night$1"));
// With an area, the pointer is followed over all of it, words and buttons included, and the picture fills the host.
export function halftone(host, src, area = host) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), img = new Image();
  host.prepend(c);
  const STEP = 6, LENS = area === host ? 150 : 190, NIGHT = ["#221d4a", "#4a3ba6", "#7559ee", "#6d8cf6", "#3fd0dc", "#c4fff4"], DAY = ["#d9ddfb", "#a5b4fc", "#c084fc", "#7c6cf0", "#4f46e5", "#27215f"];
  const day = () => document.documentElement.dataset.theme === "quartz";
  let W = 0, H = 0, d = 1, cols = 0, rows = 0, print, dots = [], x = 0, y = 0, tx = 0, ty = 0, r = 0, want = 0, frame = 0, touched = false;
  // As a background the picture starts below the page's own top bar, so the two are not printed over each other.
  const paint = (to, w, h) => { const top = area === host ? 0 : (h * 62) / H, k = Math.max(w / img.width, (h - top) / img.height), iw = img.width * k; to.fillStyle = day() ? "#ffffff" : "#0f0f18"; to.fillRect(0, 0, w, h); to.drawImage(img, (w - iw) / 2, top, iw, img.height * k); };
  function build() {
    if (!host.clientWidth || !img.width) return;
    d = Math.min(devicePixelRatio || 1, 2); W = host.clientWidth; H = host.clientHeight; c.width = W * d; c.height = H * d;
    cols = Math.ceil(W / STEP); rows = Math.ceil(H / STEP);
    const small = document.createElement("canvas"); small.width = cols; small.height = rows;
    const sg = small.getContext("2d", { willReadFrequently: true }); sg.imageSmoothingQuality = "high"; paint(sg, cols, rows);
    const px = sg.getImageData(0, 0, cols, rows).data, paths = NIGHT.map(() => new Path2D());
    dots = new Float32Array(cols * rows);
    // A mostly light picture is printed by its dark parts in both themes, or the night print comes out as a solid block.
    let sum = 0; for (let k = 0; k < px.length; k += 4) sum += px[k] * 0.3 + px[k + 1] * 0.59 + px[k + 2] * 0.11;
    const paper = sum / (cols * rows) > 128;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = (j * cols + i) * 4, lum = (px[k] * 0.3 + px[k + 1] * 0.59 + px[k + 2] * 0.11) / 255, ink = day() || paper ? (1 - lum - 0.02) * 2.6 : (lum - 0.035) * 3.4, v = Math.pow(Math.min(1, Math.max(0, ink)), 0.75), size = STEP * (0.1 + v * 0.52), cx = i * STEP + STEP / 2, cy = j * STEP + STEP / 2, p = paths[Math.min(5, Math.floor(v * 6.6))];
      dots[j * cols + i] = size; p.moveTo(cx + size, cy); p.arc(cx, cy, size, 0, 6.283);
    }
    print = document.createElement("canvas"); print.width = c.width; print.height = c.height;
    const pg = print.getContext("2d"); pg.scale(d, d); pg.fillStyle = day() ? "#ffffff" : "#0b0a15"; pg.fillRect(0, 0, W, H);
    paths.forEach((p, i) => { pg.fillStyle = (day() ? DAY : NIGHT)[i]; pg.fill(p); });
    draw();
  }
  function draw() {
    if (!print) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(print, 0, 0);
    if (r < 1) return;
    g.setTransform(d, 0, 0, d, 0, 0);
    const lens = new Path2D();
    for (let j = Math.max(0, Math.floor((y - r) / STEP)); j < Math.min(rows, (y + r) / STEP + 1); j++)
      for (let i = Math.max(0, Math.floor((x - r) / STEP)); i < Math.min(cols, (x + r) / STEP + 1); i++) {
        const cx = i * STEP + STEP / 2, cy = j * STEP + STEP / 2, far = Math.hypot(cx - x, cy - y); if (far > r) continue;
        const swell = Math.min(1, (1 - far / r) * 2.4), size = dots[j * cols + i] + (STEP * 0.76 - dots[j * cols + i]) * swell;
        lens.moveTo(cx + size, cy); lens.arc(cx, cy, size, 0, 6.283);
      }
    g.save(); g.clip(lens); paint(g, W, H); g.restore();
  }
  function tick() {
    x += (tx - x) * 0.3; y += (ty - y) * 0.3; r += (want - r) * 0.14; draw();
    frame = Math.abs(want - r) > 0.6 || Math.abs(tx - x) + Math.abs(ty - y) > 0.6 ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => (frame ||= requestAnimationFrame(tick));
  const aim = (px, py) => { tx = px; ty = py; if (r < 1) { x = px; y = py; } want = Math.min(LENS, W * 0.3); wake(); };
  const move = (e) => { touched = true; const b = c.getBoundingClientRect(); aim(e.clientX - b.left, e.clientY - b.top); };
  area.addEventListener("pointermove", move); area.addEventListener("pointerdown", move);
  area.addEventListener("pointerleave", () => { want = 0; wake(); });
  // It passes over by itself until somebody touches it, so it is clear that the picture answers back.
  const show = () => { const from = performance.now(); (function pass(t) { const k = (t - from) / 2200; if (touched || !c.isConnected) return; if (k >= 1) { want = 0; setTimeout(again, 2600); return wake(); } aim(W * (0.12 + 0.76 * k), H * (0.5 + 0.22 * Math.sin(k * 5))); requestAnimationFrame(pass); })(from); };
  const again = () => { if (touched || !c.isConnected) return; const b = c.getBoundingClientRect(); document.hidden || b.bottom < 80 || b.top > innerHeight - 80 ? setTimeout(again, 1000) : show(); };
  img.onload = () => { build(); if (!calm) setTimeout(show, 900); };
  img.src = themed(src);
  new ResizeObserver(build).observe(host);
  new MutationObserver(() => { if (img.src.endsWith(themed(src))) build(); else img.src = themed(src); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
