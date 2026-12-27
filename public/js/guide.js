// Demo offices only: one slim line with five things to try, one for each part a reviewer marks. Each opens the right screen and gets a tick.
import { $, $$, icon } from "./ui.js";
import * as A from "./api.js";

const key = "guide:" + A.office, read = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
const save = (v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window */ } };
const soon = (sel, fn, tries = 30) => { const el = $(sel); if (el) fn(el); else if (tries) setTimeout(() => soon(sel, fn, tries - 1), 100); };

const steps = (S, app) => {
  const boss = S.me.role === "manager";
  return [
    ["security", "shield", boss ? "Run the break-in test" : "Try to export the list", "Data security", () => { app.go(boss ? "security" : "students", boss ? { part: "overview" } : {}); soon(boss ? "#drill" : "#exp", (b) => (boss ? b.click() : b.classList.add("nudge"))); }],
    ["channels", "send", S.mail ? "Email this office yourself" : "Send in a test message", "One CRM for every channel", () => { app.go("channels"); soon(S.mail ? "[data-test=email]" : "[data-test=whatsapp]", (b) => b.classList.add("nudge")); }],
    ["screens", "pipeline", "Move a student along", "Screen design", () => app.go("pipeline")],
    ["ease", "inbox", "Answer the longest wait", "Ease of use", () => app.go("inbox")],
    ["cost", "chart", "See what it costs", "Cost per user", () => (boss ? app.go("reports", { part: "cost" }) : window.open("/#cost", "_blank", "noopener"))],
  ];
};
export const wanted = (S) => window.top === window && S.demo && ["counsellor", "lead", "manager"].includes(S.me.role) && !read().off;
const name = (n) => (n === 5 ? "You have seen it all" : "Five things to try");
export function guide(S, app) {
  if (!wanted(S)) return "";
  const done = read(), list = steps(S, app);
  const n = list.filter(([k]) => done[k]).length;
  return `<section class="gd" aria-label="Five things to try"><header><i>${icon("play")}</i><div><b>${name(n)}</b><p>Each one opens the right screen. It gets a tick when you have seen it.</p></div><span class="gd-n"><u><i style="width:${n * 20}%"></i></u><em>${n}/5</em></span></header><ol>${list.map(([k, pic, text, part]) => `<li><button type="button" data-gd="${k}" class="${done[k] ? "done" : ""}"><i>${icon("check")}</i><span>${text}</span><em class="g-${k}">${part}</em></button></li>`).join("")}</ol><button type="button" class="gd-x" aria-label="Hide this line" title="Hide this line">${icon("close")}</button></section>`;
}
const tick = (host, b) => { // Home may stay open behind what was pressed, so the tick shows at once
  b.classList.add("done"); const n = $$("[data-gd].done", host).length; $(".gd header b", host).textContent = name(n); $(".gd-n i", host).style.width = n * 20 + "%"; $(".gd-n em", host).textContent = n + "/5";
};
export function wireGuide(host, S, app) {
  $$("[data-gd]", host).forEach((b) => (b.onclick = () => { save({ ...read(), [b.dataset.gd]: 1 }); tick(host, b); steps(S, app).find(([k]) => k === b.dataset.gd)[4](); }));
  const x = $(".gd-x", host); if (x) x.onclick = () => { save({ ...read(), off: 1 }); app.redraw(); };
}
export const again = () => save({ ...read(), off: 0 });
