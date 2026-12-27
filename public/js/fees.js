// The manager's fee page: students who have applied or joined, and whether their fee has come in.
import { $$, esc, icon, day } from "./ui.js";
import { avatar, tiles } from "./today.js";
import * as A from "./api.js";
let only = "due";
export function drawFees(host, S, app) {
  const all = S.leads.filter((l) => ["Applied", "Enrolled"].includes(l.stage)), got = all.filter((l) => l.fee), due = all.filter((l) => !l.fee), list = (only === "due" ? due : only === "got" ? got : all).slice().sort((a, b) => a.name.localeCompare(b.name));
  host.innerHTML = `<div class="fe">${tiles([["Fee not received", due.length, "students", "clock", "h-red"], ["Fee received", got.length, "students", "check", "h-cyan"], ["At the fee stage", all.length, "applied or enrolled", "cap", "h-violet"]])}
    <section class="bx"><header><h2>Students</h2><div class="row chips">${[["due", "Not received"], ["got", "Received"], ["all", "All"]].map(([k, n]) => `<button aria-pressed="${k === only}" data-only="${k}">${n}</button>`).join("")}</div></header>
    <ul class="rw">${list.map((l) => `<li class="fe-row">${avatar(l.name)}<span><button class="person" data-see="${l.id}">${esc(l.name)}</button><em>${l.roll} · ${esc(l.course)} · ${l.stage} · ${esc(app.staffName(l.owner))}</em></span>${l.fee ? `<span class="fe-ok">${icon("check")}Received ${day(l.fee).toLowerCase()}</span><button class="btn line" data-fee="${l.id}" data-paid="">Undo</button>` : `<button class="btn line" data-fee="${l.id}" data-paid="1">Fee received</button>`}</li>`).join("") || `<li class="none">Nobody here.</li>`}</ul></section>
    <p class="fine">${icon("lock")}Only a manager can record a fee. Each one is written on the student’s timeline and in the activity log.</p></div>`;
  $$("[data-see]", host).forEach((b) => (b.onclick = () => app.pick(b.dataset.see)));
  $$("[data-only]", host).forEach((b) => (b.onclick = () => { only = b.dataset.only; app.redraw(); }));
  $$("[data-fee]", host).forEach((b) => (b.onclick = () => app.act(() => A.api("POST", `/lead/${b.dataset.fee}/fee`, { paid: !!b.dataset.paid }), b.dataset.paid ? "Fee recorded" : "Taken back")));
}
