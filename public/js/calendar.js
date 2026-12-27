// Every follow-up on a month page, with the chosen day's list beside it.
import { esc, clock, until } from "./ui.js";
import { sash } from "./sash.js";
import { avatar } from "./today.js";
import * as A from "./api.js";
import { isLate } from "./insights.js";

const DAY = 864e5, key = (t) => new Date(t).toDateString();
let month, chosen = key(Date.now());

export function drawCalendar(host, S, app) {
  month ||= new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const due = S.leads.filter((l) => l.due && l.stage !== "Enrolled" && l.stage !== S.lost && !l.stop).sort((a, b) => a.due - b.due), days = {};
  for (const l of due) (days[key(l.due)] ||= []).push(l);
  const first = new Date(month); first.setDate(1 - ((month.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(first); d.setDate(first.getDate() + i); return d; });
  const weeks = cells[35].getMonth() === month.getMonth() ? cells : cells.slice(0, 35);
  const list = days[chosen] || [], rest = due.filter((l) => isLate(l) && key(l.due) !== chosen), who = (l) => S.staff.find((s) => s.id === l.owner)?.name.split(" ")[0] || "Nobody";
  const row = (l) => `<li><button class="person" data-open="${l.id}">${avatar(l.name)}<span><b>${esc(l.name)}</b><em class="${isLate(l) ? "bad" : ""}">${isLate(l) ? until(l.due).replace(" late", " overdue") : clock(l.due)}${S.me.role === "counsellor" ? "" : `, ${esc(who(l))}`}</em></span></button><button class="btn line" data-later="${l.id}" title="Move to the next day">+1 day</button><button class="btn main" data-done="${l.id}">Done</button></li>`;
  host.innerHTML = `<div class="cd"><section><header><h2>${month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2><button class="btn line" data-go="-1" aria-label="Month before">‹</button><button class="btn line" data-go="0">Today</button><button class="btn line" data-go="1" aria-label="Month after">›</button></header>
    <div class="cd-grid">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<i>${d}</i>`).join("")}${weeks.map((d) => { const ls = days[key(d)] || [], old = ls.some((l) => isLate(l)); return `<button data-day="${key(d)}" class="${d.getMonth() === month.getMonth() ? "" : "off"} ${key(d) === key(Date.now()) ? "now" : ""}" aria-pressed="${key(d) === chosen}"><b>${d.getDate()}</b><i class="sr">${d.toLocaleDateString("en-IN", { month: "long" })}${ls.length ? `, ${ls.length} to follow up` : ""}</i>${ls.slice(0, 2).map((l) => `<span class="${old ? "late" : ""}">${esc(l.name.split(" ")[0])}</span>`).join("")}${ls.length > 2 ? `<em>+${ls.length - 2} more</em>` : ""}</button>`; }).join("")}</div></section>
    <aside>${sash("cd")}<h3>${chosen === key(Date.now()) ? "Today" : new Date(chosen).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</h3><ul>${list.map(row).join("") || `<li class="none">No follow-ups on this day.</li>`}</ul>
      ${rest.length ? `<h3 class="bad">Overdue from other days</h3><ul>${rest.slice(0, 8).map(row).join("")}</ul>` : ""}</aside></div>`;
  host.onclick = (e) => {
    const d = e.target.closest("button")?.dataset; if (!d) return;
    if (d.open) return app.pick(d.open);
    const l = S.leads.find((x) => x.id === (d.done || d.later));
    if (d.done) return app.act(() => A.api("POST", `/lead/${l.id}/due`, { due: 0 }), `Follow-up with ${l.name.split(" ")[0]} done`);
    if (d.later) return app.act(() => A.api("POST", `/lead/${l.id}/due`, { due: Math.max(l.due, Date.now()) + DAY }), "Moved by a day");
    if (d.day) chosen = d.day;
    if (d.go) { const n = +d.go; month = n ? new Date(month.getFullYear(), month.getMonth() + n, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); if (!n) chosen = key(Date.now()); }
    drawCalendar(host, S, app);
  };
}
