export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || (() => { try { return localStorage.getItem("still") === "1"; } catch { return false; } })();

const P = {
  whatsapp: '<path d="M4 20l1.2-4A8 8 0 1 1 8 18.8L4 20z"/><path d="M9 9.2c0 3 2.8 5.8 5.8 5.8l1.2-1.4-2-1.2-1 .8c-1-.5-1.7-1.2-2.2-2.200l.8-1-1.2-2L9 9.200z"/>',
  sms: '<path d="M4 5h16v11H11l-4 4v-4H4z"/><path d="M8 10.500h.01M12 10.500h.01M16 10.500h.01"/>',
  email: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="M4 7l8 6 8-6"/>',
  call: '<path d="M5 4h4l1.5 4.5-2 1.500a11 11 0 0 0 5.5 5.500l1.5-2L20 15v4a1.5 1.5 0 0 1-1.5 1.500A15 15 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z"/>',
  chat: '<circle cx="12" cy="12" r="8.5"/><path d="M8 11h8M8 14h5"/>',
  video: '<rect x="3" y="6.5" width="12" height="11" rx="1.5"/><path d="M15 11l6-3.500v9L15 13z"/>',
  walkin: '<circle cx="13" cy="4.8" r="1.8"/><path d="M9 20l2.5-5.500L10 11l3-3 3 3.500h2.500M14.5 20l-1-4.5-2-2.500M10 8.500L7 10.500V13"/>',
  form: '<path d="M6 3.500h12v17H6z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  note: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  system: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  hub: '<circle cx="12" cy="12" r="3.200"/><path d="M12 8.800V4.500M12 19.500v-4.300M8.800 12H4.500M19.500 12h-4.300M9.700 9.700L6.700 6.700M14.300 14.300l3 3M14.300 9.700l3-3M9.700 14.300l-3 3"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.5"/>',
  undo: '<path d="M4 4v6h6M4.600 10a8 8 0 1 1-.300 5"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.010M4.500 12h.010M4.500 18h.010"/>', star: '<path d="M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.800z"/>', back: '<path d="M15 5l-7 7 7 7"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', search: '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.500L20 20"/>',
  home: '<path d="M4 11l8-7 8 7v8.500a1 1 0 0 1-1 1h-4.500V15h-5v5.500H5a1 1 0 0 1-1-1z"/>',
  inbox: '<path d="M4 13l2.500-8h11L20 13v6H4z"/><path d="M4 13h4.500l1 2.500h5l1-2.500H20"/>',
  people: '<circle cx="9" cy="8" r="3.500"/><path d="M3 19.500c.5-3.500 2.800-5.500 6-5.500s5.500 2 6 5.500M15.500 5a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2 .7 3.200 2.500 3.500 5"/>',
  calendar: '<rect x="4" y="5.500" width="16" height="14.500" rx="1.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
  pipeline: '<path d="M5 4.500h3.500v15H5zM10.300 4.500h3.500v10h-3.500zM15.600 4.500h3.500V11h-3.500z"/>',
  chart: '<path d="M4 20h16M7 16.500V11M12 16.500V5.500M17 16.500V8.500"/>',
  file: '<path d="M6 3.500h8l4 4v13H6z"/><path d="M14 3.500v4h4"/>',
  warn: '<path d="M12 4L2.500 20h19zM12 10v4.500M12 17.300v.2"/>',
  bell: '<path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10 20.500h4M12 3.500v2"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  checks: '<path d="M1.500 12.500l4.500 4.500L16 7.500M11.500 16l1 1L22.500 7.500"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>',
  moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  down1: '<path d="M6 9.500l6 6 6-6"/>', panel: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M9.500 4.500v15"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', bulb: '<path d="M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.500 10.900c.6.500 1 1.100 1 1.800v1.300h5v-1.300c0-.7.4-1.300 1-1.800A6 6 0 0 0 12 3.500z"/>', alert: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16.200h.01"/>', cap: '<path d="M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.700V16c1.500 1.500 3.300 2.200 5.500 2.200s4-.7 5.500-2.200v-4.300"/>',
  spark: '<path d="M11 4c.8 4.600 2.400 6.200 7 7-4.600.8-6.200 2.400-7 7-.8-4.600-2.400-6.200-7-7 4.600-.8 6.200-2.400 7-7zM18.500 15.500c.3 1.700.8 2.200 2.500 2.500-1.700.3-2.200.8-2.500 2.500-.3-1.700-.8-2.200-2.500-2.500 1.700-.3 2.200-.8 2.500-2.500z"/>', pause: '<path d="M8 5h3v14H8zM14 5h3v14h-3z"/>', play: '<path d="M8 5.500v13l10.5-6.500z"/>',
  shield: '<path d="M12 3l7.5 3v5.500c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.500V6z"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', up: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>', send: '<path d="M4 12l16-7-6 15-3-6z"/>', plus: '<path d="M12 5v14M5 12h14"/>',
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;
// How a student first reached us, in words.
export const cameBy = (source) => CH[source] || (source === "import" ? "Old list" : source);
export const CH = { whatsapp: "WhatsApp", sms: "SMS", email: "Email", call: "Call", chat: "Web chat", video: "Video", walkin: "Walk-in", form: "Enquiry form", note: "Note", system: "Update", file: "Document" };

export function ago(ts, now = Date.now()) {
  const s = Math.max(0, (now - ts) / 1000);
  return s < 45 ? "just now" : s < 3600 ? `${Math.max(1, Math.round(s / 60))} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
}
export const until = (ts) => { const s = (ts - Date.now()) / 1000, a = Math.abs(s), t = a < 3600 ? `${Math.max(1, Math.round(a / 60))} min` : a < 86400 ? `${Math.round(a / 3600)} h` : `${Math.round(a / 86400)} d`; return s < 0 ? `${t} late` : `in ${t}`; };
export const clock = (ts) => new Date(ts).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
export const clockS = (ts) => new Date(ts).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" });
export const day = (ts) => { const d = new Date(ts), t = new Date(); const y = new Date(t); y.setDate(t.getDate() - 1); return d.toDateString() === t.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }); };

export function toast(text, kind = "", act) {
  const el = document.createElement("div");
  el.className = "toast " + kind; el.textContent = text; if (act) { const b = document.createElement("button"); b.textContent = act[0]; b.onclick = () => { el.remove(); act[1](); }; el.append(b); }
  const host = $("#toasts"); host.append(el);
  if (host.showPopover) { host.popover = "manual"; if (host.matches(":popover-open")) host.hidePopover(); host.showPopover(); } // above an open dialog, never dimmed behind it
  const stay = act ? 8000 : kind ? 4200 : 2200; setTimeout(() => el.classList.add("out"), stay); setTimeout(() => el.remove(), stay + 400);
}
export function modal(html, onReady) {
  const d = document.createElement("dialog");
  d.className = "modal"; d.innerHTML = `<button class="x" data-x aria-label="Close">${icon("close")}</button>${html}`;
  document.body.append(d);
  const close = () => { if (!d.open) return; d.close(); if (calm) return d.remove(); d.classList.add("bye"); d.inert = true; setTimeout(() => d.remove(), 200); };
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-x]")) close(); });
  d.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  d.showModal(); onReady?.(d, close);
  return close;
}

// Soft rings of light, behind counts and calls.
export function halo(size) {
  const c = size / 2, ring = (k, o, extra = "") => `<circle cx="${c}" cy="${c}" r="${(c * k).toFixed(1)}" stroke="url(#halo)" stroke-opacity="${o}" ${extra}/>`;
  return `<svg class="rosette halo" viewBox="0 0 ${size} ${size}" fill="none" stroke-width="1.2" aria-hidden="true"><defs><linearGradient id="halo" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--violet)"/><stop offset="1" stop-color="var(--tq)"/></linearGradient></defs>${ring(0.98, 0.3)}${ring(0.86, 0.8, 'stroke-dasharray="0 9" stroke-width="3.2" stroke-linecap="round"')}${ring(0.72, 0.55)}${ring(0.56, 0.25)}</svg>`;
}

export function burst() {
  if (calm) return;
  const c = document.createElement("canvas"), W = (c.width = innerWidth), H = (c.height = innerHeight), g = c.getContext("2d");
  c.className = "burst"; document.body.append(c);
  const tones = document.documentElement.dataset.theme === "quartz" ? ["#4f46e5", "#ec4899", "#f59e0b", "#10b981"] : ["#a9fff4", "#2fe0cf", "#17a89c", "#ffffff"];
  const bits = Array.from({ length: 170 }, () => { const a = Math.random() * 6.283, v = 5 + Math.random() * 13; return { x: W / 2, y: H * 0.42, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, s: 3 + Math.random() * 6, r: Math.random() * 6, w: Math.random() * 0.4 - 0.2, c: tones[(Math.random() * 4) | 0] }; });
  const t0 = performance.now();
  (function f(t) {
    const p = (t - t0) / 2200; g.clearRect(0, 0, W, H);
    if (p >= 1) return c.remove();
    g.globalAlpha = Math.min(1, 2.4 * (1 - p));
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += 0.32; b.vx *= 0.985; b.r += b.w; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 2)); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.7); g.restore(); }
    requestAnimationFrame(f);
  })(t0);
}
