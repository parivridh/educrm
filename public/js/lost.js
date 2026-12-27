// Why students leave: what happened with each one, played back in order, with the silences in red. And a page to try "what if".
import { $, $$, esc, icon, CH, day, clock, calm } from "./ui.js";
import { enter } from "./anim.js";
import { avatar } from "./today.js";
import { story, listed, parents } from "./minds.js";
import { whatIf, rates } from "./whatif.js";
import { readyFor, SAVED, fill } from "./insights.js";
import { bars } from "./boss.js";
import * as A from "./api.js";

const DAY = 864e5, HOUR = 36e5;
const span = (ms) => (ms >= DAY ? `${Math.round(ms / DAY)} day${Math.round(ms / DAY) === 1 ? "" : "s"}` : `${Math.max(1, Math.round(ms / HOUR))} h`);
let chosen = null, seq = 0;

export function lost(el, S, st, app) {
  const list = S.leads.filter((l) => l.stage === S.lost).sort((a, b) => b.touched - a.touched), key = list.map((l) => l.id + l.lost).join() + !!st;
  if (el.dataset.key === key && $(".why2", el)) return; el.dataset.key = key;
  if (!list.length) return void (el.innerHTML = `<section class="bx wide"><header><h2>Why students left</h2></header><p class="fine">Nobody has left. When someone does, you can see here what went wrong.</p></section>`);
  const quiet = list.filter((l) => st?.minds?.[l.id]?.open.length), kinds = [...new Set(quiet.flatMap((l) => st.minds[l.id].open))];
  el.innerHTML = `<section class="bx wide why2"><header><h2>Why students left</h2><span>${!st ? "Reading…" : quiet.length ? `${quiet.length} of ${list.length} asked something nobody answered: ${esc(listed(kinds).toLowerCase())}` : `All ${list.length} got an answer to every question`}</span></header>
    <div class="why2-in"><ul>${list.map((l) => `<li><button class="person" data-l="${l.id}">${avatar(l.name)}<span><b>${esc(l.name)}</b><em>${esc(l.roll)}, ${esc(l.course)}</em></span><i>${esc(l.lost)}</i></button></li>`).join("")}</ul><div class="replay" aria-live="polite"></div></div></section>`;
  const open = (id) => { chosen = id; $$("[data-l]", el).forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === id)); replay($(".replay", el), list.find((l) => l.id === id), S, app); };
  $$("[data-l]", el).forEach((b) => (b.onclick = () => b.dataset.l !== chosen && open(b.dataset.l)));
  // Opening a student is logged, so the first one opens only once the page is really shown.
  open(list.some((l) => l.id === chosen) ? chosen : ([...quiet].sort((a, b) => st.minds[b.id].wait - st.minds[a.id].wait)[0] || list[0]).id);
}
async function replay(box, l, S, app) {
  const me = ++seq; let r; box.innerHTML = `<p class="fine">Reading what happened…</p>`;
  try { r = await A.api("GET", "/lead/" + l.id); } catch (e) { return app.trouble(e); }
  if (me !== seq || !box.isConnected) return;
  const thread = r.events.filter((e) => e.dir !== "sys"), s = story(thread, l.touched, l.lost), steps = []; let since = null;
  for (const e of thread) {
    if (e.dir !== "in" && since && e.ts - since >= DAY) steps.push(["gap", `${span(e.ts - since)} without an answer`]);
    if (e.dir === "in" && !["call", "video"].includes(e.ch)) since ??= e.ts; else since = null;
    steps.push([e.dir, e]);
  }
  if (since && l.touched - since >= DAY) steps.push(["gap", `${span(l.touched - since)} without an answer`]);
  const shown = steps.length > 9 ? steps.slice(-9) : steps, back = s.open[0] ? readyFor(s.open[0], l) : fill(SAVED[/fee/i.test(l.lost) ? 4 : 2][1], l);
  box.innerHTML = `<h3>What happened with ${esc(l.name.split(" ")[0])}</h3><ol>${shown.map(([k, e]) => k === "gap" ? `<li class="gap">${icon("clock")}<span>${esc(e)}</span></li>` : `<li class="${k}">${icon(e.ch)}<span>${esc(e.text)}</span><time>${k === "in" ? "Student" : esc(e.who.split(" ")[0])}, ${day(e.ts)}, ${clock(e.ts)}</time></li>`).join("")}<li class="end">${icon("back")}<span>Left. Reason given: ${esc(l.lost)}</span></li></ol>
    <div class="verdict ${s.open.length || s.wait >= DAY ? "bad" : ""}"><b>What went wrong</b><p>${esc(s.verdict)}${parents(thread) ? " Their parents were part of the decision." : ""}</p></div>${l.stop ? `<p class="fine">They asked for no contact, so leave them be.</p>` : `<button class="btn main" data-win>Try to win ${esc(l.name.split(" ")[0])} back</button><span class="fine">Opens the chat with a message ready. You press Send.</span>`}`;
  const win = $("[data-win]", box); if (win) win.onclick = () => app.write(l.id, back);
  if (!calm) enter([...$$("li", box), $(".verdict", box)], { y: 10, step: 130 });
}

