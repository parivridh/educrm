// A row of pictures you can drag. They bend like glass under the pointer, more the faster you pull.
const PAD = 40, SLICES = 56;
// The export alarm is emerald and black in both themes, so it has one picture.
export const themed = (src) => (document.documentElement.dataset.theme === "quartz" || src.includes("alert") ? src : src.replace(".jpg", "-night.jpg"));
export function liquid(host, items) {
  host.innerHTML = `<div class="lq-row" tabindex="0" role="group" aria-label="What EduCRM does. Drag, or use the arrow keys.">${items.map(([, title, text]) => `<figure><canvas aria-hidden="true"></canvas><figcaption><b>${title}</b><span>${text}</span></figcaption></figure>`).join("")}</div>`;
  const row = host.firstElementChild;
  let x = 0, v = 0, grab = null, at = 0, frame = 0;
  const cards = [...row.children].map((fig, i) => { const c = fig.querySelector("canvas"), img = new Image(); const card = { c, g: c.getContext("2d"), img, w: 0, h: 0 }; img.onload = () => draw(card); card.src = items[i][0]; img.src = themed(card.src); return card; });
  // The pictures match the theme: brown ones on the light page, dark ones at night.
  new MutationObserver(() => cards.forEach((k) => { if (!k.img.src.endsWith(themed(k.src))) k.img.src = themed(k.src); })).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); for (const k of cards) { k.w = k.c.clientWidth; k.h = Math.round(k.w * 0.625); k.c.width = k.w * d; k.c.height = (k.h + PAD * 2) * d; k.c.style.height = k.h + PAD * 2 + "px"; k.g.setTransform(d, 0, 0, d, 0, 0); draw(k); } };
  function draw({ c, g, img, w, h }) {
    if (!img.width || !w) return;
    const left = c.getBoundingClientRect().left, bend = Math.max(-52, Math.min(52, v * 1.5)), mid = (at - left) / w;
    const shape = [];
    for (let i = 0; i <= SLICES; i++) {
      const u = i / SLICES, near = Math.exp(-((u - mid) ** 2) / 0.09), grow = 1 + Math.abs(bend) * near * 0.0042, wave = bend * 0.34 * Math.sin((u - mid) * 4.4) * near;
      shape.push([u * w, PAD + (h - h * grow) / 2 + wave, h * grow]);
    }
    g.clearRect(0, 0, w, h + PAD * 2); g.save(); g.beginPath();
    const R = 18, [, t0, h0] = shape[0], [, t1, h1] = shape[SLICES];
    g.moveTo(0, t0 + R); g.quadraticCurveTo(0, t0, R, t0);
    for (const [sx, top] of shape) if (sx > R && sx < w - R) g.lineTo(sx, top);
    g.lineTo(w - R, t1); g.quadraticCurveTo(w, t1, w, t1 + R); g.lineTo(w, t1 + h1 - R); g.quadraticCurveTo(w, t1 + h1, w - R, t1 + h1);
    for (let i = SLICES; i >= 0; i--) { const [sx, top, tall] = shape[i]; if (sx > R && sx < w - R) g.lineTo(sx, top + tall); }
    g.lineTo(R, t0 + h0); g.quadraticCurveTo(0, t0 + h0, 0, t0 + h0 - R); g.closePath(); g.clip();
    const cut = img.width / SLICES;
    for (let i = 0; i < SLICES; i++) { const [sx, top, tall] = shape[i], [, top2, tall2] = shape[i + 1]; g.drawImage(img, i * cut, 0, cut, img.height, sx, (top + top2) / 2, w / SLICES + 0.7, (tall + tall2) / 2); }
    if (Math.abs(bend) > 1) { const glass = g.createLinearGradient(mid * w - 90, 0, mid * w + 90, 0); const tint = document.documentElement.dataset.theme === "quartz" ? "211,169,130" : "185,168,255"; glass.addColorStop(0, `rgba(${tint},0)`); glass.addColorStop(0.5, `rgba(${tint},${Math.min(0.2, Math.abs(bend) / 200)})`); glass.addColorStop(1, `rgba(${tint},0)`); g.fillStyle = glass; g.fillRect(0, 0, w, h + PAD * 2); }
    g.restore();
  }
  const least = () => Math.min(0, host.clientWidth - row.offsetWidth - 2 * parseFloat(getComputedStyle(host).paddingLeft));
  function tick() {
    const min = least();
    if (!grab) { x += v; v *= 0.93; if (x > 0) { x *= 0.86; v *= 0.7; } if (x < min) { x += (min - x) * 0.14; v *= 0.7; } } else v *= 0.82;
    row.style.transform = `translate3d(${x}px,0,0)`; cards.forEach(draw);
    frame = grab || Math.abs(v) > 0.15 || x > 0.5 || x < min - 0.5 ? requestAnimationFrame(tick) : ((v = 0), cards.forEach(draw), 0);
  }
  const wake = () => (frame ||= requestAnimationFrame(tick));
  host.addEventListener("pointerdown", (e) => { grab = { from: e.clientX, x }; at = e.clientX; host.classList.add("down"); host.setPointerCapture(e.pointerId); wake(); });
  host.addEventListener("pointermove", (e) => { at = e.clientX; if (!grab) return; let nx = grab.x + e.clientX - grab.from; const min = least(); if (nx > 0) nx *= 0.35; if (nx < min) nx = min + (nx - min) * 0.35; v = nx - x; x = nx; wake(); });
  for (const end of ["pointerup", "pointercancel"]) host.addEventListener(end, () => { grab = null; host.classList.remove("down"); wake(); });
  row.addEventListener("keydown", (e) => { const way = { ArrowRight: -1, ArrowLeft: 1 }[e.key]; if (!way) return; e.preventDefault(); at = innerWidth / 2; v = way * 30; wake(); });
  new ResizeObserver(size).observe(host);
}
