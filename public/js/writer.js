// AI that writes and a person who decides. It drafts a reply, or turns rough words into a proper message, right where the
// message is written. Nothing leaves until somebody approves it. Without an AI, plain rules do the smaller job.
import { $, $$, esc, icon, toast, modal, CH, calm } from "./ui.js";
import * as A from "./api.js";
import { avatar, waited } from "./today.js";
import { tidy, lateHour } from "./insights.js";

const first = (l) => l.name.split(" ")[0];
// Ready answers for the questions students ask most. The counsellor can edit before sending.
const ANSWERS = [
  [/hostel/i, "Hostel is optional and billed separately from tuition. Shall I send you the room options?"],
  [/last date|deadline|apply/i, "I can check the last date for {course} and help you apply today. Shall we start?"],
  [/two parts|instal|pay|fee/i, "I can explain the fees and the payment options. Would you like a quick call?"],
  [/scholar|90%|marks/i, "Your marks may qualify for a scholarship. Can you share your Class 12 percentage?"],
  [/visit|campus|tour/i, "You are welcome to visit. Does a morning or an afternoon suit you better?"],
  [/placement|job/i, "Happy to talk about placements, and your parents can join too. When is a good time to call?"],
  [/document|need for/i, "Usually we need your marksheets, an ID proof and a photo. I will send the exact list for {course}."],
  [/\bcall|\bring\b|phone/i, "Sure. I can call you right here on this page, for free. Is now a good time?"],
  [/thank/i, "You are welcome. Shall I help you start the {course} application?"],
  [/test|exam|entrance/i, "I will confirm the test format for {course} and send you the details today."],
];
const course = (l) => (l.course === "Not decided" ? "your course" : l.course);
export const ready = (text, l) => ANSWERS.filter(([r]) => r.test(text || "")).map((a) => a[1].replace("{course}", course(l)));
export const hello = (l) => `Hi${l.guest ? "" : " " + first(l)}, thanks for reaching out. How can I help you with ${course(l)}?`;

// The words, and whether an AI wrote them.
export async function write(app, l, { rough = "", ...how } = {}) {
  const plain = () => ({ text: rough ? tidy(rough, l.guest ? "" : first(l), how.channel === "note") : ready(l.ask, l)[0] || hello(l), ai: false });
  if (!app.S.ai) return plain();
  let r; try { r = await A.api("POST", `/lead/${l.id}/write`, { rough, ...how }); } catch (e) { app.trouble(e); return null; }
  return r.text ? { text: r.text, ai: true } : { ...plain(), off: r.off };
}

// ---------- in the message box ----------
export function writer(app, l, { box, bar, button, send, channel }) {
  let mine = null, by = "", busy = false;
  const put = (t) => { box.value = t; box.dispatchEvent(new CustomEvent("input", { detail: "ai" })); };
  const face = () => {
    const has = !!box.value.trim() && !box.value.startsWith("/"), note = channel() === "note";
    button.hidden = (note && !has) || (!!l().stop && !note); button.disabled = busy;
    button.innerHTML = `${icon("spark")}<span>${busy ? "Writing…" : has ? (note ? "Tidy my note" : "Fix my words") : "Write it for me"}</span>`;
    button.title = has ? "Type roughly, in any way you like. This turns it into a proper message." : "Reads the conversation and drafts the next reply for you to approve.";
  };
  const quiet = () => { by = ""; mine = null; bar.innerHTML = ""; box.classList.remove("byai"); send.querySelector("span").textContent = "Send"; };
  async function go(how = {}, rough = box.value.trim()) {
    if (busy) return; const at = l(), before = mine ?? rough;
    busy = true; face(); box.classList.add("thinking");
    const r = await write(app, at, { rough, channel: channel(), ...how });
    busy = false; box.classList.remove("thinking"); if (!box.isConnected || l()?.id !== at.id) return;
    if (r) { mine = before; by = r.ai ? "ai" : "rules"; put(r.text); show(); box.focus(); if (!r.ai && app.S.ai && r.off === "used") toast("Today’s free AI is used up, so plain rules did this one."); }
    face();
  }
  function show() {
    const note = channel() === "note", lang = l().lang;
    box.classList.add("byai"); send.querySelector("span").textContent = note ? "Save" : "Approve";
    bar.innerHTML = `<p>${icon("spark")}<b>${by === "ai" ? "AI wrote this" : "Tidied by plain rules"}</b> Nothing is sent until you approve.</p><div>${by === "ai" && !note ? `<button type="button" data-how="shorter">Shorter</button><button type="button" data-how="warmer">Warmer</button><button type="button" data-how="simpler">Simpler</button>${lang === "English" ? "" : `<button type="button" data-native>In ${esc(lang)}</button>`}` : ""}<button type="button" data-back>${mine ? "Put mine back" : "Clear"}</button></div>`;
    $$("[data-how]", bar).forEach((b) => (b.onclick = () => go({ how: b.dataset.how })));
    const own = $("[data-native]", bar); if (own) own.onclick = () => go({ native: true });
    $("[data-back]", bar).onclick = () => { const t = mine; quiet(); put(t); box.focus(); };
  }
  button.onclick = () => go();
  box.addEventListener("input", (e) => { if (e.detail !== "ai" && !box.value.trim()) quiet(); face(); });
  face();
  return { face, quiet };
}

