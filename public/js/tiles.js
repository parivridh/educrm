// The wall of square tiles beside the sign-in form. Now and then one turns over to show a student's initials, then a lock.
// When someone gets in, the tiles close over the page and open again on the app, so nobody looks at an empty screen.
import { calm } from "./ui.js";
const SIZE = 64, CLEAR = 262; // px: one tile, and the space on each side of the middle that is kept free for the form
const NAMES = "MR AD SR PR AN RN TJ KP IA DS NF VG ZA OM DN LS".split(" "), LOCK = "M5.5 10.5h13v9.500h-13zM8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500";
const clamp = (v) => Math.min(1, Math.max(0, v)), out = (t) => 1 - (1 - clamp(t)) ** 3, both = (t) => { const c = clamp(t); return c < 0.5 ? 4 * c ** 3 : 1 - (-2 * c + 2) ** 3 / 2; };
const noise = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }; // the same wall every time

export function tiles(canvas) {
  const g = canvas.getContext("2d"), lock = new Path2D(LOCK);
  let W = 0, H = 0, wall = [], live = [], next = 0, raf = 0, mx = -999, my = -999, turn = 0, sweep = null, colours = [], day = true;
  const paint = () => { const s = getComputedStyle(document.documentElement); colours = [0, 1, 2, 3, 4].map((i) => s.getPropertyValue("--s" + i).trim()); day = document.documentElement.dataset.theme === "quartz"; if (calm) draw(0); };
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; wall = []; live = [];
    canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    const room = W / 2 - CLEAR; // each wall starts at its own edge of the window, so both sides match
    for (let c = 0; c * SIZE < room; c++) for (let r = 0; r * SIZE < H; r++) for (const right of [0, 1])
      wall.push({ x: right ? W - (c + 1) * SIZE : c * SIZE, y: r * SIZE, near: 1 - (c * SIZE) / room, free: r * SIZE + SIZE < H - 52 && !(right && !r && !c), shade: 0.35 + 0.65 * noise(c + right * 40, r), lift: 0 });
    if (calm) draw(0);
  }
  // A quiet tile: a soft slope of light from its top left corner, like pressed paper.
  function quiet(t) {
    const ink = day ? "24,26,72" : "214,216,255", a = t.near * t.shade * (day ? 0.105 : 0.085) + t.lift * 0.1, slope = g.createLinearGradient(t.x, t.y, t.x + SIZE, t.y + SIZE);
    slope.addColorStop(0, `rgba(${ink},${a})`); slope.addColorStop(1, `rgba(${ink},${a * 0.12})`);
    g.fillStyle = slope; g.fillRect(t.x, t.y, SIZE - 1, SIZE - 1);
  }
  // A tile that is turning over: initials first, then a lock, then blank again.
  function turning(t, now) {
    const age = now - t.at, one = both(age / 560), two = both((age - 2300) / 460), three = both((age - 3700) / 560), n = one + two + three;
    if (n >= 3) { live.splice(live.indexOf(t), 1); return quiet(t); }
    const face = Math.floor(n + 0.5), wide = Math.abs(Math.cos(Math.PI * n)); // 0 blank, 1 initials, 2 lock, 3 blank
    if (face === 0 || face === 3) { g.save(); g.translate(t.x + SIZE / 2, 0); g.scale(wide, 1); g.translate(-t.x - SIZE / 2, 0); quiet(t); return g.restore(); }
    g.save(); g.translate(t.x + SIZE / 2, t.y + SIZE / 2); g.scale(wide, 1);
    g.globalAlpha = 0.35 + 0.65 * t.near; g.fillStyle = colours[t.colour]; g.fillRect(-SIZE / 2 + 4, -SIZE / 2 + 4, SIZE - 9, SIZE - 9);
    g.fillStyle = g.strokeStyle = day ? "#fff" : "#0b0b11";
    if (face === 1) { g.font = "650 19px UI, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t.name, -0.5, 1); }
    else { g.translate(-13, -13); g.scale(1.05, 1.05); g.lineWidth = 1.9; g.lineJoin = "round"; g.stroke(lock); }
    g.restore();
  }
  // The tiles that close over the whole page, from the middle outwards, and later open the same way.
  function cover(now) {
    const far = Math.hypot(W, H) / 2, t = now - sweep.at;
    for (let r = 0, y = 0; y < H; r++, y += SIZE) for (let c = 0, x = 0; x < W; c++, x += SIZE) {
      const wait = (Math.hypot(x + SIZE / 2 - W / 2, y + SIZE / 2 - H / 2) / far) * 300, k = out((t - wait) / 260), s = (sweep.opening ? 1 - k : k) * (SIZE + 1); if (s <= 0) continue;
      const pick = noise(c, r + 7); g.fillStyle = pick < 0.16 ? colours[Math.floor(pick * 31.2)] : day ? ["#241f6b", "#2b2580", "#332c94"][Math.floor(pick * 2.99)] : ["#11111a", "#171725", "#1d1b33"][Math.floor(pick * 2.99)];
      g.fillRect(x + (SIZE - s) / 2, y + (SIZE - s) / 2, s, s);
    }
    if (t > 580 && !sweep.done) { sweep.done = true; sweep.ok(); }
  }
  function draw(now) {
    g.clearRect(0, 0, W, H);
    if (!sweep?.opening) {
      if (!calm && now > next && live.length < Math.ceil(wall.length / 14)) {
        next = now + 420 + Math.random() * 500; const free = wall.filter((t) => t.free && t.near > 0.3 && !live.includes(t) && !live.some((o) => Math.hypot(o.x - t.x, o.y - t.y) < SIZE * 1.5)), t = free[Math.floor(Math.random() * free.length)];
        if (t) { Object.assign(t, { at: now, colour: turn % 5, name: NAMES[turn++ % NAMES.length] }); live.push(t); }
      }
      for (const t of wall) { const want = Math.max(0, 1 - Math.hypot(t.x + SIZE / 2 - mx, t.y + SIZE / 2 - my) / 150); t.lift += (want - t.lift) * 0.14; live.includes(t) ? turning(t, now) : quiet(t); }
    }
    if (sweep) cover(now);
  }
  const loop = (now) => { if (!canvas.isConnected) return stop(); draw(now); raf = requestAnimationFrame(loop); };
  const move = (e) => { mx = e.clientX; my = e.clientY; }, away = () => (mx = my = -999), start = (opening) => new Promise((ok) => { sweep = { at: performance.now(), opening, ok }; setTimeout(ok, 1200); }); // the time limit is for a tab nobody is looking at, where nothing is drawn
  const stop = () => { cancelAnimationFrame(raf); removeEventListener("resize", size); removeEventListener("themed", paint); removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", away); };
  paint(); size(); addEventListener("resize", size); addEventListener("themed", paint);
  if (!calm) { addEventListener("pointermove", move, { passive: true }); document.documentElement.addEventListener("pointerleave", away); raf = requestAnimationFrame(loop); }
  return { close: () => (calm ? null : start(false)), open: () => (calm ? null : start(true)) };
}
