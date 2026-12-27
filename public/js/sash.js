// Side panels the person can drag wider or narrower, or almost shut, like the side bar of any desktop app.
// A page writes sash("ib") inside a panel. The listeners sit on the document, so a page can redraw in the middle of a drag.
export const PANELS = {
  nav: { el: ".nav", name: "menu", usual: 216, min: 176, max: 340, thin: 68, side: 1 },
  ib: { el: ".ib-list", name: "student list", usual: 284, min: 240, max: 560, thin: 68, side: 1 },
  cd: { el: ".cd>aside", name: "day panel", usual: 352, min: 280, max: 560, side: -1 },
  hm: { el: ".hm-side", name: "side panel", usual: 312, min: 270, max: 520, side: -1 },
};
export function fit(k, want) {
  const p = PANELS[k], w = want === null || want === "" ? NaN : Math.round(Number(want));
  if (!Number.isFinite(w)) return p.usual;
  return p.thin && w < (p.min + p.thin) / 2 ? p.thin : Math.min(p.max, Math.max(p.min, w));
}

// What a panel starts with. On a small laptop the menu begins as a slim strip, which leaves more room for the work.
export const first = (k, saved, screen) => fit(k, saved ?? (k === "nav" && screen > 880 && screen < 1150 ? PANELS.nav.thin : null));

const slot = (k) => (k === "nav" ? "w-side" : "w-" + k), read = (k) => { try { return localStorage.getItem(slot(k)); } catch { return null; } };
const width = {}, wide = {}; // now, and the last width that was not the thin strip
function set(k, want, keep = true) {
  const p = PANELS[k], root = document.documentElement, w = fit(k, want), was = width[k] === p.thin, thin = w === p.thin;
  width[k] = w; if (!thin) wide[k] = w;
  if (thin !== was) glide();
  root.style.setProperty("--w-" + k, w + "px"); root.toggleAttribute(`data-thin-${k}`, thin);
  document.querySelectorAll(`[data-sash=${k}]`).forEach((s) => s.setAttribute("aria-valuenow", w));
  document.querySelectorAll(`[data-fold=${k}]`).forEach((b) => b.setAttribute("aria-expanded", !thin));
  if (keep) try { localStorage.setItem(slot(k), w); } catch { /* private window */ }
}
// Opening and shutting slides. Following the hand does not, or the edge would lag behind it.
let gliding;
function glide() { const root = document.documentElement; root.dataset.gliding = ""; clearTimeout(gliding); gliding = setTimeout(() => delete root.dataset.gliding, 260); }
const fold = (k) => { glide(); set(k, width[k] === PANELS[k].thin ? wide[k] || PANELS[k].usual : PANELS[k].thin); };

export const sash = (k) => { const p = PANELS[k]; return `<div class="sash" data-sash="${k}" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width of the ${p.name}" aria-valuemin="${p.thin || p.min}" aria-valuemax="${p.max}" aria-valuenow="${width[k] ?? p.usual}" title="Drag to resize. Double-click to reset."></div>`; };
export const folded = (k) => width[k] === PANELS[k].thin;

export function sashes() {
  for (const k in PANELS) set(k, first(k, read(k), innerWidth), false);
  let drag;
  addEventListener("pointerdown", (e) => {
    const k = e.button === 0 && e.target.closest?.("[data-sash]")?.dataset.sash; if (!k) return;
    const el = document.querySelector(PANELS[k].el), box = el.getBoundingClientRect();
    e.preventDefault(); drag = { k, x: e.clientX, id: e.pointerId, w: box.width, zoom: box.width / el.offsetWidth || 1 };
    document.documentElement.dataset.dragging = k;
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!e.buttons) return stop(); // let go outside the window
    set(drag.k, (drag.w + (e.clientX - drag.x) * PANELS[drag.k].side) / drag.zoom, false);
  });
  const stop = () => { if (!drag) return; const { k } = drag; drag = null; delete document.documentElement.dataset.dragging; set(k, width[k]); };
  addEventListener("pointerup", stop); addEventListener("pointercancel", stop); addEventListener("blur", stop);
  addEventListener("dblclick", (e) => { const k = e.target.closest?.("[data-sash]")?.dataset.sash; if (k) { glide(); set(k, PANELS[k].usual); } });
  addEventListener("click", (e) => { const k = e.target.closest?.("[data-fold]")?.dataset.fold; if (k) fold(k); });
  addEventListener("keydown", (e) => {
    const k = e.target.closest?.("[data-sash]")?.dataset.sash; if (!k) return;
    const p = PANELS[k], way = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!way && !(e.key === "Enter" && p.thin)) return;
    e.preventDefault(); e.stopPropagation(); if (!way) return fold(k);
    const out = way * p.side > 0, thin = width[k] === p.thin;
    set(k, thin ? (out ? p.min : p.thin) : !out && p.thin && width[k] <= p.min ? p.thin : width[k] + (out ? 16 : -16));
  }, true);
}
