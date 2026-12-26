// A slideshow inside the page. When a section fills the screen the page stops there, each turn of the wheel shows
// the next slide, and after the last one the page carries on. A hard flick cannot jump over it, because a scroll
// that crosses the section is brought back to it. Once every slide has been seen it never holds the page again.
import { $, calm } from "./ui.js";
let quiet = 0; // until this time, scrolling is a deliberate jump (a menu button or Skip), so nothing holds it
export const pass = () => (quiet = performance.now() + 1600);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

export function deck(host, pin, draw, stops, times) {
  const last = stops.length - 1, off = new AbortController();
  let i = 0, at = stops[0], done = false, free = 0, stepped = 0, lastWheel = 0, run = 0, was = host.getBoundingClientRect().top, touch = null;
  const bar = document.createElement("div");
  bar.className = "dk-bar";
  bar.innerHTML = `<button type="button" class="dk-prev" aria-label="Previous slide">‹</button><span class="dk-n"></span><button type="button" class="dk-next" aria-label="Next slide">›</button><span class="dk-line"><i></i></span><button type="button" class="dk-skip">Skip</button>`;
  pin.append(bar);
  const label = () => {
    $(".dk-n", bar).textContent = `${i + 1} / ${last + 1}`;
    $(".dk-line i", bar).style.width = `${((i + 1) / (last + 1)) * 100}%`;
    $(".dk-prev", bar).disabled = i === 0; $(".dk-next", bar).disabled = i === last;
  };
  function move(to, ms) {
    cancelAnimationFrame(run);
    const from = at, began = performance.now();
    const step = (now) => {
      const k = ms && !calm ? Math.min(1, Math.max(0, (now - began) / ms)) : 1;
      at = from + (to - from) * ease(k); draw(at);
      if (k < 1) run = requestAnimationFrame(step);
    };
    step(began);
  }
  function go(n) {
    const k = Math.max(0, Math.min(last, n)), ms = times(Math.max(k, i));
    i = k; if (i === last) done = true;
    label(); move(stops[i], ms);
    stepped = performance.now(); free = stepped + Math.max(650, ms * 0.85); // long enough to see the slide before the next one
  }
  const top = () => host.getBoundingClientRect().top;
  const park = () => { window.scrollTo({ top: scrollY + top(), behavior: "instant" }); was = 0; free = performance.now() + 700; };
  // One push of the wheel, a key or a finger. True means the slideshow keeps it.
  function push(dir, dist, fresh = true) {
    const t = top();
    if (done || performance.now() < quiet) return false;
    if ((dir > 0 && t > 2 && t - dist <= 0) || (dir < 0 && t < -2 && t + dist >= 0)) { park(); return true; }
    if (Math.abs(t) > 2) return false;
    if (performance.now() < free || (!fresh && performance.now() - stepped < 1600)) return true;
    if (i + dir < 0 || i + dir > last) return false;
    go(i + dir); return true;
  }
  const blocked = () => !host.isConnected ? (off.abort(), true) : !!document.querySelector("dialog[open]");
  const on = (type, fn, opt = {}) => addEventListener(type, fn, { signal: off.signal, ...opt });
  on("wheel", (e) => {
    const fresh = performance.now() - lastWheel > 140; lastWheel = performance.now(); // one flick is one slide
    if (!blocked() && !e.ctrlKey && e.deltaY && push(Math.sign(e.deltaY), Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1), fresh)) e.preventDefault();
  }, { passive: false });
  on("keydown", (e) => {
    const dir = ["ArrowDown", "PageDown", " "].includes(e.key) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) ? -1 : 0;
    if (dir && !blocked() && !e.target.closest?.("input,select,textarea,button,summary,a") && push(dir, innerHeight)) e.preventDefault();
  });
  on("touchstart", (e) => (touch = { y: e.touches[0].clientY, used: false }), { passive: true });
  on("touchmove", (e) => {
    if (!touch || done || blocked() || Math.abs(top()) > 2) return;
    const d = touch.y - e.touches[0].clientY, dir = Math.sign(d);
    if (!dir || i + dir < 0 || i + dir > last) return;
    e.preventDefault();
    if (!touch.used && Math.abs(d) > 30) { touch.used = true; push(dir, Math.abs(d)); }
  }, { passive: false });
  // The safety net: anything that scrolls across the section anyway is brought back to it.
  on("scroll", () => {
    if (!host.isConnected) return off.abort();
    const t = top();
    if (!done && performance.now() > quiet && ((was > 2 && t <= 2) || (was < -2 && t >= -2))) return park();
    was = t;
  }, { passive: true });
  $(".dk-prev", bar).onclick = () => go(i - 1);
  $(".dk-next", bar).onclick = () => go(i + 1);
  $(".dk-skip", bar).onclick = () => { done = true; pass(); window.scrollTo({ top: scrollY + host.getBoundingClientRect().bottom, behavior: "smooth" }); };
  label(); draw(at);
  return {
    redraw: () => draw(at),
    set: (p) => { cancelAnimationFrame(run); at = p; draw(at); i = stops.reduce((b, s, n) => (Math.abs(s - p) < Math.abs(stops[b] - p) ? n : b), 0); label(); },
  };
}
