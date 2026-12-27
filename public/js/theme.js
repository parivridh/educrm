// The light / dark / blossom switch, bigger text, and animations off. It runs before the page paints, and remembers the choice.
const root = document.documentElement, meta = document.querySelector("meta[name=theme-color]");
const read = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
const flag = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
const LOOKS = ["quartz", "night", "blossom"], NAMES = { quartz: "Light", night: "Dark", blossom: "Blossom" }, BAR = { quartz: "#ffffff", night: "#0b0b11", blossom: "#1d0f38" }; // the light look is called "quartz" in the code
const after = () => LOOKS[(LOOKS.indexOf(root.dataset.theme) + 1) % 3], known = (t) => (LOOKS.includes(t) ? t : "quartz");
const comfort = () => { root.toggleAttribute("data-big", flag("big")); root.toggleAttribute("data-still", flag("still")); };
comfort();
addEventListener("comfort", comfort);
function set(t) {
  root.classList.add("flip"); // every colour changes at once instead of fading one by one
  root.dataset.theme = t; meta?.setAttribute("content", BAR[t]);
  for (const b of document.querySelectorAll(".theme")) label(b);
  dispatchEvent(new Event("themed"));
  void root.offsetWidth; requestAnimationFrame(() => root.classList.remove("flip"));
}
// The new look opens as a circle from the switch. Where the browser cannot do that, it simply changes.
function sweep(from, t) {
  if (!document.startViewTransition || flag("still") || matchMedia("(prefers-reduced-motion: reduce)").matches) return set(t);
  const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add("sweep"); const v = document.startViewTransition(() => set(t));
  v.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 520, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  v.finished.finally(() => root.classList.remove("sweep"));
}
const draw = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SUN = draw('<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M18.4 5.6l-1.1 1.1M6.7 17.3l-1.1 1.1"/>'), MOON = draw('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>');
const FLOWER = draw('<path d="M12 11.500c-2.600-2-3-6.500 0-8 3 1.500 2.600 6 0 8zM12 11.500c1.200-3 5.300-4.700 7.700-2.300-.6 3.300-4.800 4-7.700 2.300zM12 11.500c3.200.2 6.200 3.500 4.700 6.500-3.300.5-5.200-3.300-4.700-6.500zM12 11.500c.7 3.200-1.400 7.100-4.700 6.500-1.500-3 1.500-6.300 4.700-6.500zM12 11.500c-2.900 1.700-7.100 1-7.700-2.300 2.400-2.400 6.500-.7 7.700 2.300z"/>'), ART = { quartz: SUN, night: MOON, blossom: FLOWER };
const label = (b) => { const to = after(); b.innerHTML = `${ART[to]}<span>${NAMES[to]}</span>`; b.title = `Switch to ${NAMES[to]}`; b.setAttribute("aria-label", b.title); };
// Every page has the switch at its top right corner. The screens inside the guided demo follow the one above them.
const SPOTS = ".home-top,.ap-top,.top,.vault,.enq,.stu header,.stage section+section>header";
function place() {
  if (window.top !== window) return;
  for (const box of document.querySelectorAll(SPOTS)) {
    if (box.querySelector(":scope>.theme")) continue;
    const b = document.createElement("button"); b.type = "button"; b.className = "theme"; label(b);
    b.onclick = () => { const t = after(); keep("theme", t); sweep(b, t); };
    if (box.matches(".home-top")) {
      const a = document.createElement("button"); a.type = "button"; a.className = "bigger"; a.textContent = "Aa"; a.title = "Bigger text"; a.setAttribute("aria-label", a.title);
      a.onclick = () => { keep("big", flag("big") ? "0" : "1"); comfort(); };
      box.append(a);
    }
    box.append(b);
  }
}
set(known(read())); // light until somebody chooses
addEventListener("theme:pick", (e) => { keep("theme", e.detail); set(e.detail); });
addEventListener("storage", (e) => e.key === "theme" && set(known(e.newValue)));
document.addEventListener("DOMContentLoaded", () => { new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); place(); });
