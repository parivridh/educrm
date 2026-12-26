// A slideshow inside the page. When a section reaches the screen the page stops there and the slides play by
// themselves. Scrolling does nothing until the last one has finished, so a hard flick cannot jump over it.
// Once it has played it never holds the page again.
import { $, calm } from "./ui.js";
let quiet = 0; // until this time, scrolling is a deliberate jump (a menu button or Skip), so nothing holds it
export const pass = () => (quiet = performance.now() + 1600);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

export function deck(host, pin, draw, stops, times, hold = 800) {
  const last = stops.length - 1, off = new AbortController();
  let i = 0, at = stops[0], done = false, playing = false, timer = 0, run = 0, was = host.getBoundingClientRect().top;
  const bar = document.createElement("div");
  bar.className = "dk-bar";
  bar.innerHTML = `<span class="dk-line"><i></i></span><button type="button" class="dk-skip">Skip</button>`;
  pin.append(bar);
  const label = () => ($(".dk-line i", bar).style.width = `${((i + 1) / (last + 1)) * 100}%`);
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
  const top = () => host.getBoundingClientRect().top;
  const park = () => { window.scrollTo({ top: scrollY + top(), behavior: "instant" }); was = 0; };
  const finish = () => { clearTimeout(timer); done = true; playing = false; };
  function show(n) {
    if (!host.isConnected) return;
    if (n > last) return finish();
    i = n; label(); move(stops[i], times(i));
    timer = setTimeout(() => show(n + 1), times(i) + hold);
  }
  function play() {
    if (playing || done) return;
    playing = true; park();
    timer = setTimeout(() => show(1), hold);
  }
  // One push of the wheel, a key or a finger. True means the slideshow keeps it.
  function push(dir, dist) {
    const t = top();
    if (done || performance.now() < quiet) return false;
    if (playing) return true;
    const arriving = dir > 0 ? t > -2 && t - dist <= innerHeight * 0.2 : t < -2 && t + dist >= 0;
    if (!arriving) return false;
    play(); return true;
  }
  const blocked = () => !host.isConnected ? (finish(), off.abort(), true) : !!document.querySelector("dialog[open]");
  const on = (type, fn, opt = {}) => addEventListener(type, fn, { signal: off.signal, ...opt });
  on("wheel", (e) => { if (!blocked() && !e.ctrlKey && e.deltaY && push(Math.sign(e.deltaY), Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1))) e.preventDefault(); }, { passive: false });
  on("keydown", (e) => {
    const dir = ["ArrowDown", "PageDown", "End", " "].includes(e.key) ? 1 : ["ArrowUp", "PageUp", "Home"].includes(e.key) ? -1 : 0;
    if (dir && !blocked() && !e.target.closest?.("input,select,textarea,button,summary,a") && push(dir, innerHeight)) e.preventDefault();
  });
  on("touchmove", (e) => { if (playing && !blocked()) e.preventDefault(); }, { passive: false });
  // The safety net: anything that scrolls across the section, or away while it plays, is brought back.
  on("scroll", () => {
    if (!host.isConnected) return blocked();
    const t = top();
    if (!done && performance.now() > quiet) {
      if (playing) { if (Math.abs(t) > 2) park(); return; }
      if ((was > 2 && t <= 2) || (was < -2 && t >= -2)) return play();
    }
    was = t;
  }, { passive: true });
  $(".dk-skip", bar).onclick = () => { finish(); i = last; label(); move(stops[last], 0); pass(); window.scrollTo({ top: scrollY + host.getBoundingClientRect().bottom, behavior: "smooth" }); };
  label(); draw(at);
  return {
    redraw: () => draw(at),
    // A hand on the cost slider takes over from the slideshow.
    set: (p) => { finish(); cancelAnimationFrame(run); at = p; draw(at); },
  };
}
