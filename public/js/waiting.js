// Students, Waiting: one student at a time. Whoever has waited longest fills the page, with their question and a reply that is ready
// to send. Send it and the next one slides in. The same list as a table is one press away.
import { $, $$, esc, icon, CH, toast, calm } from "./ui.js";
import * as A from "./api.js";
import { flip } from "./anim.js";
import { avatar, waited } from "./today.js";
import { waitLevel } from "./insights.js";
import { write, canWrite } from "./writer.js";
import { choose } from "./nudge.js";

const HOUR = 36e5, FULL = 4 * HOUR, drafts = new Map(), asked = new Map();
let later = [], now = "", done = 0, timer;
export const lineUp = (list, put = []) => { const at = (l) => put.indexOf(l.id); return [...list].sort((a, b) => at(a) - at(b) || a.wait - b.wait); };
const ring = (l, size, w) => { const r = size / 2 - w, c = 2 * Math.PI * r, f = Math.min(1, (Date.now() - l.wait) / FULL); return `<span class="wq-ring ${waitLevel(l.wait)}" style="--s:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${w}"/><circle class="on" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${w}" style="--c:${c};--f:${(c * (1 - f)).toFixed(1)}"/></svg>${avatar(l.name)}</span>`; };
const WAY = { whatsapp: "Wrote on WhatsApp", sms: "Sent an SMS", email: "Sent an email", chat: "Wrote in the web chat", form: "Filled in the enquiry form", walkin: "Came to the office", call: "Tried to call", video: "Tried to video call", file: "Sent documents to check" };

