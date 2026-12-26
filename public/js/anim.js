// Motion with a job: show what is new, what moved, and what just got hidden.
import { $$, calm } from "./ui.js";
const OUT = "cubic-bezier(.2,.8,.2,1)";
const go = (el, frames, o) => (calm ? null : el.animate(frames, { easing: OUT, fill: "backwards", ...o }));

// Re-draws a list, then glides kept items to their new place and flags new ones.
export function flip(root, selector, render, first = false) {
  const before = new Map($$(selector, root).map((e) => [e.dataset.id, e.getBoundingClientRect()]));
  const tops = $$("#rows,.cards", root).map((e) => e.scrollTop);
  render();
  $$("#rows,.cards", root).forEach((e, i) => (e.scrollTop = tops[i] || 0));
  if (calm) return;
  $$(selector, root).forEach((e, i) => {
    const b = before.get(e.dataset.id), n = e.getBoundingClientRect();
    if (first || !before.size) { if (i < 40) go(e, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: Math.min(i, 10) * 24 }); }
    else if (!b) { go(e, [{ opacity: 0, transform: "translateX(-40px)", boxShadow: "inset 0 0 0 2px #2fe0cf, 0 0 40px #2fe0cf" }, { opacity: 1, transform: "none", boxShadow: "inset 0 0 0 2px #2fe0cf, 0 0 40px #2fe0cf", offset: 0.35 }, { boxShadow: "inset 0 0 0 0 transparent, 0 0 0 transparent" }], { duration: 1700 }); }
    else if (Math.abs(b.x - n.x) + Math.abs(b.y - n.y) > 2) { e.style.zIndex = 2; go(e, [{ transform: `translate(${b.x - n.x}px,${b.y - n.y}px)` }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.77,0,.175,1)" }).onfinish = () => (e.style.zIndex = ""); }
  });
}
export const enter = (els, { y = 14, step = 35, duration = 260 } = {}) => els.forEach((e, i) => go(e, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: "none" }], { duration, delay: Math.min(i, 12) * step }));
export const grow = (els) => els.forEach((e, i) => go(e, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 800, delay: i * 55 }));

const last = {};
export function countTo(el, key, to) {
  const from = last[key] ?? 0; last[key] = to;
  if (calm || from === to) return;
  const t0 = performance.now(), dur = 700;
  (function f(t) { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(from + (to - from) * (1 - (1 - p) ** 3)); if (p < 1 && el.isConnected) requestAnimationFrame(f); else el.textContent = to; })(t0);
}

// A shutter closing over a number. It never shows a digit that is not there for good, so nobody can think one slipped out.
export const shutter = (el) => el && go(el, [{ clipPath: "inset(-4px 100% -4px 0)", color: "#a9fff4", textShadow: "0 0 14px #2fe0cf" }, { clipPath: "inset(-4px -4px -4px 0)", color: "#a9fff4", textShadow: "0 0 14px #2fe0cf", offset: 0.6 }, { clipPath: "inset(-4px -4px -4px 0)" }], { duration: 620 });

// New text is uncovered from left to right.
export const wipe = (el) => el && go(el, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 520 });

// For the home page only: made-up digits settle into the mask, to explain the idea.
export function mask(el, delay = 0) {
  if (calm || !el) return;
  const end = el.textContent, chars = [...end]; let n = 0;
  const show = () => (el.textContent = chars.map((c, i) => (c === " " || i < n ? c : /[•\d]/.test(c) ? (Math.random() * 10) | 0 : c)).join(""));
  show();
  setTimeout(() => { const t = setInterval(() => { n += 0.55; if (n >= chars.length || !el.isConnected) { clearInterval(t); el.textContent = end; } else show(); }, 28); }, delay);
}

// The theft: every word on screen turns to dots before the doors slam.
export function dissolve(root) {
  if (calm || !root) return Promise.resolve();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (w.nextNode() && nodes.length < 400) if (w.currentNode.data.trim()) nodes.push(w.currentNode);
  const t0 = performance.now();
  return new Promise((ok) => (function f(t) {
    const p = Math.min(1, (t - t0) / 420);
    for (const n of nodes) n.data = n.data.replace(/[^\s•]/g, (c) => (Math.random() < 0.05 + p * 0.5 ? "•" : c));
    p < 1 ? requestAnimationFrame(f) : ok();
  })(t0));
}
