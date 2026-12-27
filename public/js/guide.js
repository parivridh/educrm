// Demo offices only: five things to look at, one for each part a reviewer marks. Each one opens the right screen and gets a tick.
import { $, $$, icon } from "./ui.js";
import * as A from "./api.js";

const key = "guide:" + A.office, read = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
const save = (v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window */ } };
const soon = (sel, fn, tries = 30) => { const el = $(sel); if (el) fn(el); else if (tries) setTimeout(() => soon(sel, fn, tries - 1), 100); };

const steps = (S, app) => {
  const boss = S.me.role === "manager";
  return [
    ["security", "shield", "Security", boss ? "Send 13 real attacks and watch each one fail" : "Press Export and see what happens", () => { app.go(boss ? "security" : "students", boss ? { part: "overview" } : {}); soon(boss ? "#drill" : "#exp", (b) => (boss ? b.click() : b.classList.add("nudge"))); }],
    ["channels", "send", "Every channel", S.mail ? "Email this office from your own phone" : "Send a WhatsApp, a call and a forged message", app.test],
    ["screens", "pipeline", "Screen design", "Move a student along the pipeline", () => app.go("pipeline")],
    ["ease", "inbox", "Ease of use", "Answer whoever has waited longest", () => { app.go("inbox"); }],
    ["cost", "chart", "Cost", "See the bill for any team size", () => (boss ? app.go("reports", { part: "cost" }) : window.open("/#cost", "_blank", "noopener"))],
  ];
};
export const wanted = (S) => window.top === window && S.demo && ["counsellor", "lead", "manager"].includes(S.me.role) && !read().off;
export function guide(S, app) {
  if (!wanted(S)) return "";
  const done = read(), list = steps(S, app), n = list.filter(([k]) => done[k]).length;
  return `<section class="gd" aria-label="Five things to try"><header><b>${n === 5 ? "You have seen it all" : "New here? Five things to try"}</b><span>${n} of 5 done</span><button type="button" class="gd-x" aria-label="Hide this" title="Hide this">${icon("close")}</button></header>
    <ol>${list.map(([k, pic, name, text]) => `<li><button type="button" data-gd="${k}" class="${done[k] ? "done" : ""}">${icon(done[k] ? "check" : pic)}<span><b>${name}</b>${text}</span></button></li>`).join("")}</ol></section>`;
}
const tick = (host, b) => { // Home may stay open behind what was pressed, so the tick shows at once
  b.classList.add("done"); $("svg", b).outerHTML = icon("check"); $(".gd header span", host).textContent = `${$$("[data-gd].done", host).length} of 5 done`;
};
export function wireGuide(host, S, app) {
  $$("[data-gd]", host).forEach((b) => (b.onclick = () => { save({ ...read(), [b.dataset.gd]: 1 }); tick(host, b); steps(S, app).find(([k]) => k === b.dataset.gd)[4](); }));
  const x = $(".gd-x", host); if (x) x.onclick = () => { save({ ...read(), off: 1 }); app.redraw(); };
}
export const again = () => save({ ...read(), off: 0 });
