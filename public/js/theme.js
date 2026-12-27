// The light / dark switch, bigger text, and animations off. It runs before the page paints, and remembers the choice.
const root = document.documentElement, meta = document.querySelector("meta[name=theme-color]");
const read = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
const flag = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
const light = () => root.dataset.theme === "quartz"; // the light look is called "quartz" in the code
const comfort = () => { root.toggleAttribute("data-big", flag("big")); root.toggleAttribute("data-still", flag("still")); };
comfort();
addEventListener("comfort", comfort);
function set(t) {
  root.classList.add("flip"); // every colour changes at once instead of fading one by one
  root.dataset.theme = t; meta?.setAttribute("content", t === "quartz" ? "#ffffff" : "#0b0b11");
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
const label = (b) => { b.innerHTML = light() ? `${MOON}<span>Dark</span>` : `${SUN}<span>Light</span>`; b.title = `Switch to ${light() ? "dark" : "light"} mode`; b.setAttribute("aria-label", b.title); };
// Every page has the switch at its top right corner. The screens inside the guided demo follow the one above them.
const SPOTS = ".home-top,.ap-top,.top,.vault,.enq,.stu header,.stage section+section>header";
function place() {
  if (window.top !== window) return;
  for (const box of document.querySelectorAll(SPOTS)) {
    if (box.querySelector(":scope>.theme")) continue;
    const b = document.createElement("button"); b.type = "button"; b.className = "theme"; label(b);
    b.onclick = () => { const t = light() ? "night" : "quartz"; keep("theme", t); sweep(b, t); };
    if (box.matches(".home-top")) {
      const a = document.createElement("button"); a.type = "button"; a.className = "bigger"; a.textContent = "Aa"; a.title = "Bigger text"; a.setAttribute("aria-label", a.title);
      a.onclick = () => { keep("big", flag("big") ? "0" : "1"); comfort(); };
      box.append(a);
    }
    box.append(b);
  }
}
set(read() === "night" ? "night" : "quartz"); // light until somebody chooses
addEventListener("theme:pick", (e) => { keep("theme", e.detail); set(e.detail); });
addEventListener("storage", (e) => e.key === "theme" && set(e.newValue === "night" ? "night" : "quartz"));
document.addEventListener("DOMContentLoaded", () => { new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); place(); });
