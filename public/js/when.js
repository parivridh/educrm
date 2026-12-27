// Choosing when to get back to somebody: the usual moments first, then any day and any half hour. Never more than two presses.
import { $, $$, clock } from "./ui.js";
import { followUps, halfHours } from "./insights.js";

// `fold` keeps the calendar strip out of sight until somebody asks for another day.
export const times = (fold) => `<div class="wn${fold ? " fold" : ""}"><div class="wn-q">${followUps().map(([k, t]) => `<button type="button" class="btn line" data-due="${t}">${k}</button>`).join("")}${fold ? `<button type="button" class="btn line" data-more aria-expanded="false">Another day</button>` : ""}</div>
  <div class="wn-h"><span>Or pick a day</span><button type="button" data-week="-1" aria-label="Earlier days">‹</button><button type="button" data-week="1" aria-label="Later days">›</button></div><div class="wn-d" role="group" aria-label="Day"></div><div class="wn-t" role="group" aria-label="Time" hidden></div></div>`;
export const picking = (root) => !!$(".wn-t:not([hidden]),.wn.fold.open", root); // somebody is in the middle of choosing
// Only the buttons inside `root`: the same choice can be on the page twice.
export function pickTime(root, done) {
  const box = $(".wn", root); if (!box) return;
  let week = 0, chosen = null;
  const days = () => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + week * 7 + i); return d; });
  const draw = () => {
    $(".wn-d", box).innerHTML = days().map((d) => { const none = !halfHours(d).length; return `<button type="button" data-d="${d.getTime()}" ${none ? "disabled" : ""} aria-pressed="${d.toDateString() === chosen}" title="${d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}"><i>${d.toLocaleDateString("en-IN", { weekday: "short" })}</i><b>${d.getDate()}</b></button>`; }).join("");
    $("[data-week='-1']", box).disabled = !week;
    const t = $(".wn-t", box); t.hidden = !chosen;
    if (chosen) t.innerHTML = halfHours(new Date(chosen)).map((x) => `<button type="button" data-due="${x}">${clock(x).replace(":00", "")}</button>`).join("");
  };
  box.onclick = (e) => {
    const b = e.target.closest("button")?.dataset; if (!b) return;
    if ("more" in b) return e.target.closest("button").setAttribute("aria-expanded", box.classList.toggle("open"));
    if (b.due) return done(+b.due);
    if (b.week) week += +b.week; else if (b.d) chosen = new Date(+b.d).toDateString() === chosen ? null : new Date(+b.d).toDateString();
    draw();
  };
  draw();
}
