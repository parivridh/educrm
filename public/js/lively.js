// The feel of the whole office in one place: how pages, windows, cards and faces move. Nothing here changes any data.
import { $, $$, calm, icon, esc } from "./ui.js";
export const OUT = "cubic-bezier(.23,1,.32,1)", SPRING = "linear(0,.42 9%,.86 20%,1.06 31%,1.08 38%,1.02 52%,.99 66%,1)";
export const still = () => calm || "still" in document.documentElement.dataset;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mouse = matchMedia("(hover:hover) and (pointer:fine)");

// A page arrives from the side its place in the menu is on.
export function turn(el, way) {
  if (still() || !el) return;
  el.animate([{ opacity: 0, transform: `translate(${way * 14}px,6px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: OUT });
}
// The mark behind the chosen page glides to the next one.
export function glideTo(nav, from) {
  const to = $("[aria-current=page]", nav); if (still() || !to || !from || from === to) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), z = to.offsetHeight / b.height || 1; if (!a.height) return;
  to.animate([{ transform: `translate(${(a.left - b.left) * z}px,${(a.top - b.top) * z}px)` }, { transform: "none" }], { duration: 280, easing: OUT, pseudoElement: "::before" });
}

// Cards that lean towards the pointer. Only for a mouse, and only the card under it.
export function lean(root, selector, most = 7) {
  if (root.dataset.lean) return; root.dataset.lean = 1; let on = null;
  const off = () => { if (on) { on.style.removeProperty("--rx"); on.style.removeProperty("--ry"); on = null; } };
  root.addEventListener("pointermove", (e) => {
    if (still() || !mouse.matches || e.pointerType !== "mouse" || e.buttons) return off();
    const c = e.target.closest?.(selector); if (c !== on) off(); if (!c) return; on = c;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty("--rx", `${((0.5 - y) * most).toFixed(2)}deg`); c.style.setProperty("--ry", `${((x - 0.5) * most * 1.3).toFixed(2)}deg`); c.style.setProperty("--gx", `${(x * 100).toFixed(0)}%`); c.style.setProperty("--gy", `${(y * 100).toFixed(0)}%`);
  });
  root.addEventListener("pointerleave", off);
}

// ---------- picking a card up ----------
// It leaves the column, hangs from the hand and swings with it. `drop(id, place)` is called with the column under it.
export function carry(root, { card, place, drop }) {
  if (root.dataset.carry) return; root.dataset.carry = 1;
  root.addEventListener("pointerdown", (e) => {
    const c = e.target.closest(card); if (!c || e.button || e.pointerType !== "mouse") return;
    const x0 = e.clientX, y0 = e.clientY; let ghost = null, over = null, x = x0, y = y0, vx = 0, tiltNow = 0, frame = 0, box;
    const start = () => {
      box = c.getBoundingClientRect(); const z = c.offsetWidth / box.width || 1;
      ghost = document.createElement("div"); ghost.className = "app carry1"; ghost.style.cssText = `width:${box.width}px;height:${box.height}px;left:${box.left}px;top:${box.top}px`;
      const twin = c.cloneNode(true); twin.style.cssText = `width:${c.offsetWidth}px;zoom:${1 / z};--c:${getComputedStyle(c).getPropertyValue("--c")}`; ghost.append(twin); ghost.inert = true; document.body.append(ghost);
      c.classList.add("away"); document.documentElement.dataset.carrying = ""; tick();
    };
    const tick = () => {
      if (!ghost) return; tiltNow += (clamp(vx * 0.9, -14, 14) - tiltNow) * 0.16; vx *= 0.86;
      ghost.style.transform = `translate(${x - x0}px,${y - y0}px) rotate(${still() ? 0 : tiltNow.toFixed(2)}deg) scale(1.04)`;
      const col = over && $(".pl-cards", over), r = col?.getBoundingClientRect(); if (r) { if (y > r.bottom - 46) col.scrollTop += 9; if (y < r.top + 46) col.scrollTop -= 9; }
      const wide = root.querySelector(".pl-wide"), w = wide?.getBoundingClientRect(); if (w) { if (x > w.right - 50) wide.scrollLeft += 10; if (x < w.left + 50) wide.scrollLeft -= 10; }
      frame = requestAnimationFrame(tick);
    };
    const move = (m) => {
      if (!ghost) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < 7) return; start(); }
      vx = vx * 0.5 + (m.clientX - x) * 0.5; x = m.clientX; y = m.clientY; m.preventDefault();
      const next = document.elementFromPoint(x, y)?.closest(place) || null; if (next !== over) { over?.classList.remove("over"); over = next; over?.classList.add("over"); }
    };
    const end = (u) => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); removeEventListener("keydown", esc1, true); if (!ghost) return;
      addEventListener("click", (k) => { k.stopPropagation(); k.preventDefault(); }, { capture: true, once: true });
      cancelAnimationFrame(frame); over?.classList.remove("over"); delete document.documentElement.dataset.carrying;
      const g = ghost, home = !over || u.type !== "pointerup" || over.contains(c); ghost = null;
      const leave = () => { g.remove(); c.classList.remove("away"); };
      if (home) { if (still()) return leave(); g.animate([{ transform: g.style.transform }, { transform: "none" }], { duration: 260, easing: OUT }).onfinish = leave; return; }
      const at = g.getBoundingClientRect(); leave(); drop(c.dataset.id, over.dataset.col, at);
    };
    const esc1 = (k) => { if (k.key === "Escape" && ghost) { k.stopPropagation(); end({ type: "cancel" }); } };
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end); addEventListener("keydown", esc1, true);
  });
}
// The card in its new column: it settles from where it was let go, and a ring of light runs out of it.
export function settle(c, from) {
  if (!c || still()) return; c.scrollIntoView({ block: "nearest" }); const r = c.getBoundingClientRect(), z = c.offsetWidth / r.width || 1;
  if (from) c.animate([{ transform: `translate(${(from.left - r.left) * z}px,${(from.top - r.top) * z}px) scale(1.04)`, zIndex: 5 }, { transform: "none", zIndex: 5 }], { duration: 520, easing: SPRING });
  const ring = document.createElement("i"); ring.className = "ring1"; ring.setAttribute("aria-hidden", "true"); c.append(ring); setTimeout(() => ring.remove(), 1300);
}
// A spark that runs from one place to another: a student moving on, a rule doing its work.
export function spark(from, to, colour) {
  if (!from || !to || still()) return; const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = b.left + b.width / 2, y2 = b.top + b.height / 2, up = Math.min(y1, y2) - 60;
  for (let i = 0; i < 9; i++) {
    const s = document.createElement("i"); s.className = "spark1"; s.style.background = colour; s.style.opacity = 0; document.body.append(s);
    const pts = Array.from({ length: 13 }, (_, k) => { const t = k / 12, q = 1 - t; return { transform: `translate(${q * q * x1 + 2 * q * t * ((x1 + x2) / 2) + t * t * x2}px,${q * q * y1 + 2 * q * t * up + t * t * y2}px) scale(${1.1 - i * 0.09})`, opacity: t < 0.04 || t > 0.97 ? 0 : 1 - i * 0.09 }; });
    s.animate(pts, { duration: 620, delay: i * 26, easing: "cubic-bezier(.5,0,.3,1)", fill: "backwards" }).onfinish = () => s.remove();
  }
}

// ---------- a small menu at the pointer ----------
export function menuAt(x, y, items, title = "") {
  $(".menu1")?.remove(); const back = document.activeElement, m = document.createElement("div"); m.className = "menu1"; m.setAttribute("role", "menu"); m.setAttribute("aria-label", title);
  m.innerHTML = `${title ? `<p>${esc(title)}</p>` : ""}${items.map((i, n) => (i ? `<button type="button" role="menuitem" data-n="${n}" class="${i[3] || ""}">${icon(i[0])}<span>${esc(i[1])}</span></button>` : "<hr>")).join("")}`;
  document.body.append(m); const r = m.getBoundingClientRect(), left = Math.min(x, innerWidth - r.width - 10), top = y + r.height > innerHeight - 10 ? Math.max(10, y - r.height) : y; m.style.left = left + "px"; m.style.top = top + "px"; m.style.transformOrigin = `${x - left}px ${y - top}px`;
  const close = () => { m.remove(); removeEventListener("pointerdown", out, true); removeEventListener("resize", close); removeEventListener("wheel", close); }, out = (e) => { if (!m.contains(e.target)) close(); };
  m.onclick = (e) => { const b = e.target.closest("[data-n]"); if (b) { close(); items[b.dataset.n][2](); } };
  m.onkeydown = (e) => { const all = $$("button", m), at = all.indexOf(document.activeElement); if (e.key === "Escape") { e.stopPropagation(); close(); back?.focus?.(); } if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); all[(at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length].focus(); } if (e.key === "Tab") close(); };
  addEventListener("pointerdown", out, true); addEventListener("resize", close); addEventListener("wheel", close, { passive: true }); $("button", m)?.focus({ preventScroll: true });
}

// ---------- faces ----------
// The face somebody pressed flies to the top of that student's page, so the eye never loses who it was.
let pressed = null;
addEventListener("click", (e) => { const box = e.target.closest?.("[data-open],.ib-row,.do,tr,[data-id]"), av = box && $(".av", box); pressed = av ? { rect: av.getBoundingClientRect(), text: av.textContent, t: performance.now() } : null; }, true);
export function arrive(av) {
  const p = pressed; pressed = null; if (!av || !p || still() || performance.now() - p.t > 1200 || p.text !== av.textContent) return;
  const r = av.getBoundingClientRect(), z = av.offsetWidth / r.width || 1;
  av.animate([{ transform: `translate(${(p.rect.left - r.left) * z}px,${(p.rect.top - r.top) * z}px) scale(${p.rect.width / r.width})` }, { transform: "none" }], { duration: 380, easing: OUT });
}

// ---------- the right thing happened ----------
// A rubber stamp comes down on what was just checked.
export function stamp(on, words) {
  if (!on) return Promise.resolve(); const s = document.createElement("div"); s.className = "stamp1"; s.setAttribute("aria-hidden", "true"); s.innerHTML = `<b>${esc(words)}</b>`; on.append(s);
  if (still()) return new Promise((ok) => setTimeout(ok, 500));
  s.animate([{ opacity: 0, transform: "rotate(-26deg) scale(2.6)" }, { opacity: 1, transform: "rotate(-9deg) scale(.94)", offset: 0.55 }, { opacity: 1, transform: "rotate(-11deg) scale(1)" }], { duration: 380, easing: "cubic-bezier(.5,0,.2,1)" });
  on.animate([{ transform: "none" }, { transform: "translateY(3px) rotate(.3deg)", offset: 0.55 }, { transform: "none" }], { duration: 420, delay: 130 });
  return new Promise((ok) => setTimeout(ok, 850));
}
// Small drawings for a page with nothing on it: everything done, and a letter waiting for a reader.
export const DONE = `<svg class="dr1" viewBox="0 0 96 96" aria-hidden="true"><g class="rays">${Array.from({ length: 12 }, (_, i) => `<path d="M48 9v7" transform="rotate(${i * 30} 48 48)" style="animation-delay:${0.45 + i * 0.03}s"/>`).join("")}</g><circle cx="48" cy="48" r="25" pathLength="1"/><path class="tick" d="M37 49l8 8 15-17" pathLength="1"/></svg>`;
export const LETTER = `<svg class="dr1 let" viewBox="0 0 96 96" aria-hidden="true"><g class="sheet"><rect x="29" y="26" width="38" height="34" rx="4"/><path d="M36 35h24M36 42h17"/></g><path class="body" d="M20 46l28 18 28-18v26a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5z"/></svg>`;
// Numbers roll up to what they are the first time a page is opened. "48 min" keeps its words.
export function roll(els) {
  if (still()) return; els.forEach((el) => { const text = el.textContent, m = text.match(/^(\D{0,2})(\d{1,6})(\D.*)?$/s); if (!m || !+m[2]) return; const to = +m[2], t0 = performance.now(); (function f(t) { const p = clamp((t - t0) / 750, 0, 1); if (!el.isConnected) return; el.textContent = p < 1 ? (m[1] || "") + Math.round(to * (1 - (1 - p) ** 4)) + (m[3] || "") : text; if (p < 1) requestAnimationFrame(f); })(t0); setTimeout(() => (el.textContent = text), 900); });
}