let keep = null, was = "";
export function whatif(el, S) {
  const reach = S.stages.map((_, i) => S.leads.filter((l) => S.stages.indexOf(l.stage) >= i).length), now = rates(reach);
  if (was !== reach.join() || !keep) { was = reach.join(); keep = [...now]; delete el.dataset.key; }
  if (el.dataset.key === "whatif" + was && $(".wif", el)) return; el.dataset.key = "whatif" + was;
  el.innerHTML = `<section class="bx wide wif"><header><h2>What if one step went better?</h2><span>Slide a step. Everything after it moves too</span></header><div class="wif-in"><div class="wif-s">${now.map((k, i) => `<label><span><i class="sd s${i}"></i>${esc(S.stages[i])} to ${esc(S.stages[i + 1])}</span><input type="range" min="0" max="100" value="${Math.round(k * 100)}" data-i="${i}" aria-label="Share of students who go from ${esc(S.stages[i])} to ${esc(S.stages[i + 1])}"><output></output></label>`).join("")}<button class="btn line" data-reset>Back to today</button></div>
    <div class="wif-n"><b></b><span>students would enrol</span><p></p></div></div><div class="wif-b"></div><p class="fine">Worked out from this office’s own ${reach[0]} students. It assumes the other steps stay as they are today, so read it as a direction, not a promise.</p></section>`;
  const draw = () => {
    const then = whatIf(reach, keep), top = Math.max(1, reach[0]), more = Math.round(then.at(-1)) - reach.at(-1);
    $(".wif-n b", el).textContent = Math.round(then.at(-1)); $(".wif-n", el).classList.toggle("up", more > 0); $(".wif-n", el).classList.toggle("down", more < 0);
    $(".wif-n p", el).textContent = more > 0 ? `${more} more than today` : more < 0 ? `${-more} fewer than today` : "That is today’s number";
    $$("output", el).forEach((o, i) => (o.textContent = Math.round(keep[i] * 100) + "%"));
    $(".wif-b", el).innerHTML = bars(S.stages.map((s, i) => [i ? s : "Enquired", then[i] / top, `${Math.round(then[i])}${Math.round(then[i]) !== reach[i] ? ` <small>was ${reach[i]}</small>` : ""}`, `s${i}`]));
  };
  el.oninput = (e) => { const i = e.target.dataset.i; if (i === undefined) return; keep[i] = Math.abs(e.target.value - now[i] * 100) < 0.6 ? now[i] : e.target.value / 100; draw(); };
  $("[data-reset]", el).onclick = () => { keep = [...now]; $$("[data-i]", el).forEach((x, i) => (x.value = Math.round(now[i] * 100))); draw(); };
  draw();
}
