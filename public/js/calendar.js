// Every follow-up: the month on the left, and the chosen day hour by hour on the right.
import { esc, clock, until, icon } from "./ui.js";
import { sash } from "./sash.js";
import { avatar } from "./today.js";
import * as A from "./api.js";
import { isLate, nextDay } from "./insights.js";

const key = (t) => new Date(t).toDateString(), at = (t) => new Date(t).getHours() + new Date(t).getMinutes() / 60;
let month, chosen = key(Date.now());

export function drawCalendar(host, S, app) {
  month ||= new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const due = S.leads.filter((l) => l.due && !l.wait && l.stage !== "Enrolled" && l.stage !== S.lost && !l.stop).sort((a, b) => a.due - b.due), days = {};
  for (const l of due) (days[key(l.due)] ||= []).push(l);
  const first = new Date(month); first.setDate(1 - ((month.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(first); d.setDate(first.getDate() + i); return d; });
  const weeks = cells[35].getMonth() === month.getMonth() ? cells : cells.slice(0, 35), today = key(Date.now());
  const list = days[chosen] || [], rest = due.filter((l) => isLate(l) && key(l.due) !== chosen), who = (l) => S.staff.find((s) => s.id === l.owner)?.name.split(" ")[0] || "Nobody";
  const card = (l, late) => `<article class="dp-one ${late || isLate(l) ? "late" : ""}"><button class="person" data-open="${l.id}">${avatar(l.name)}<span><b>${esc(l.name)}</b><em>${late ? until(l.due).replace(" late", " overdue") : clock(l.due)}, ${esc(S.me.role === "counsellor" ? l.stage : who(l))}</em></span></button><button class="btn line icon1" data-later="${l.id}" title="Move to the next day" aria-label="+1 day, move ${esc(l.name)} to the next day">+1 day</button><button class="btn line icon1" data-done="${l.id}" title="Done" aria-label="Follow-up with ${esc(l.name)} is done">${icon("check")}</button></article>`;
  // The office day, hour by hour. Whatever was planned outside it still gets a line of its own.
  const hours = [...new Set([...Array.from({ length: 10 }, (_, i) => i + 10), ...list.map((l) => new Date(l.due).getHours())])].sort((a, b) => a - b), here = chosen === today ? at(Date.now()) : -1;
  const plan = hours.map((h, i) => `<li class="${here >= h && here < (hours[i + 1] ?? 24) ? "now" : ""}"><time>${new Date(2000, 0, 1, h).toLocaleTimeString("en-IN", { hour: "numeric" })}</time><div>${list.filter((l) => new Date(l.due).getHours() === h).map((l) => card(l)).join("")}</div></li>`).join("");
  host.innerHTML = `<div class="cd"><section><header><h2>${month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2><button class="btn line" data-go="-1" aria-label="Month before">‹</button><button class="btn line" data-go="0">Today</button><button class="btn line" data-go="1" aria-label="Month after">›</button></header>
    <div class="cd-grid">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<i>${d}</i>`).join("")}${weeks.map((d) => { const ls = days[key(d)] || [], old = ls.some((l) => isLate(l)); return `<button data-day="${key(d)}" class="${d.getMonth() === month.getMonth() ? "" : "off"} ${key(d) === today ? "now" : ""}" aria-pressed="${key(d) === chosen}"><b>${d.getDate()}</b><i class="sr">${d.toLocaleDateString("en-IN", { month: "long" })}${ls.length ? `, ${ls.length} to follow up` : ""}</i>${ls.slice(0, 2).map((l) => `<span class="${old ? "late" : ""}">${esc(l.name.split(" ")[0])}</span>`).join("")}${ls.length > 2 ? `<em>+${ls.length - 2} more</em>` : ""}</button>`; }).join("")}</div></section>
    <aside>${sash("cd")}<header><h3>${chosen === today ? "Today" : new Date(chosen).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</h3><span>${list.length ? `${list.length} follow-up${list.length === 1 ? "" : "s"}` : "Nothing planned"}</span></header>
      ${rest.length ? `<div class="dp-late"><h4>${icon("alert")}Overdue from earlier</h4>${rest.slice(0, 8).map((l) => card(l, true)).join("")}</div>` : ""}<ol class="dp">${plan}</ol></aside></div>`;
  host.onclick = (e) => {
    const d = e.target.closest("button")?.dataset; if (!d) return;
    if (d.open) return app.pick(d.open);
    const l = S.leads.find((x) => x.id === (d.done || d.later));
    if (d.done) return app.act(() => A.api("POST", `/lead/${l.id}/due`, { due: 0 }), `Follow-up with ${l.name.split(" ")[0]} done`);
    if (d.later) return app.act(() => A.api("POST", `/lead/${l.id}/due`, { due: nextDay(l.due) }), "Moved by a day");
    if (d.day) chosen = d.day;
    if (d.go) { const n = +d.go; month = n ? new Date(month.getFullYear(), month.getMonth() + n, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); if (!n) chosen = key(Date.now()); }
    if (d.day || d.go) drawCalendar(host, S, app);
  };
}
