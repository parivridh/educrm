// "How many counsellors do you need?" on the sign-up form. The arithmetic is in insights.js.
import { $, $$, modal } from "./ui.js";
import { HOURS, DAYS, ONE_IN, MONTHS, need, asking } from "./insights.js";

const v = { by: "ask", enquiries: 600, seats: 240, talks: 4, minutes: 8 };
const row = (k, label, min, max, step, unit) => `<label><span>${label}</span><output data-o="${k}" data-u="${unit}"></output><input type="range" name="${k}" min="${min}" max="${max}" step="${step}" value="${v[k]}"></label>`;
// Calls back with the number when the person takes it.
export function workOut(take) {
  modal(`<h2>How many counsellors do you need?</h2><p>A guess is fine. Move the sliders until it sounds like your college.</p>
    <div class="nd"><form><div class="nd-by" role="group" aria-label="What do you know?"><button type="button" data-by="ask">I know how many ask</button><button type="button" data-by="seats">I know my seats</button></div>
      <div data-for="ask">${row("enquiries", "Students who ask in your busiest month", 20, 5000, 20, "")}</div><div data-for="seats">${row("seats", "Seats to fill this year", 20, 3000, 20, "")}</div>
      ${row("talks", "Times you speak to each one", 1, 10, 1, "")}${row("minutes", "Length of each talk, with notes", 2, 30, 1, " min")}</form>
      <div class="nd-n"><b id="nd-n"></b><span id="nd-w"></span><button class="btn main wide" id="nd-use"></button></div></div><p class="fine" id="nd-why"></p>`, (d, close) => {
    d.classList.add("wide1", "ndbox"); let n = 0;
    const num = (x) => x.toLocaleString("en-IN");
    const draw = () => {
      const e = v.by === "seats" ? asking(v) : v.enquiries;
      n = need({ ...v, enquiries: e });
      $$("[data-by]", d).forEach((b) => b.setAttribute("aria-pressed", b.dataset.by === v.by)); $$("[data-for]", d).forEach((x) => (x.hidden = x.dataset.for !== v.by));
      $$("[data-o]", d).forEach((o) => (o.textContent = num(v[o.dataset.o]) + o.dataset.u));
      $("#nd-n", d).textContent = n; $("#nd-w", d).textContent = n === 1 ? "counsellor" : "counsellors"; $("#nd-use", d).textContent = `Use ${n}`;
      $("#nd-why", d).textContent = `${v.by === "seats" ? `If 1 in ${ONE_IN} who ask joins, over ${MONTHS} busy months, about ${num(e)} students ask each month. ` : ""}That is ${num(Math.round((e * v.talks * v.minutes) / 60))} hours of talking a month. One counsellor can do ${HOURS * DAYS}: ${HOURS} hours a day, ${DAYS} days. This is a starting point, not a rule.`;
    };
    $("form", d).oninput = (e) => { v[e.target.name] = +e.target.value; draw(); };
    $("form", d).onsubmit = (e) => e.preventDefault();
    $$("[data-by]", d).forEach((b) => (b.onclick = () => { v.by = b.dataset.by; draw(); }));
    $("#nd-use", d).onclick = () => { close(); take(n); };
    draw();
  });
}