// ---------- approve them one after another ----------
export const canWrite = (l) => !!l.wait && !l.stop && !l.guest && !["call", "video", "file"].includes(l.wch) && !!(l.phone || l.email || l.chat);
export function approve(app, list, channelFor) {
  list = list.filter(canWrite); if (!list.length) return toast("Nobody is waiting for a written reply.");
  const drafts = new Map(), get = (i) => list[i] && (drafts.get(i) || drafts.set(i, write(app, list[i])).get(i));
  let n = 0, sent = 0;
  modal(`<div class="ap1"></div>`, (d, close) => {
    d.classList.add("apbox"); const root = $(".ap1", d);
    const next = () => (++n < list.length ? draw() : (close(), sent && toast(`${sent} repl${sent === 1 ? "y" : "ies"} approved and sent`, "good")));
    async function draw() {
      const l = app.lead(list[n].id), me = n, via = channelFor(l); if (!l?.wait) return next(); // a colleague answered in the meantime
      root.innerHTML = `<header>${icon("spark")}<h2>${list.length > 1 ? "Approve the replies" : "Approve this reply"}</h2>${list.length > 1 ? `<span>${n + 1} of ${list.length}</span>` : ""}</header>${list.length > 1 ? `<i class="ap1-bar"><i style="transform:scaleX(${n / list.length})"></i></i>` : ""}
        <div class="ap1-who">${avatar(l.name)}<div><b>${esc(l.name)}</b><span>${esc(l.roll)}, ${esc(l.course)}</span></div><em>Waiting ${esc(waited(l.wait).toLowerCase())}</em></div>
        <blockquote>${esc(l.ask || (l.wch === "walkin" ? "Visited the front desk" : "Asked to be contacted"))}</blockquote>
        <div class="ap1-r"><p class="ap1-by">Writing…</p><textarea rows="4" maxlength="1000" aria-label="Reply to ${esc(l.name)}" class="thinking" disabled></textarea></div>
        <footer><button class="btn main" data-ok disabled>${icon("check")}Approve and send</button><button class="btn line" data-re="shorter" disabled>Shorter</button><button class="btn line" data-re="warmer" disabled>Warmer</button><button class="btn line" data-skip>${n + 1 < list.length ? "Skip" : "Close"}</button></footer><p class="fine">Goes by ${CH[via]}.${["whatsapp", "sms"].includes(via) && lateHour() ? " It is late, and their phone will buzz now." : ""} You can change any word first.</p><p class="err" role="alert"></p>`;
      const box = $("textarea", root), ok = $("[data-ok]", root), again = $$("[data-re]", root);
      const fill = async (r) => {
        r = await r; if (n !== me || !box.isConnected) return; if (!r) return next();
        box.disabled = ok.disabled = false; box.classList.remove("thinking"); $(".ap1-by", root).textContent = r.ai ? "AI wrote this from the conversation" : "Ready reply, chosen by plain rules"; again.forEach((b) => { b.disabled = !r.ai; b.hidden = !r.ai; });
        box.value = r.text; if (!calm) box.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 420, easing: "cubic-bezier(.23,1,.32,1)" }); ok.focus({ preventScroll: true });
      };
      $("[data-skip]", root).onclick = next;
      again.forEach((b) => (b.onclick = () => { again.forEach((x) => (x.disabled = true)); ok.disabled = true; box.classList.add("thinking"); fill(write(app, l, { rough: box.value, how: b.dataset.re })); }));
      ok.onclick = async () => {
        const text = box.value.trim(); if (!text) return box.focus(); ok.disabled = true;
        try { await A.api("POST", `/lead/${l.id}/send`, { channel: via, text }); sent++; app.sent(l.id); next(); }
        catch (e) { if (e.gate && e.gate !== "leak") { close(); return app.trouble(e); } ok.disabled = false; $(".err", root).textContent = e.message; }
      };
      fill(get(n)); get(n + 1); // the next one is written while this one is read
    }
    draw();
  });
}
