// A pinned section that people scroll through at their own pace. The page really scrolls, so the scroll bar, touch
// and going back all work. Inside it the wheel is eased and has a speed limit, so a hard flick cannot jump over a
// slide. When the hand stops, the section settles on a whole slide instead of hanging between two.
import { $$ } from "./ui.js";

const RATE = 1.6; // slides a second, at the very most
const REACH = 1.1; // how many slides it may run on after the hand has stopped
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
const rest = (k) => { const x = cl((k - 0.1) / 0.8, 0, 1); return x * x * (3 - 2 * x); }; // each slide stands still for a moment

export function deck(host, pin, draw, stops) {
  const last = stops.length - 1, off = new AbortController();
  const step = matchMedia("(pointer:coarse)").matches ? innerHeight * 0.65 : 250; // pixels of scrolling for one slide
  host.style.height = `calc(100svh + ${last * step}px)`;
  const bar = document.createElement("div");
  bar.className = "dk-bar"; bar.setAttribute("aria-hidden", "true");
  bar.innerHTML = stops.map(() => "<i></i>").join("");
  pin.append(bar);
  const marks = $$("i", bar);

  const from = () => scrollY + host.getBoundingClientRect().top; // where the section starts on the page
  let shown = 0, held = null, target = null, pos = 0, way = 1, idle = 0, run = 0, then = 0, arrived = 0, put = null;
  const show = () => {
    const i = Math.min(last - 1, Math.floor(shown)), n = Math.round(shown);
    draw(held ? held.p : stops[i] + (stops[i + 1] - stops[i]) * rest(shown - i));
    marks.forEach((m, k) => m.classList.toggle("on", k <= n));
  };
  function frame(now) {
    run = 0;
    if (!host.isConnected) return off.abort();
    const dt = Math.min(0.05, (now - then) / 1000 || 0.016), a = from(), b = a + last * step; then = now;
    if (target !== null && put !== null && Math.abs(scrollY - put) > 4) target = null; // a menu button or the scroll bar moved the page: let it
    if (target !== null) {
      const inside = pos > a - 1 && pos < b + 1, limit = (inside ? RATE * step : 2600) * dt;
      pos += cl((target - pos) * (1 - Math.exp(-dt * 11)), -limit, limit);
      if (Math.abs(target - pos) < 0.6) pos = target;
      window.scrollTo({ top: pos, behavior: "instant" }); put = scrollY;
      if (pos === target && (pos === a || pos === b)) arrived = now;
      if (now > idle) { // the hand has stopped: finish the slide it was on, then rest
        const x = (pos - a) / step, whole = a + cl(way > 0 ? Math.ceil(x - 0.12) : Math.floor(x + 0.12), 0, last) * step;
        if (inside && Math.abs(pos - whole) > 1) target = whole; else if (pos === target) target = null;
      }
    }
    // The picture follows the page. After a jump it catches up at its own speed, unless nobody can see it.
    const x = cl((scrollY - a) / step, 0, last), seen = scrollY > a - innerHeight && scrollY < b + innerHeight;
    if (held && Math.abs(x - held.x) > 0.05) held = null;
    shown = seen ? shown + cl(x - shown, -RATE * 1.4 * dt, RATE * 1.4 * dt) : x;
    if (seen) show();
    if (target !== null || Math.abs(x - shown) > 0.001) go();
  }
  const go = () => { if (!run) { if (performance.now() - then > 100) then = performance.now(); run = requestAnimationFrame(frame); } };

  // A push of the wheel or a key. False means the page keeps it, because it is above or below this section.
  function push(d) {
    if (!host.isConnected) return off.abort(), false;
    if (document.querySelector("dialog[open]")) return false;
    const y = target === null ? scrollY : pos, a = from(), b = a + last * step, now = performance.now();
    const entering = d > 0 ? y < a - 1 && y + d > a : y > b + 1 && y + d < b, within = d > 0 ? y > a - 2 && y < b - 1 : y < b + 2 && y > a + 1;
    if (!entering && !within) {
      if (y > a - 2 && y < b + 2 && now - arrived < 260) return true; // a short breath on the last slide
      target = null; return false;
    }
    if (target === null) { target = pos = scrollY; put = null; }
    if (Math.sign(d) !== way) target = pos;
    way = Math.sign(d);
    target = entering ? (d > 0 ? a : b) : cl(cl(target + d, pos - REACH * step, pos + REACH * step), a, b);
    idle = now + 130; go();
    return true;
  }
  const on = (type, fn, opt = {}) => addEventListener(type, fn, { signal: off.signal, ...opt });
  on("wheel", (e) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (push(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1))) e.preventDefault();
  }, { passive: false });
  on("keydown", (e) => {
    const d = ["ArrowDown", "PageDown", " "].includes(e.key) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) ? -1 : 0;
    if (d && !e.target.closest?.("input,select,textarea,button,summary,a") && push(d * step * 0.9)) e.preventDefault();
  });
  on("scroll", go, { passive: true });
  // Touch and the scroll bar stop anywhere. They get the same tidy finish.
  on("scrollend", () => {
    const a = from(), x = (scrollY - a) / step;
    if (target !== null || x <= 0 || x >= last || Math.abs(x - Math.round(x)) < 0.02) return;
    pos = scrollY; put = null; target = a + Math.round(x) * step; way = Math.sign(target - pos); idle = 0; go();
  });
  on("resize", go);
  shown = cl((scrollY - from()) / step, 0, last); show();
  return {
    redraw: show,
    // A hand on the cost slider keeps its own number until the page is scrolled again.
    set: (p) => { held = { p, x: cl((scrollY - from()) / step, 0, last) }; show(); },
  };
}