export function drawWaiting(host, S, app, { views, asList }) {
  const boss = S.me.role !== "counsellor", all = S.leads.filter((l) => l.wait && l.stage !== "Enrolled" && l.stage !== S.lost); later = later.filter((id) => all.some((l) => l.id === id));
  const list = lineUp(all, later), l = list[0];
  if (!$(".wq", host)) {
    host.innerHTML = `<div class="wq"><i class="wq-glow" aria-hidden="true"></i><nav class="lt" aria-label="Views"></nav><div class="wq-in"><section class="wq-one" aria-live="polite"></section><aside class="wq-next" aria-label="Next in line"></aside></div></div>`; now = "";
    clearInterval(timer); timer = setInterval(() => { if (!host.isConnected || !$(".wq", host)) return clearInterval(timer); $$("[data-since]", host).forEach((e) => (e.textContent = waited(+e.dataset.since))); }, 15e3);
  }
  const root = $(".wq", host), tone = l ? waitLevel(l.wait) : "none"; if (root.dataset.tone !== tone) root.dataset.tone = tone;
  $(".lt", root).innerHTML = views.map(([v, n]) => `<button type="button" data-view="${esc(v)}" aria-pressed="${v === "Waiting"}">${esc(v)}<em>${n}</em></button>`).join("") + `<button type="button" class="wq-list" data-list>${icon("list")}See as a list</button>`;
  $$(".lt [data-view]", root).forEach((b) => (b.onclick = () => app.go("students", { view: b.dataset.view }))); $("[data-list]", root).onclick = asList;
  // The queue on the right. Everyone moves up by one when somebody is answered.
  const side = $(".wq-next", root), rest = list.slice(1, 7);
  flip(side, "[data-id]", () => { side.innerHTML = rest.length ? `<h2>Next in line</h2>${rest.map((x, i) => `<button type="button" data-id="${x.id}" style="--i:${i}">${ring(x, 46, 3.5)}<span><b>${esc(x.name)}</b><em>${esc(x.ask || WAY[x.wch] || "Waiting for an answer")}</em></span><time class="${waitLevel(x.wait)}" data-since="${x.wait}">${waited(x.wait)}</time></button>`).join("")}${list.length > 7 ? `<p>and ${list.length - 7} more</p>` : ""}` : ""; }, !now);
  $$("[data-id]", side).forEach((b) => (b.onclick = () => { later = later.filter((id) => id !== b.dataset.id); later = [...list.filter((x) => x.id !== b.dataset.id && x.wait < S.leads.find((y) => y.id === b.dataset.id).wait).map((x) => x.id).filter((id) => !later.includes(id)), ...later]; draw(); }));
  const draw = () => drawWaiting(host, app.S, app, { views, asList });
  const key = l ? `${l.id}:${l.wait}` : "none"; if (key === now) return; // the same student: whatever is being typed stays
  const first = !now; now = key; const box = $(".wq-one", root); if (!l) return empty(box, app);
  one(box, l, { S, app, boss, draw, n: list.length }); if (!first && !calm) box.animate([{ opacity: 0, transform: "translateX(56px) scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 460, easing: "cubic-bezier(.23,1,.32,1)" });
}

function one(box, l, { S, app, boss, draw, n }) {
  const first = l.name.split(" ")[0], owner = app.staffName(l.owner), can = canWrite(l), rang = ["call", "video"].includes(l.wch), key = now, here = () => now === key && box.isConnected;
  box.innerHTML = `<p class="wq-k">${n === 1 ? "The last one waiting." : later.includes(l.id) ? `${n} people are waiting.` : `${n} people are waiting. This one has waited the longest.`}${done ? ` <b>${done} answered</b>` : ""}</p>
    <header>${ring(l, 124, 8)}<div><h2><button type="button" data-open title="Open ${esc(l.name)}">${esc(l.name)}</button></h2><p>${esc(l.course)} · ${esc(l.roll)}${boss ? ` · with ${esc(owner)}` : ""}</p><p class="wq-t ${waitLevel(l.wait)}">Waiting <b data-since="${l.wait}">${waited(l.wait).toLowerCase()}</b></p></div></header>
    <blockquote>${esc(l.ask || WAY[l.wch] || "Asked to be contacted")}</blockquote>
    ${can ? `<div class="wq-r"><p>${icon("spark")}<b>Writing a reply…</b><span></span></p><textarea rows="3" maxlength="1000" aria-label="Your reply to ${esc(l.name)}" disabled></textarea></div>` : ""}
    <footer>${can ? `<button type="button" class="btn main" data-send disabled>${icon("send")}Send${n > 1 ? " and go to the next" : ""}</button>` : `<button type="button" class="btn main" data-go>${icon(rang ? "call" : "chat")}${rang ? "Call back" : l.wch === "file" ? "Check the documents" : "Open the chat"}</button>`}
      ${boss && l.owner !== S.me.id ? `<button type="button" class="btn line" data-nudge>${icon("bell")}Nudge ${esc(owner.split(" ")[0])}</button>` : ""}${can ? `<button type="button" class="btn line" data-call>${icon("call")}Call</button>` : ""}${n > 1 ? `<button type="button" class="btn line" data-later>Later</button>` : ""}</footer><p class="err" role="alert"></p>`;
  const on = (sel, fn) => { const b = $(sel, box); if (b) b.onclick = fn; };
  on("[data-open]", () => app.pick(l.id)); on("[data-go]", async () => { await app.pick(l.id); if (rang) app.ring("call"); }); on("[data-call]", async () => { await app.pick(l.id); app.ring("call"); });
  on("[data-nudge]", () => choose(app, [l.id])); on("[data-later]", () => { later = [...later.filter((id) => id !== l.id), l.id]; draw(); });
  // A lead or a manager is not sent what was said. Looking at it counts as opening the student, and is written in the log.
  const heard = boss && !l.ask && !rang ? (asked.has(key) ? Promise.resolve(asked.get(key)) : A.api("GET", `/lead/${l.id}`).then((r) => { const e = r.events.filter((x) => x.dir === "in" && x.text).at(-1); asked.set(key, e?.text || ""); return asked.get(key); }, () => "")) : Promise.resolve(l.ask || "");
  heard.then((t) => { if (t && here()) $("blockquote", box).textContent = l.wch === "file" ? `Sent this to check: ${t}` : t.length > 220 ? t.slice(0, 217) + "…" : t; });
  if (!can) return;
  const area = $("textarea", box), send = $("[data-send]", box), via = app.via(l);
  const fit = () => { area.style.height = "auto"; area.style.height = Math.min(area.scrollHeight + 2, 168) + "px"; };
  (drafts.get(key) || drafts.set(key, heard.then((t) => write(app, { ...l, ask: l.ask || t }))).get(key)).then((r) => {
    if (!here()) return; area.disabled = send.disabled = false; area.value = r?.text || ""; fit();
    $(".wq-r b", box).textContent = r?.ai ? "AI wrote this for you" : "Ready to send"; $(".wq-r p span", box).textContent = `Goes by ${CH[via]}. Change any word.`;
    if (!calm) area.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 480, easing: "cubic-bezier(.23,1,.32,1)" });
  });
  area.oninput = fit; area.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send.click(); };
  send.onclick = async () => {
    const text = area.value.trim(); if (!text) return area.focus(); send.disabled = true; $(".err", box).textContent = "";
    try { await A.api("POST", `/lead/${l.id}/send`, { channel: via, text }); }
    catch (e) { if (e.gate && e.gate !== "leak") return app.trouble(e); send.disabled = false; $(".err", box).textContent = e.message; return; }
    done++; app.sent(l.id); toast(`Sent to ${first}`, "good");
    if (!calm && here()) await box.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translate(-70px,-10px) scale(.97)" }], { duration: 260, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }).finished.then((a) => a.cancel());
    const at = app.lead(l.id); if (at) at.wait = null; draw();
  };
}
function empty(box, app) {
  box.innerHTML = `<div class="wq-none"><span>${icon("check")}</span><h2>Nobody is waiting</h2><p>${done ? `You answered ${done} ${done === 1 ? "person" : "people"}. ` : ""}New questions land here by themselves.</p><button type="button" class="btn line">Plan the next follow-ups</button></div>`;
  $("button", box).onclick = () => app.go("calendar");
}
