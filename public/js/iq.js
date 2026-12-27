// Ask AI: what this student is about, in one card. Everything in it is counted from their own timeline. The AI itself is asked only
// when somebody presses its button, and what it wrote is then marked as its own.
import { $, $$, esc, icon, until, cameBy } from "./ui.js";
import { score, isLate, noNext, topics, young } from "./insights.js";
import { minds, parents } from "./minds.js";
import { waited } from "./today.js";

const HOUR = 36e5, TABS = [["facts", "Facts", "file"], ["say", "What to say", "call"], ["reply", "Reply", "whatsapp"], ["risk", "Risk", "alert"], ["next", "Next step", "arrow"]];
let tab = "reply";

// What could lose this student, the most urgent first.
export function risks(l, thread, S) {
  const open = minds(thread).filter((m) => m.open).map((m) => m.topic.toLowerCase());
  return [
    l.stop && "They asked for no contact. Only they can start again.", young(l) && "They are under 18 and a parent has not agreed yet.",
    l.wait && Date.now() - l.wait > HOUR && `They have waited ${waited(l.wait).toLowerCase()} for an answer.`,
    open.length && `Nobody has answered them about ${open.join(" and ")}.`,
    isLate(l) && `A promised follow-up is ${until(l.due).replace(" late", " overdue")}.`, noNext(l, S.lost) && "Nothing is planned with them.",
    !l.phone && !l.email && "They have not left a number or an email.",
  ].filter(Boolean);
}
// The one thing to do now, and what the button does.
export function nextStep(l, S) {
  const name = l.name.split(" ")[0], after = S.stages[S.stages.indexOf(l.stage) + 1];
  if (l.stop) return [`Leave ${name} alone until they write again.`, "", ""];
  if (l.wait) return [`Answer ${name}. They are waiting.`, "reply", "Write the reply"];
  if (isLate(l)) return [`Call ${name}. You promised to.`, "call", "Call now"];
  if (l.stage === S.lost || !after) return ["Nothing more to do here.", "", ""];
  if (noNext(l, S.lost)) return [`Plan when to get back to ${name}.`, "later", "Pick a time"];
  return [`If ${name} is ready, move them to ${after}.`, "move", `Move to ${after}`];
}

// c: { l, thread, S, summary, words, talk, reply, ask, close, use, act }
export function iq(el, c) {
  const { l, thread, S } = c, h = score(l, S.stages), asked = topics(thread.filter((e) => e.dir === "in" && e.ch !== "file").map((e) => e.text).join(" "));
  const body = {
    facts: () => `<dl>${[["Course", l.course], ["City", l.city], ["Came by", cameBy(l.source)], ["Language", l.lang], ["Asked about", asked.join(", ")], ["Parents", parents(thread) ? "Part of the talk" : ""], ["Chance of joining", `${h.points} out of 100. ${h.why.join(", ")}`]].filter((x) => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`,
    say: () => c.talk || `<p>Nothing is open. Ask how their plans are going.</p>`,
    reply: () => (c.reply ? `<div class="iq-go"><b>Ready to send</b><button type="button" class="link" data-use>Use this reply</button><p>${esc(c.reply)}</p></div>` : `<p>They have not asked a question that is still open, so there is no reply to write.</p>`),
    risk: () => { const r = risks(l, thread, S); return r.length ? `<ul class="iq-risk">${r.map((x) => `<li>${icon("alert")}${esc(x)}</li>`).join("")}</ul>` : `<p class="iq-ok">${icon("check")}No risk seen.</p>`; },
    next: () => { const [say, act, text] = nextStep(l, S); return `<p>${esc(say)}</p>${act ? `<button type="button" class="btn main" data-iqact="${act}">${esc(text)}</button>` : ""}`; },
  };
  const draw = () => {
    el.innerHTML = `<header>${icon("spark")}<h3>Student summary</h3><span>${c.summary ? "Written by AI. Check it" : "Counted from the timeline"}</span><button type="button" class="iq-x" data-iqx aria-label="Close the summary">${icon("close")}</button></header>
      <div class="iq-v">${icon("spark")}<div><b>In short</b><p>${esc(c.summary || c.words || "They have not said much yet.")}</p>${S.ai && !c.summary && thread.length > 2 ? `<button type="button" class="link" data-iqai>Let AI read the whole conversation</button>` : ""}</div></div>
      <h4>Dig deeper</h4><div class="iq-t" role="group" aria-label="Dig deeper">${TABS.map(([k, n, p]) => `<button type="button" data-iqt="${k}" aria-pressed="${k === tab}">${icon(p)}${n}</button>`).join("")}</div><div class="iq-b t-${tab}">${body[tab]()}</div>`;
    $$("[data-iqt]", el).forEach((b) => (b.onclick = () => { tab = b.dataset.iqt; draw(); $(`[data-iqt=${tab}]`, el).focus(); }));
    $("[data-iqx]", el).onclick = c.close;
    const on = (s, fn) => { const b = $(s, el); if (b) b.onclick = fn; };
    on("[data-use]", () => c.use(c.reply)); on("[data-iqact]", (e) => c.act(e.currentTarget.dataset.iqact)); on("[data-iqai]", (e) => { e.currentTarget.disabled = true; e.currentTarget.textContent = "Reading…"; c.ask(); });
  };
  draw();
}
